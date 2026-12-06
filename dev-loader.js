// Zero-build ES module + JSX loader for running directly on any static HTTP server
// without requiring Node.js or a bundler. When running via Vite, Vite handles /src/main.jsx directly.
(async function bootApp() {
  const BARE_IMPORTS = {
    react: 'https://esm.sh/react@18.3.1',
    'react-dom/client': 'https://esm.sh/react-dom@18.3.1/client'
  };

  const moduleCache = new Map();

  function collectRelativeImports(source, filename) {
    const deps = new Set();
    window.Babel.transform(source, {
      filename,
      presets: ['react'],
      plugins: [
        () => ({
          visitor: {
            'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration'(path) {
              const src = path.node.source?.value;
              if (src && (src.startsWith('./') || src.startsWith('../'))) {
                deps.add(src);
              }
            }
          }
        })
      ]
    });
    return Array.from(deps);
  }

  async function loadModule(absUrl) {
    if (moduleCache.has(absUrl)) {
      return moduleCache.get(absUrl);
    }

    const promise = (async () => {
      const response = await fetch(absUrl, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`Failed to load ${absUrl} (HTTP ${response.status})`);
      }
      const source = await response.text();
      const deps = collectRelativeImports(source, absUrl);

      const resolvedEntries = await Promise.all(
        deps.map(async (spec) => {
          const depAbsUrl = new URL(spec, absUrl).href;
          const depBlobUrl = await loadModule(depAbsUrl);
          return [spec, depBlobUrl];
        })
      );
      const resolvedMap = new Map(resolvedEntries);

      const { code } = window.Babel.transform(source, {
        filename: absUrl,
        presets: ['react'],
        plugins: [
          () => ({
            visitor: {
              'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration'(path) {
                const src = path.node.source?.value;
                if (!src) return;
                if (resolvedMap.has(src)) {
                  path.node.source.value = resolvedMap.get(src);
                } else if (BARE_IMPORTS[src]) {
                  path.node.source.value = BARE_IMPORTS[src];
                }
              }
            }
          })
        ]
      });

      const blob = new Blob([code], { type: 'text/javascript' });
      return URL.createObjectURL(blob);
    })();

    moduleCache.set(absUrl, promise);
    return promise;
  }

  try {
    if (!window.Babel) {
      throw new Error('Babel standalone failed to load from CDN.');
    }
    const entryUrl = new URL('./src/main.jsx', window.location.href).href;
    const entryBlobUrl = await loadModule(entryUrl);
    await import(entryBlobUrl);
  } catch (err) {
    console.error('Failed to boot Northbridge Fire-Rescue:', err);
    const rootEl = document.getElementById('root');
    if (rootEl) {
      rootEl.innerHTML = `<div style="padding:24px;color:#fecdd3;background:#0f172a;font-family:monospace;white-space:pre-wrap;">Failed to load app:\n${err.message || err}</div>`;
    }
  }
})();

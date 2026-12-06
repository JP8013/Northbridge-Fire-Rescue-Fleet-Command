export function encodeSaveCode(payload) {
  const jsonStr = JSON.stringify(payload);
  return btoa(unescape(encodeURIComponent(jsonStr)));
}

export function decodeSaveCode(rawInput) {
  const trimmed = rawInput.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }
  const decoded = decodeURIComponent(escape(atob(trimmed)));
  return JSON.parse(decoded);
}

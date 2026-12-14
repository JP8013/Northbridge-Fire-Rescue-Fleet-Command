import React, { useMemo } from 'react';
import { DEFAULT_LIVERY } from '../data/liveries.js';

let svgUidCounter = 0;

function extractUnitCode(callsign) {
  if (!callsign) return '';
  const cleaned = callsign.replace(/\(.*?\)/g, '').trim();
  const match = cleaned.match(/^([A-Za-z]+)\s*(\d+[A-Za-z]?)/);
  if (match) {
    const word = match[1].toLowerCase();
    const num = match[2].toUpperCase();
    if (word === 'hazmat') return `HM${num}`;
    if (word === 'brush') return `BR${num}`;
    if (word === 'tanker' || word === 'tender') return `TK${num}`;
    if (word === 'battalion') return `B${num}`;
    return `${match[1][0].toUpperCase()}${num}`;
  }
  return cleaned.slice(0, 3).toUpperCase();
}

export default function ApparatusSVG({
  category,
  brand = '',
  model = '',
  livery = DEFAULT_LIVERY,
  callsign = '',
  cabStyle = '',
  upfitOption = 'standard',
  tankGal = 0,
  pumpGpm = 0,
  bodyMaterial = '',
  year = 2026,
  condition = 100,
  className = 'w-full h-24'
}) {
  const uid = useMemo(() => `rig-${++svgUidCounter}`, []);
  const bodyColor = livery.primary || '#dc2626';
  const roofColor = livery.roof || '#ffffff';
  const twoToneStyle = livery.twoToneStyle || 'roof-cap';
  const stripeColor = livery.stripe || '#ffffff';
  const stripeOutline = livery.stripeOutline || 'none';
  const hasOutline = stripeOutline && stripeOutline !== 'none';
  const pattern = livery.pattern || 'straight';
  const chevronStyle = livery.chevronStyle || 'auto';
  const cabHashMarks = Boolean(livery.cabHashMarks);
  const initials = (livery.initials || 'NFD').slice(0, 5);
  const showUnitNumber = livery.showUnitNumber !== undefined ? Boolean(livery.showUnitNumber) : true;
  const rawPlacement = livery.unitBadgePlacement || 'front-door';
  const firePlacement = ['front-door', 'rear-door', 'body'].includes(rawPlacement) ? rawPlacement : 'front-door';
  const emsPlacement = ['rear-box', 'front-box', 'cab-door'].includes(rawPlacement)
    ? rawPlacement
    : rawPlacement === 'rear-door'
    ? 'front-box'
    : 'rear-box';
  const unitBadgeStyle = livery.unitBadgeStyle || 'boxed';
  const letteringStyle = livery.letteringStyle || 'sans';
  const doorPref = livery.doorStyle || 'auto';
  const wheelStyle = livery.wheelStyle || 'chrome';
  const lightbarStyle = livery.lightbarStyle || 'auto';
  const cadGrid = Boolean(livery.cadGrid);

  const unitCode = showUnitNumber ? extractUnitCode(callsign) : '';

  const bLow = brand.toLowerCase();
  const mLow = model.toLowerCase();
  const isPierce = bLow.includes('pierce');
  const isVelocity = mLow.includes('velocity');
  const isSeagrave = bLow.includes('seagrave');
  const isSpartan = bLow.includes('spartan');
  const isEOne = bLow.includes('e-one');
  const isSutphen = bLow.includes('sutphen');
  const isRosenbauer = bLow.includes('rosenbauer');
  const isCommercial = bLow.includes('freightliner');
  const isKenworth = bLow.includes('kenworth');
  const isInternational = bLow.includes('international') || mLow.includes('type 3');
  const isRam = bLow.includes('ram');
  const isChevy = bLow.includes('chevrolet') || mLow.includes('tahoe');
  const isExpedition = mLow.includes('expedition');
  const isF250 = mLow.includes('f-250') || mLow.includes('buggy');
  const isElliptical = mLow.includes('elliptical') || bLow.includes('fouts');
  const isStainlessBody = isSeagrave || String(bodyMaterial || '').toLowerCase().includes('stainless');
  const isBraun = bLow.includes('braun');
  const isSprinter = bLow.includes('mercedes') || mLow.includes('sprinter');

  const isVintage = year <= 2005;
  const isModern = year >= 2017;
  const wearAmount = Math.max(0, Math.min(1, (68 - condition) / 50));

  const isRaised = cabStyle && (cabStyle.includes('Raised') || cabStyle.includes('Vista'));
  const isVista = cabStyle && cabStyle.includes('Vista');
  const roofLift = isVista ? 4.5 : isRaised ? 2.5 : 0;
  const useRollUp = doorPref === 'rollup' ? true : doorPref === 'hinged' ? false : !isVintage && !isSeagrave;
  const effectiveLightbar =
    lightbarStyle === 'auto' ? (isVintage ? 'vintage' : isModern ? 'low' : 'classic') : lightbarStyle;

  const renderCadGrid = (vw, vh) => {
    if (!cadGrid) return null;
    const vLines = Math.floor(vw / 20);
    const hLines = Math.floor(vh / 20);
    return (
      <g opacity="0.22">
        {Array.from({ length: vLines }).map((_, i) => (
          <line key={`v-${i}`} x1={(i + 1) * 20} y1="0" x2={(i + 1) * 20} y2={vh} stroke="#38bdf8" strokeWidth="0.5" />
        ))}
        {Array.from({ length: hLines }).map((_, i) => (
          <line key={`h-${i}`} x1="0" y1={(i + 1) * 20} x2={vw} y2={(i + 1) * 20} stroke="#38bdf8" strokeWidth="0.5" />
        ))}
      </g>
    );
  };

  const renderTwoTone = (x, y, w, h, { allowRoofCap = true, roofCapH = 7 } = {}) => {
    if (twoToneStyle === 'solid') return null;
    if (twoToneStyle === 'roof-cap') {
      if (!allowRoofCap) return null;
      return <rect x={x} y={y} width={w} height={roofCapH} fill={roofColor} />;
    }
    if (twoToneStyle === 'upper-half') {
      return <rect x={x} y={y} width={w} height={Math.max(8, h * 0.45)} fill={roofColor} />;
    }
    if (twoToneStyle === 'lower-skirt') {
      const skirtH = Math.max(7, h * 0.28);
      return <rect x={x} y={y + h - skirtH} width={w} height={skirtH} fill={roofColor} />;
    }
    return null;
  };

  const renderStripe = (x, y, w, h) => {
    if (pattern === 'none') return null;

    if (pattern === 'double') {
      const bandH = Math.max(1.4, h * 0.36);
      return (
        <g>
          {hasOutline && (
            <>
              <rect x={x} y={y - 2} width={w} height={0.9} fill={stripeOutline} />
              <rect x={x} y={y + h * 0.46} width={w} height={0.9} fill={stripeOutline} />
              <rect x={x} y={y + h * 0.62 + bandH + 0.2} width={w} height={0.9} fill={stripeOutline} />
            </>
          )}
          <rect x={x} y={y - 1} width={w} height={bandH} fill={stripeColor} />
          <rect x={x} y={y + h * 0.62} width={w} height={bandH} fill={stripeColor} />
        </g>
      );
    }

    if (pattern === 'z-stripe') {
      const mid = x + w * 0.62;
      const dMain = `M ${x} ${y} L ${mid} ${y} L ${mid + 12} ${y - 6} L ${x + w} ${y - 6} L ${x + w} ${y - 6 + h} L ${mid + 14} ${y - 6 + h} L ${mid + 2} ${y + h} L ${x} ${y + h} Z`;
      return (
        <g>
          {hasOutline && <path d={dMain} fill="none" stroke={stripeOutline} strokeWidth="2.2" strokeLinejoin="miter" />}
          <path d={dMain} fill={stripeColor} />
        </g>
      );
    }

    if (pattern === 'swept') {
      const rise = Math.min(9, Math.max(5, w * 0.065));
      const dSwept = `M ${x} ${y + rise * 0.45} L ${x + w} ${y - rise * 0.75} L ${x + w} ${y - rise * 0.75 + h} L ${x} ${y + rise * 0.45 + h} Z`;
      return (
        <g>
          {hasOutline && <path d={dSwept} fill="none" stroke={stripeOutline} strokeWidth="2.2" />}
          <path d={dSwept} fill={stripeColor} />
        </g>
      );
    }

    if (pattern === 'lightning') {
      const p1 = x + w * 0.34;
      const p2 = p1 + 5;
      const p3 = p2 + 4;
      const p4 = p3 + 5;
      const p5 = p4 + 4;
      const cy = y + h * 0.5;
      const lineD = `M ${x} ${cy} L ${p1} ${cy} L ${p2} ${cy - 7} L ${p3} ${cy + 6} L ${p4} ${cy - 4.5} L ${p5} ${cy} L ${x + w} ${cy}`;
      return (
        <g>
          {hasOutline && (
            <path d={lineD} fill="none" stroke={stripeOutline} strokeWidth={h + 2.4} strokeLinejoin="miter" />
          )}
          <path d={lineD} fill="none" stroke={stripeColor} strokeWidth={Math.max(2.6, h * 0.72)} strokeLinejoin="miter" />
        </g>
      );
    }

    if (pattern === 'battenburg') {
      const cellW = 8;
      const cols = Math.ceil(w / cellW);
      const rowH = Math.max(2.5, h * 0.62);
      const altColor = hasOutline ? stripeOutline : '#0f172a';
      return (
        <g>
          {Array.from({ length: cols }).map((_, idx) => {
            const cx = x + idx * cellW;
            return (
              <g key={`bat-${idx}`}>
                <rect x={cx} y={y - 0.8} width={cellW} height={rowH} fill={idx % 2 === 0 ? stripeColor : altColor} />
                <rect x={cx} y={y - 0.8 + rowH} width={cellW} height={rowH} fill={idx % 2 === 0 ? altColor : stripeColor} />
              </g>
            );
          })}
        </g>
      );
    }

    if (pattern === 'arrow') {
      const tipInset = Math.min(12, w * 0.14);
      const dArrow = `M ${x} ${y + 0.8} L ${x + w - tipInset} ${y - 1.2} L ${x + w} ${y + h / 2} L ${x + w - tipInset} ${y + h + 1.2} L ${x} ${y + h - 0.8} Z`;
      return (
        <g>
          {hasOutline && <path d={dArrow} fill="none" stroke={stripeOutline} strokeWidth="2.1" strokeLinejoin="miter" />}
          <path d={dArrow} fill={stripeColor} />
        </g>
      );
    }

    // Default: straight NFPA band
    return (
      <g>
        {hasOutline && (
          <>
            <rect x={x} y={y - 1.4} width={w} height={1.1} fill={stripeOutline} />
            <rect x={x} y={y + h + 0.3} width={w} height={1.1} fill={stripeOutline} />
          </>
        )}
        <rect x={x} y={y} width={w} height={h} fill={stripeColor} />
      </g>
    );
  };

  const renderCabHashMarks = (x, y) => {
    if (!cabHashMarks) return null;
    const marks = [0, 4.2, 8.4];
    return (
      <g>
        {marks.map((dx, i) => (
          <g key={`hm-${i}`}>
            {hasOutline && (
              <path
                d={`M ${x + dx - 0.5} ${y + 7.5} L ${x + dx + 2.8} ${y - 0.5} L ${x + dx + 5.2} ${y - 0.5} L ${x + dx + 1.9} ${y + 7.5} Z`}
                fill={stripeOutline}
              />
            )}
            <path
              d={`M ${x + dx} ${y + 7} L ${x + dx + 3} ${y} L ${x + dx + 4.7} ${y} L ${x + dx + 1.7} ${y + 7} Z`}
              fill={stripeColor}
            />
          </g>
        ))}
      </g>
    );
  };

  const renderLettering = (text, x, y, { fontSize = 6, defaultFill = stripeColor, anchor = 'start' } = {}) => {
    if (!text) return null;
    if (letteringStyle === 'gold-leaf') {
      return (
        <g>
          <text
            x={x + 0.55}
            y={y + 0.55}
            textAnchor={anchor}
            fill="#0f172a"
            fontSize={fontSize}
            fontWeight="900"
            fontFamily="Georgia, serif"
          >
            {text}
          </text>
          <text
            x={x}
            y={y}
            textAnchor={anchor}
            fill="#facc15"
            stroke="#78350f"
            strokeWidth="0.25"
            fontSize={fontSize}
            fontWeight="900"
            fontFamily="Georgia, serif"
          >
            {text}
          </text>
        </g>
      );
    }
    if (letteringStyle === 'block') {
      return (
        <text
          x={x}
          y={y}
          textAnchor={anchor}
          fill={defaultFill}
          stroke="#0f172a"
          strokeWidth="0.35"
          fontSize={fontSize + 0.6}
          fontWeight="900"
          fontFamily="Impact, 'Arial Black', sans-serif"
          letterSpacing="0.4"
        >
          {text}
        </text>
      );
    }
    if (letteringStyle === 'stencil') {
      return (
        <text
          x={x}
          y={y}
          textAnchor={anchor}
          fill={defaultFill}
          fontSize={fontSize - 0.2}
          fontWeight="800"
          fontFamily="monospace"
          letterSpacing="1.1"
        >
          {text}
        </text>
      );
    }
    return (
      <text
        x={x}
        y={y}
        textAnchor={anchor}
        fill={defaultFill}
        fontSize={fontSize}
        fontWeight="900"
        fontFamily="monospace"
      >
        {text}
      </text>
    );
  };

  const renderUnitBadge = (x, y, { paintedFill = stripeColor } = {}) => {
    if (!unitCode) return null;
    const badgeW = Math.max(13, unitCode.length * 4.7 + 4);
    if (unitBadgeStyle === 'painted') {
      return (
        <g>
          {letteringStyle !== 'gold-leaf' && (
            <text
              x={x + badgeW / 2 + 0.6}
              y={y - 0.1}
              textAnchor="middle"
              fill="#0f172a"
              opacity="0.7"
              fontSize="6.7"
              fontWeight="900"
              fontFamily={letteringStyle === 'block' ? "Impact, 'Arial Black', sans-serif" : 'monospace'}
            >
              {unitCode}
            </text>
          )}
          {renderLettering(unitCode, x + badgeW / 2, y - 0.5, {
            fontSize: 6.7,
            defaultFill: paintedFill,
            anchor: 'middle'
          })}
        </g>
      );
    }
    const badgeBg = letteringStyle === 'gold-leaf' ? '#1e293b' : '#0f172a';
    const badgeBorder = letteringStyle === 'gold-leaf' ? '#facc15' : stripeColor;
    return (
      <g>
        <rect
          x={x}
          y={y - 6.8}
          width={badgeW}
          height="8.4"
          rx="1.5"
          fill={badgeBg}
          fillOpacity="0.9"
          stroke={badgeBorder}
          strokeWidth="0.7"
        />
        {renderLettering(unitCode, x + badgeW / 2, y - 0.6, {
          fontSize: 5.5,
          defaultFill: letteringStyle === 'gold-leaf' ? '#facc15' : '#ffffff',
          anchor: 'middle'
        })}
      </g>
    );
  };

  const renderWheel = (cx, cy, r, { offRoad = false } = {}) => {
    const rimFill = wheelStyle === 'blackout' ? '#1e293b' : wheelStyle === 'painted' ? bodyColor : '#e2e8f0';
    const rimStroke = wheelStyle === 'blackout' ? '#64748b' : '#475569';
    const hubFill = wheelStyle === 'blackout' ? '#475569' : '#94a3b8';
    return (
      <g>
        {offRoad &&
          Array.from({ length: 16 }).map((_, i) => {
            const deg = i * 22.5;
            return (
              <rect
                key={`lug-${i}`}
                x={cx - 1.35}
                y={cy - r - 1.5}
                width="2.7"
                height="2.4"
                rx="0.55"
                fill="#1e293b"
                stroke="#64748b"
                strokeWidth="0.55"
                transform={`rotate(${deg} ${cx} ${cy})`}
              />
            );
          })}
        <circle cx={cx} cy={cy} r={r} fill="#0f172a" stroke={offRoad ? '#475569' : '#334155'} strokeWidth={offRoad ? '1.15' : '1'} />
        {offRoad && (
          <circle cx={cx} cy={cy} r={r * 0.78} fill="none" stroke="#334155" strokeWidth="0.6" strokeDasharray="2 2" />
        )}
        <circle cx={cx} cy={cy} r={r * 0.56} fill={rimFill} stroke={rimStroke} strokeWidth="0.8" />
        <circle cx={cx} cy={cy} r={r * 0.24} fill={hubFill} stroke="#0f172a" strokeWidth="0.5" />
      </g>
    );
  };

  const renderRearChevron = (x, y, h) => {
    if (chevronStyle === 'none') return null;
    if (chevronStyle === 'auto' && !isModern) return null;

    let c1 = '#ef4444';
    let c2 = '#facc15';
    if (chevronStyle === 'red-white') {
      c1 = '#ef4444';
      c2 = '#ffffff';
    } else if (chevronStyle === 'lime-black') {
      c1 = '#bef264';
      c2 = '#0f172a';
    } else if (chevronStyle === 'match') {
      c1 = bodyColor;
      c2 = stripeColor;
    }

    const rows = Math.max(3, Math.ceil(h / 4.8));
    return (
      <g>
        {Array.from({ length: rows }).map((_, idx) => {
          const ry = y + idx * 4.8;
          return (
            <polygon
              key={`chev-${idx}`}
              points={`${x},${ry + 1.8} ${x + 4.4},${ry} ${x + 4.4},${ry + 4.8} ${x},${ry + 6.6}`}
              fill={idx % 2 === 0 ? c1 : c2}
            />
          );
        })}
      </g>
    );
  };

  const renderEraAndWearOverlays = (x, y, w, h, { showRearChevron = false, showPerimeterLeds = true } = {}) => {
    const ledCount = Math.max(1, Math.floor((w - 16) / 36));
    return (
      <g>
        {/* Modern / High-Condition Clearcoat Gloss */}
        {(condition >= 82 || (isModern && condition >= 68)) && (
          <rect
            x={x}
            y={y}
            width={w}
            height={Math.max(4, h * 0.22)}
            fill="#ffffff"
            opacity={isModern && condition >= 82 ? 0.14 : 0.08}
          />
        )}
        {/* Subtle Sun-Fade & Lower Road Grime on Aging / Worn Rigs */}
        {wearAmount > 0.05 && (
          <g>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill={isVintage ? '#e7e5e4' : '#cbd5e1'}
              opacity={(wearAmount * 0.22).toFixed(2)}
            />
            <rect
              x={x}
              y={y + h - 7}
              width={w}
              height="7"
              fill="#0f172a"
              opacity={(wearAmount * 0.34).toFixed(2)}
            />
            {condition < 45 && (
              <g opacity={(wearAmount * 0.36).toFixed(2)}>
                <rect x={x + 8} y={y + h - 9} width={Math.max(8, w * 0.16)} height="2.2" fill="#451a03" />
                <rect x={x + w * 0.56} y={y + h - 8.5} width={Math.max(8, w * 0.15)} height="2" fill="#451a03" />
              </g>
            )}
          </g>
        )}
        {/* Modern 2017+ NFPA Lower Perimeter LED Markers */}
        {isModern && showPerimeterLeds && (
          <g>
            {Array.from({ length: ledCount }).map((_, idx) => (
              <rect
                key={`led-${idx}`}
                x={x + 8 + idx * 36}
                y={y + h - 3.6}
                width="4"
                height="1.8"
                rx="0.5"
                fill={idx % 2 === 0 ? '#ef4444' : '#f8fafc'}
                stroke="#0f172a"
                strokeWidth="0.3"
              />
            ))}
          </g>
        )}
        {/* Rear Edge High-Vis Safety Chevron */}
        {showRearChevron && renderRearChevron(x, y, h)}
      </g>
    );
  };

  const renderCompartment = (x, y, w, h) => {
    if (useRollUp) {
      const slatCount = Math.max(1, Math.floor((h - 3) / 3.5));
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx="1" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
          {Array.from({ length: slatCount }).map((_, i) => (
            <line
              key={i}
              x1={x + 0.8}
              y1={y + 3 + i * 3.5}
              x2={x + w - 0.8}
              y2={y + 3 + i * 3.5}
              stroke="#64748b"
              strokeWidth="0.55"
            />
          ))}
          <line x1={x + 2.5} y1={y + h - 2} x2={x + w - 2.5} y2={y + h - 2} stroke="#0f172a" strokeWidth="1.1" />
        </g>
      );
    }
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx="1" fill="none" stroke="#0f172a" strokeWidth="0.9" opacity="0.75" />
        {w > 22 && (
          <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#0f172a" strokeWidth="0.7" opacity="0.65" />
        )}
        <rect x={x + w - 4.5} y={y + h / 2 - 1.5} width="2.5" height="3" rx="0.4" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.4" />
      </g>
    );
  };

  const renderLightbar = (x, y) => {
    if (effectiveLightbar === 'vintage') {
      return (
        <g>
          <rect x={x - 1} y={y + 2.2} width="18" height="1.4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
          <rect x={x} y={y - 0.8} width="5.5" height="3.2" rx="1" fill="#dc2626" stroke="#0f172a" strokeWidth="0.55" />
          <rect x={x + 5.8} y={y - 0.4} width="4.4" height="2.8" rx="0.6" fill="#f59e0b" stroke="#0f172a" strokeWidth="0.55" />
          <rect x={x + 10.5} y={y - 0.8} width="5.5" height="3.2" rx="1" fill="#dc2626" stroke="#0f172a" strokeWidth="0.55" />
        </g>
      );
    }
    if (effectiveLightbar === 'low') {
      return (
        <g>
          <rect x={x} y={y + 0.9} width="16" height="2.3" rx="0.7" fill="#f8fafc" stroke="#334155" strokeWidth="0.6" />
          <rect x={x + 1.5} y={y + 1.4} width="3.5" height="1.2" fill="#ef4444" />
          <rect x={x + 6.2} y={y + 1.4} width="3.6" height="1.2" fill="#f59e0b" />
          <rect x={x + 11} y={y + 1.4} width="3.5" height="1.2" fill="#ef4444" />
        </g>
      );
    }
    if (effectiveLightbar === 'blue') {
      return (
        <g>
          <rect x={x} y={y} width="16" height="3.2" rx="0.9" fill="#ef4444" stroke="#0f172a" strokeWidth="0.6" />
          <rect x={x + 8} y={y + 0.3} width="7.7" height="2.6" rx="0.5" fill="#2563eb" />
          <rect x={x + 6} y={y + 0.5} width="4" height="2.2" fill="#f8fafc" />
        </g>
      );
    }
    return (
      <g>
        <rect x={x} y={y} width="16" height="3.2" rx="0.9" fill="#ef4444" stroke="#0f172a" strokeWidth="0.6" />
        <rect x={x + 5.5} y={y + 0.5} width="5" height="2.2" fill="#f8fafc" />
      </g>
    );
  };

  const renderOEMCab = (cabX, floorY, lift = roofLift, suppressLightbar = false, extendedBumper = false) => {
    const clipId = `cab-${uid}`;
    const topY = 27 - lift;
    const headlightFill = isModern ? '#e0f2fe' : isVintage ? '#fbbf24' : '#fef08a';

    const doorBadgeY = Math.round(((48.5 + (floorY - 11.5)) / 2 + 2.6) * 10) / 10;

    if (isCommercial) {
      const cabPath = `M ${cabX} 32 L ${cabX + 46} 32 L ${cabX + 56} 47 L ${cabX + 82} 52 L ${cabX + 82} ${floorY} L ${cabX} ${floorY} Z`;
      return (
        <g>
          <defs><clipPath id={clipId}><path d={cabPath} /></clipPath></defs>
          <path d={cabPath} fill={bodyColor} />
          <g clipPath={`url(#${clipId})`}>
            {renderTwoTone(cabX, 31, 84, floorY - 31, { allowRoofCap: true, roofCapH: 6 })}
            {renderStripe(cabX, floorY - 17, 84, 4.8)}
            {renderCabHashMarks(cabX + 61, floorY - 21)}
            {renderEraAndWearOverlays(cabX, 32, 82, floorY - 32, { showRearChevron: false, showPerimeterLeds: true })}
          </g>
          <path d={cabPath} fill="none" stroke="#0f172a" strokeWidth="1.1" />
          {!suppressLightbar && renderLightbar(cabX + 26, 28)}
          <rect x={cabX + 6} y="37" width="16" height="11" rx="1.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <path d={`M ${cabX + 26} 36 L ${cabX + 44} 36 L ${cabX + 51} 48 L ${cabX + 26} 48 Z`} fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <rect x={cabX + 79} y="50" width="3.5" height="13" fill="#cbd5e1" />
          <rect x={cabX + 76} y="55" width="4" height="3.6" rx="0.5" fill={headlightFill} />
          <rect x={cabX + 78} y={floorY - 7} width="10" height="7" rx="1.2" fill="#e2e8f0" stroke="#334155" strokeWidth="0.8" />
          {firePlacement === 'rear-door' ? (
            <>
              {renderUnitBadge(cabX + 6, doorBadgeY)}
              {renderLettering(initials, cabX + 28, doorBadgeY - 0.5, { fontSize: 6, defaultFill: stripeColor })}
            </>
          ) : (
            <>
              {renderLettering(initials, cabX + 6, floorY - 6, { fontSize: 6, defaultFill: stripeColor })}
              {firePlacement === 'front-door' && renderUnitBadge(cabX + 27, doorBadgeY)}
            </>
          )}
        </g>
      );
    }

    let cabW = 78;
    let cabPath = `M ${cabX} ${topY} L ${cabX + 71} ${topY} L ${cabX + 78} 48 L ${cabX + 78} ${floorY} L ${cabX} ${floorY} Z`;
    if (isPierce && isVelocity) {
      cabW = 84;
      cabPath = `M ${cabX} ${topY} L ${cabX + 74} ${topY} Q ${cabX + 79} ${topY} ${cabX + 80.5} ${topY + 6} L ${cabX + 84} 48 L ${cabX + 84} ${floorY} L ${cabX} ${floorY} Z`;
    } else if (isSeagrave || isSutphen) {
      cabW = 78;
      cabPath = `M ${cabX} ${topY} L ${cabX + 74} ${topY} L ${cabX + 78} 47 L ${cabX + 78} ${floorY} L ${cabX} ${floorY} Z`;
    } else if (isSpartan) {
      cabW = 82;
      cabPath = `M ${cabX} ${topY} L ${cabX + 75} ${topY} Q ${cabX + 79} ${topY} ${cabX + 80} ${topY + 5} L ${cabX + 82} 47 L ${cabX + 82} ${floorY} L ${cabX} ${floorY} Z`;
    } else if (isRosenbauer) {
      cabW = 81;
      cabPath = `M ${cabX} ${topY} L ${cabX + 65} ${topY} Q ${cabX + 73} ${topY} ${cabX + 76} ${topY + 8} L ${cabX + 81} 49 L ${cabX + 81} ${floorY} L ${cabX} ${floorY} Z`;
    } else if (isEOne) {
      cabW = 79;
      cabPath = `M ${cabX} ${topY} L ${cabX + 69} ${topY} Q ${cabX + 75} ${topY} ${cabX + 76.5} ${topY + 6} L ${cabX + 79} 48 L ${cabX + 79} ${floorY} L ${cabX} ${floorY} Z`;
    }

    const roofH = isVista ? 9 : 7;
    return (
      <g>
        <defs><clipPath id={clipId}><path d={cabPath} /></clipPath></defs>
        <path d={cabPath} fill={bodyColor} />
        <g clipPath={`url(#${clipId})`}>
          {renderTwoTone(cabX, topY - 1, cabW + 2, floorY - topY + 1, { allowRoofCap: true, roofCapH: roofH })}
          {isSeagrave && <rect x={cabX} y={floorY - 8} width={cabW + 2} height="8" fill="#cbd5e1" opacity="0.9" />}
          {renderStripe(cabX, floorY - 18, cabW + 2, 5)}
          {renderCabHashMarks(cabX + cabW - 19, floorY - 22)}
          {renderEraAndWearOverlays(cabX, topY, cabW, floorY - topY, { showRearChevron: false, showPerimeterLeds: true })}
        </g>
        <path d={cabPath} fill="none" stroke="#0f172a" strokeWidth="1.15" />
        {!suppressLightbar && renderLightbar(cabX + cabW - 26, topY - 3.5)}
        {isModern && (
          <rect
            x={cabX + cabW - 10}
            y={topY + 2}
            width="6.5"
            height="2.2"
            rx="0.6"
            fill="#f8fafc"
            stroke="#334155"
            strokeWidth="0.45"
          />
        )}
        {isVista && <rect x={cabX + 7} y={topY + 1.8} width="22" height="3.8" rx="0.7" fill="#0f172a" />}
        <rect x={cabX + 6} y={topY + 9} width="23" height={Math.max(10, 48 - (topY + 9))} rx="1.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
        <path d={`M ${cabX + 42} ${topY + 8.5} L ${cabX + cabW - 8} ${topY + 8.5} L ${cabX + cabW - 3} 48.5 L ${cabX + 42} 48.5 Z`} fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
        <line x1={cabX + 36} y1={topY + roofH} x2={cabX + 36} y2={floorY} stroke="#0f172a" strokeWidth="0.7" opacity="0.6" />
        <rect
          x={cabX + cabW - 5}
          y="52"
          width="4.5"
          height="4"
          rx="0.6"
          fill={headlightFill}
          stroke={isModern ? '#38bdf8' : 'none'}
          strokeWidth={isModern ? '0.5' : '0'}
        />
        <rect
          x={cabX + cabW - 1}
          y={floorY - 8}
          width={extendedBumper ? 15 : 10.5}
          height="8"
          rx="1.2"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="0.8"
        />
        {extendedBumper && (
          <rect x={cabX + cabW + 5} y={floorY - 10.5} width="7" height="3" rx="0.6" fill="#475569" stroke="#0f172a" strokeWidth="0.6" />
        )}
        {firePlacement === 'rear-door' ? (
          <>
            {renderUnitBadge(cabX + 8, doorBadgeY, { paintedFill: isSeagrave ? '#ffffff' : stripeColor })}
            {renderLettering(initials, cabX + 44, doorBadgeY - 0.5, {
              fontSize: 6,
              defaultFill: isSeagrave ? '#ffffff' : stripeColor
            })}
          </>
        ) : (
          <>
            {renderLettering(initials, cabX + 7, isSeagrave ? floorY - 10 : floorY - 6, {
              fontSize: 6,
              defaultFill: isSeagrave ? '#ffffff' : stripeColor
            })}
            {firePlacement === 'front-door' &&
              renderUnitBadge(cabX + 43, doorBadgeY, { paintedFill: isSeagrave ? '#ffffff' : stripeColor })}
          </>
        )}
      </g>
    );
  };

  // 1. AMBULANCES
  if (category === 'ambulance') {
    const clipId = `amb-${uid}`;
    if (isSprinter) {
      const vanPath = 'M 28 72 L 28 27 Q 28 19 38 19 L 178 19 Q 194 20 206 39 L 236 46 Q 242 48 242 56 L 242 72 Z';
      return (
        <svg viewBox="0 0 268 94" className={className} aria-label={callsign || 'Sprinter Ambulance'}>
          {renderCadGrid(268, 94)}
          <line x1="16" y1="85" x2="252" y2="85" stroke="#334155" strokeWidth="1" />
          <defs><clipPath id={clipId}><path d={vanPath} /></clipPath></defs>
          <path d={vanPath} fill={bodyColor} />
          <g clipPath={`url(#${clipId})`}>
            {renderTwoTone(28, 19, 214, 53, { allowRoofCap: true, roofCapH: 8 })}
            {renderStripe(28, 50, 214, 5)}
            {renderCabHashMarks(215, 49)}
            {renderEraAndWearOverlays(28, 19, 214, 53, { showRearChevron: true, showPerimeterLeds: true })}
          </g>
          <path d={vanPath} fill="none" stroke="#0f172a" strokeWidth="1.15" />
          {renderLightbar(174, 15.8)}
          <rect x="44" y="29" width="32" height="13" rx="1.6" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <rect x="104" y="29" width="36" height="13" rx="1.6" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <path d="M 176 26 L 192 26 L 204 42 L 176 42 Z" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <rect x="86" y="30" width="3.5" height="11" fill={stripeColor} />
          <rect x="82.2" y="33.7" width="11" height="3.5" fill={stripeColor} />
          {renderLettering(initials, 152, 65, { fontSize: 6.5, defaultFill: stripeColor })}
          {emsPlacement === 'rear-box' && renderUnitBadge(35, 65)}
          {emsPlacement === 'front-box' && renderUnitBadge(148, 39)}
          {emsPlacement === 'cab-door' && renderUnitBadge(180, 57.5)}
          {renderWheel(76, 73, 11.5)}
          {renderWheel(208, 73, 11.5)}
        </svg>
      );
    }

    const boxPath = isBraun
      ? 'M 36 20 L 152 20 L 158 27 L 158 72 L 30 72 L 30 27 Z'
      : 'M 30 20 L 158 20 L 158 72 L 30 72 Z';
    const cabPath = 'M 161 31 L 196 31 L 208 45 L 236 48 L 238 72 L 161 72 Z';
    return (
      <svg viewBox="0 0 268 94" className={className} aria-label={callsign || 'Type I Ambulance'}>
        {renderCadGrid(268, 94)}
        <line x1="16" y1="85" x2="252" y2="85" stroke="#334155" strokeWidth="1" />
        <defs><clipPath id={clipId}><path d={boxPath} /><path d={cabPath} /></clipPath></defs>
        <path d={boxPath} fill={bodyColor} />
        <path d={cabPath} fill={bodyColor} />
        <g clipPath={`url(#${clipId})`}>
          {renderTwoTone(30, 20, 128, 52, { allowRoofCap: true, roofCapH: 7 })}
          {renderTwoTone(161, 31, 77, 41, { allowRoofCap: true, roofCapH: 5 })}
          {renderStripe(30, 50, 208, 5)}
          {renderCabHashMarks(215, 51)}
          {renderEraAndWearOverlays(30, 20, 128, 52, { showRearChevron: true, showPerimeterLeds: true })}
          {renderEraAndWearOverlays(161, 31, 77, 41, { showRearChevron: false, showPerimeterLeds: true })}
        </g>
        <path d={boxPath} fill="none" stroke="#0f172a" strokeWidth="1.15" />
        <path d={cabPath} fill="none" stroke="#0f172a" strokeWidth="1.15" />
        {renderLightbar(138, 16.5)}
        {renderCompartment(38, 34, 21, 33)}
        {renderCompartment(126, 34, 24, 33)}
        <rect x="76" y="31" width="24" height="13" rx="1.5" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
        <path d="M 176 35 L 193 35 L 204 46 L 176 46 Z" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
        <rect x="108" y="32" width="3.5" height="11" fill={stripeColor} />
        <rect x="104.2" y="35.7" width="11" height="3.5" fill={stripeColor} />
        <rect x="230" y="64" width="11" height="8" rx="1.2" fill="#e2e8f0" stroke="#334155" strokeWidth="0.7" />
        {emsPlacement === 'cab-door' ? (
          <>
            {renderLettering(initials, 102, 66, { fontSize: 6.5, defaultFill: stripeColor })}
            {renderUnitBadge(174, 57.5)}
          </>
        ) : (
          <>
            {renderLettering(initials, 164, 65, { fontSize: 6.5, defaultFill: stripeColor })}
            {emsPlacement === 'rear-box' && renderUnitBadge(41, 31)}
            {emsPlacement === 'front-box' && renderUnitBadge(132, 31)}
          </>
        )}
        {renderWheel(76, 73, 12)}
        {renderWheel(209, 73, 12)}
      </svg>
    );
  }

  // 2. STRAIGHT-STICK AERIAL LADDERS
  if (category === 'aerial-stick') {
    const bodyClip = `aer-${uid}`;
    const isSingleAxle = isPierce || mLow.includes('107');
    return (
      <svg viewBox="0 0 326 102" className={className} aria-label={callsign || 'Aerial Ladder'}>
        {renderCadGrid(326, 102)}
        <line x1="12" y1="92" x2="314" y2="92" stroke="#334155" strokeWidth="1" />
        <rect x="24" y="77" width="260" height="3" fill="#0f172a" />
        <defs><clipPath id={bodyClip}><rect x="18" y="44" width="190" height="34" rx="1.5" /></clipPath></defs>
        <rect x="18" y="44" width="190" height="34" rx="1.5" fill={bodyColor} />
        <g clipPath={`url(#${bodyClip})`}>
          {renderTwoTone(18, 44, 190, 34, { allowRoofCap: false })}
          {isSeagrave && <rect x="18" y="70" width="190" height="8" fill="#cbd5e1" opacity="0.9" />}
          {renderStripe(18, 59, 190, 5)}
          {renderEraAndWearOverlays(18, 44, 190, 34, { showRearChevron: true, showPerimeterLeds: true })}
        </g>
        <rect x="18" y="44" width="190" height="34" rx="1.5" fill="none" stroke="#0f172a" strokeWidth="1.15" />
        {renderCompartment(24, 49, 25, 24)}
        {renderCompartment(126, 49, 26, 24)}
        {renderCompartment(156, 49, 26, 24)}
        <rect x="54" y="62" width="8" height="19" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        <rect x="190" y="62" width="8" height="19" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        {renderOEMCab(212, 78, 0, true)}
        <rect x="26" y="33" width="26" height="11" rx="1" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        {firePlacement === 'body' && renderUnitBadge(32, 41.2, { paintedFill: '#ffffff' })}
        <rect x="26" y="16.5" width="266" height="9.5" rx="0.8" fill="#e2e8f0" stroke="#334155" strokeWidth="1" />
        {Array.from({ length: 24 }).map((_, idx) => (
          <line key={idx} x1={32 + idx * 10.8} y1="16.5" x2={38 + idx * 10.8} y2="26" stroke="#475569" strokeWidth="1" />
        ))}
        <rect x="288" y="18.5" width="7" height="5" rx="1" fill="#dc2626" />
        {isSingleAxle ? renderWheel(92, 79, 12.5) : (<>{renderWheel(79, 79, 12)}{renderWheel(106, 79, 12)}</>)}
        {renderWheel(268, 79, 12.5)}
      </svg>
    );
  }

  // 3. TOWER LADDERS / PLATFORMS
  if (category === 'tower-ladder') {
    const bodyClip = `twr-${uid}`;
    return (
      <svg viewBox="0 0 332 104" className={className} aria-label={callsign || 'Tower Ladder'}>
        {renderCadGrid(332, 104)}
        <line x1="12" y1="94" x2="320" y2="94" stroke="#334155" strokeWidth="1" />
        <rect x="24" y="79" width="268" height="3" fill="#0f172a" />
        <defs><clipPath id={bodyClip}><rect x="18" y="46" width="196" height="34" rx="1.5" /></clipPath></defs>
        <rect x="18" y="46" width="196" height="34" rx="1.5" fill={bodyColor} />
        <g clipPath={`url(#${bodyClip})`}>
          {renderTwoTone(18, 46, 196, 34, { allowRoofCap: false })}
          {isSeagrave && <rect x="18" y="72" width="196" height="8" fill="#cbd5e1" opacity="0.9" />}
          {renderStripe(18, 61, 196, 5)}
          {renderEraAndWearOverlays(18, 46, 196, 34, { showRearChevron: true, showPerimeterLeds: true })}
        </g>
        <rect x="18" y="46" width="196" height="34" rx="1.5" fill="none" stroke="#0f172a" strokeWidth="1.15" />
        {renderCompartment(24, 51, 25, 24)}
        {renderCompartment(134, 51, 26, 24)}
        {renderCompartment(164, 51, 26, 24)}
        <rect x="54" y="64" width="8" height="19" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        <rect x="196" y="64" width="8" height="19" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        {renderOEMCab(218, 80, 0, true)}
        <rect x="154" y="34" width="32" height="12" rx="1" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        {firePlacement === 'body' && renderUnitBadge(162, 42.5, { paintedFill: '#ffffff' })}
        <rect x="46" y="21.5" width="166" height="12.5" rx="0.8" fill="#e2e8f0" stroke="#334155" strokeWidth="1.1" />
        {isSutphen ? (
          Array.from({ length: 13 }).map((_, i) => (
            <rect key={i} x={52 + i * 12.2} y="23.5" width="6.5" height="8.5" fill="none" stroke="#64748b" strokeWidth="0.8" />
          ))
        ) : (
          <rect x="66" y="24.5" width="136" height="6.5" fill="#94a3b8" />
        )}
        <rect x="12" y="15" width="35" height="21" rx="1.5" fill="#f8fafc" stroke="#334155" strokeWidth="1" />
        <rect x="12" y="25" width="35" height="11" fill={bodyColor} stroke="#0f172a" strokeWidth="0.8" />
        <rect x="12" y="28.5" width="35" height="3.2" fill={stripeColor} />
        <circle cx="15.5" cy="13.8" r="2" fill="#dc2626" />
        <circle cx="43.5" cy="13.8" r="2" fill="#dc2626" />
        {renderWheel(82, 81, 12)}
        {renderWheel(110, 81, 12)}
        {renderWheel(274, 81, 12.5)}
      </svg>
    );
  }

  // 4. HEAVY RESCUES (Full-Height Solid Box, Coffin Lockers, Light Tower, Tandem Axle)
  if (category === 'heavy-rescue') {
    const bodyClip = `hr-${uid}`;
    return (
      <svg viewBox="0 0 308 98" className={className} aria-label={callsign || 'Heavy Rescue'}>
        {renderCadGrid(308, 98)}
        <line x1="12" y1="89" x2="296" y2="89" stroke="#334155" strokeWidth="1" />
        <rect x="12" y="70" width="9" height="4.5" rx="0.7" fill="#e2e8f0" stroke="#334155" strokeWidth="0.7" />
        <rect x="26" y="74" width="234" height="3" fill="#0f172a" />
        {/* Rooftop Upper Coffin Lockers & Stowed Will-Burt Scene Light Tower */}
        <rect x="24" y="19.5" width="110" height="5" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
        <rect x="142" y="18" width="40" height="6.5" rx="0.8" fill="#334155" stroke="#0f172a" strokeWidth="0.8" />
        <rect x="146" y="15.2" width="14" height="3" rx="0.6" fill="#e2e8f0" stroke="#334155" strokeWidth="0.6" />
        <line x1="160" y1="16.8" x2="178" y2="21.5" stroke="#94a3b8" strokeWidth="1.4" />
        <defs><clipPath id={bodyClip}><rect x="18" y="24" width="174" height="51" rx="1.5" /></clipPath></defs>
        <rect x="18" y="24" width="174" height="51" rx="1.5" fill={bodyColor} />
        <g clipPath={`url(#${bodyClip})`}>
          {renderTwoTone(18, 24, 174, 51, { allowRoofCap: false })}
          {isSeagrave && <rect x="18" y="67" width="174" height="8" fill="#cbd5e1" opacity="0.9" />}
          {renderStripe(18, 55, 174, 5)}
          {renderEraAndWearOverlays(18, 24, 174, 51, { showRearChevron: true, showPerimeterLeds: true })}
        </g>
        <rect x="18" y="24" width="174" height="51" rx="1.5" fill="none" stroke="#0f172a" strokeWidth="1.15" />
        {/* 4 Full-Depth Technical Rescue Compartments */}
        {renderCompartment(24, 29, 32, 40)}
        {renderCompartment(62, 29, 36, 26)}
        {renderCompartment(104, 29, 36, 26)}
        {renderCompartment(146, 29, 38, 40)}
        {firePlacement === 'body' && renderUnitBadge(31, 39)}
        {renderOEMCab(196, 75, roofLift, false, true)}
        {renderWheel(80, 76, 12)}
        {renderWheel(108, 76, 12)}
        {renderWheel(252, 76, 12.5)}
      </svg>
    );
  }

  // 4b. BRUSH / WILDLAND TRUCKS (Type 6 Pickup Skid & Type 3 4x4 Commercial Wildland)
  if (category === 'brush') {
    const hasOffRoadPkg = upfitOption === 'offroad-turret';
    const effectiveTank = tankGal || (isInternational ? 500 : 300);
    const liftY = hasOffRoadPkg ? -3.2 : 0;
    const headlightFill = isModern ? '#e0f2fe' : '#fef08a';

    // Type 3 Heavy 4x4 Wildland Engine (International / BME)
    if (isInternational) {
      const bodyClip = `br3-${uid}`;
      const cabClip = `br3c-${uid}`;
      const tankH = effectiveTank >= 500 ? 6.5 : 4.2;
      const cabPath = `M 164 ${30 + liftY} L 210 ${30 + liftY} L 222 ${46 + liftY} L 252 ${50 + liftY} L 252 ${71 + liftY} L 164 ${71 + liftY} Z`;
      return (
        <svg viewBox="0 0 288 100" className={className} aria-label={callsign || 'Type 3 Wildland Engine'}>
          {renderCadGrid(288, 100)}
          <line x1="12" y1="90" x2="276" y2="90" stroke="#334155" strokeWidth="1" />
          {/* High-Clearance 4x4 Frame & Skid Plate */}
          <rect x="28" y={70 + liftY} width="222" height="3.5" fill="#0f172a" />
          <path d={`M 244 ${73 + liftY} L 258 ${69 + liftY} L 258 ${72 + liftY} L 244 ${76 + liftY} Z`} fill="#64748b" />
          {/* Vertical Chrome Exhaust Stack */}
          <rect x="157" y={18 + liftY} width="3.2" height="46" rx="1" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
          <path d={`M 157 ${18 + liftY} Q 154 ${14 + liftY} 152 ${16 + liftY}`} fill="none" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
          {/* Upper Poly Tank & Wildland Hosebed */}
          <rect x="28" y={30 - tankH + liftY} width="102" height={tankH} rx="1.2" fill="#334155" stroke="#0f172a" strokeWidth="0.8" />
          <rect x="34" y={30 - tankH + 1.2 + liftY} width="54" height={Math.max(2, tankH - 2.4)} rx="0.6" fill="#d97706" />
          {/* Rear Wildland Body */}
          <defs><clipPath id={bodyClip}><rect x="20" y={30 + liftY} width="136" height="41" rx="1.6" /></clipPath></defs>
          <rect x="20" y={30 + liftY} width="136" height="41" rx="1.6" fill={bodyColor} />
          <g clipPath={`url(#${bodyClip})`}>
            {renderTwoTone(20, 30 + liftY, 136, 41, { allowRoofCap: false })}
            {renderStripe(20, 52 + liftY, 136, 4.8)}
            {renderEraAndWearOverlays(20, 30 + liftY, 136, 41, { showRearChevron: true, showPerimeterLeds: true })}
          </g>
          <rect x="20" y={30 + liftY} width="136" height="41" rx="1.6" fill="none" stroke="#0f172a" strokeWidth="1.15" />
          {renderCompartment(26, 35 + liftY, 30, 31)}
          {renderCompartment(61, 35 + liftY, 32, 19)}
          {renderCompartment(98, 35 + liftY, 26, 31)}
          {/* Pump-and-Roll Side Control Panel */}
          <rect x="128" y={34 + liftY} width="24" height="33" rx="1.2" fill="#1e293b" stroke="#0f172a" strokeWidth="0.85" />
          <circle cx="135" cy={41 + liftY} r="1.9" fill="#f8fafc" />
          <circle cx="141" cy={41 + liftY} r="1.9" fill="#f8fafc" />
          <circle cx="147" cy={41 + liftY} r="1.9" fill="#f8fafc" />
          <circle cx="136" cy={57 + liftY} r="3.2" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.65" />
          <circle cx="145" cy={57 + liftY} r="3.2" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.65" />
          {firePlacement === 'body' && renderUnitBadge(31, 44 + liftY)}
          {/* International 4x4 Commercial Cab */}
          <defs><clipPath id={cabClip}><path d={cabPath} /></clipPath></defs>
          <path d={cabPath} fill={bodyColor} />
          <g clipPath={`url(#${cabClip})`}>
            {renderTwoTone(164, 29 + liftY, 90, 42, { allowRoofCap: true, roofCapH: 6 })}
            {renderStripe(164, 54 + liftY, 90, 4.6)}
            {renderCabHashMarks(228, 49 + liftY)}
            {renderEraAndWearOverlays(164, 30 + liftY, 88, 41, { showRearChevron: false, showPerimeterLeds: true })}
          </g>
          <path d={cabPath} fill="none" stroke="#0f172a" strokeWidth="1.15" />
          {renderLightbar(186, 26 + liftY)}
          <rect x="170" y={35 + liftY} width="16" height="11" rx="1.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <path d={`M 190 ${34 + liftY} L 208 ${34 + liftY} L 216 ${46 + liftY} L 190 ${46 + liftY} Z`} fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <rect x="249" y={50 + liftY} width="3.6" height="12" fill="#cbd5e1" />
          <rect x="245" y={54 + liftY} width="4.2" height="3.6" rx="0.5" fill={headlightFill} />
          {/* Heavy Off-Road Front Bumper + Optional Ranch Guard, Winch & Bumper Turret */}
          <rect x="250" y={63 + liftY} width="12" height="8" rx="1.2" fill={hasOffRoadPkg ? '#1e293b' : '#cbd5e1'} stroke="#0f172a" strokeWidth="0.8" />
          {hasOffRoadPkg && (
            <g>
              {/* Steel Ranch Brush Guard */}
              <path d={`M 255 ${63 + liftY} L 258 ${48 + liftY} L 266 ${49 + liftY} L 268 ${64 + liftY}`} fill="none" stroke="#0f172a" strokeWidth="2.1" strokeLinejoin="round" />
              <line x1="257" y1={54 + liftY} x2="267" y2={54 + liftY} stroke="#334155" strokeWidth="1.3" />
              <line x1="257" y1={59 + liftY} x2="267.5" y2={59 + liftY} stroke="#334155" strokeWidth="1.3" />
              {/* Front Winch Drum */}
              <rect x="261" y={64 + liftY} width="6.5" height="5" rx="0.8" fill="#475569" stroke="#0f172a" strokeWidth="0.7" />
              {/* Remote Bumper Monitor / Water Turret */}
              <rect x="260" y={44 + liftY} width="5" height="4.5" rx="0.7" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.6" />
              <line x1="264" y1={45.5 + liftY} x2="273" y2={42 + liftY} stroke="#eab308" strokeWidth="2.2" strokeLinecap="round" />
              {/* Rooftop LED Off-Road Bar */}
              <rect x="136" y={23 + liftY} width="14" height="3" rx="0.8" fill="#fef08a" stroke="#0f172a" strokeWidth="0.6" />
            </g>
          )}
          {firePlacement === 'rear-door' ? (
            <>
              {renderUnitBadge(170, 58 + liftY)}
              {renderLettering(initials, 194, 58 + liftY, { fontSize: 6, defaultFill: stripeColor })}
            </>
          ) : (
            <>
              {renderLettering(initials, 170, 64 + liftY, { fontSize: 6, defaultFill: stripeColor })}
              {firePlacement === 'front-door' && renderUnitBadge(191, 58 + liftY)}
            </>
          )}
          {renderWheel(76, 76, 13.5, { offRoad: true })}
          {renderWheel(218, 76, 13.5, { offRoad: true })}
        </svg>
      );
    }

    // Type 6 4x4 Brush Truck (Ford F-550 / Skeeter OR Ram 5500 / Weis Fire)
    const cabClip = `br6c-${uid}`;
    const bedClip = `br6b-${uid}`;
    const tankW = effectiveTank >= 500 ? 64 : effectiveTank >= 300 ? 52 : 42;
    const tankH = effectiveTank >= 500 ? 18 : effectiveTank >= 300 ? 15 : 12.5;
    const hoodPath = isRam
      ? `M 140 ${34 + liftY} L 194 ${34 + liftY} L 207 ${48 + liftY} L 244 ${50 + liftY} L 246 ${54 + liftY} L 246 ${72 + liftY} L 140 ${72 + liftY} Z`
      : `M 140 ${35 + liftY} L 194 ${35 + liftY} L 208 ${49 + liftY} L 243 ${52 + liftY} Q 246 ${53 + liftY} 246 ${57 + liftY} L 246 ${72 + liftY} L 140 ${72 + liftY} Z`;

    return (
      <svg viewBox="0 0 282 98" className={className} aria-label={callsign || 'Brush Truck'}>
        {renderCadGrid(282, 98)}
        <line x1="12" y1="88" x2="270" y2="88" stroke="#334155" strokeWidth="1" />
        {/* 4x4 Chassis Frame & Running Board */}
        <rect x="26" y={71 + liftY} width="212" height="3.2" fill="#0f172a" />
        <rect x="144" y={71 + liftY} width="56" height="2.4" rx="0.8" fill="#64748b" />
        {/* Heavy-Duty Wildland Headache Rack Behind Cab */}
        <rect x="132" y={32 + liftY} width="4.2" height="24" rx="0.8" fill="#1e293b" stroke="#0f172a" strokeWidth="0.7" />
        <rect x="129" y={30 + liftY} width="10" height="3" rx="0.6" fill="#334155" />
        {hasOffRoadPkg && (
          <rect x="128" y={27 + liftY} width="12" height="2.8" rx="0.7" fill="#fef08a" stroke="#0f172a" strokeWidth="0.55" />
        )}
        {/* Skid Unit: Poly Booster Tank + Booster Hose Reel + Auxiliary Pump Engine */}
        <rect x={128 - tankW} y={53 - tankH + liftY} width={tankW} height={tankH} rx="1.6" fill="#0f172a" stroke="#475569" strokeWidth="0.9" />
        <rect x={130 - tankW} y={55 - tankH + liftY} width={tankW - 4} height="3" rx="0.5" fill="#334155" />
        {/* Booster Hose Reel (Single or Dual at 300+ Gal) */}
        <circle cx="42" cy={47 + liftY} r="7" fill="#dc2626" stroke="#0f172a" strokeWidth="0.9" />
        <circle cx="42" cy={47 + liftY} r="3.4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
        {effectiveTank >= 300 && (
          <>
            <circle cx="55" cy={47 + liftY} r="5.4" fill="#b91c1c" stroke="#0f172a" strokeWidth="0.8" />
            <circle cx="55" cy={47 + liftY} r="2.5" fill="#cbd5e1" />
          </>
        )}
        {/* Auxiliary Kubota Skid Pump & Chrome Discharge Pipe */}
        <rect x="24" y={45 + liftY} width="11" height="8.5" rx="1" fill="#64748b" stroke="#0f172a" strokeWidth="0.7" />
        <line x1="29" y1={45 + liftY} x2="29" y2={38 + liftY} stroke="#cbd5e1" strokeWidth="1.6" />
        {effectiveTank >= 500 && (
          <line x1="92" y1={53 - tankH + liftY} x2="103" y2={48 - tankH + liftY} stroke="#eab308" strokeWidth="2" strokeLinecap="round" />
        )}
        {/* Aluminum Diamond-Plate Flatbed + Side Wildland Tool Lockers */}
        <defs><clipPath id={bedClip}><rect x="18" y={53 + liftY} width="118" height="19" rx="1.4" /></clipPath></defs>
        <rect x="18" y={53 + liftY} width="118" height="19" rx="1.4" fill={bodyColor} />
        <g clipPath={`url(#${bedClip})`}>
          {renderTwoTone(18, 53 + liftY, 118, 19, { allowRoofCap: false })}
          <rect x="18" y={53 + liftY} width="118" height="3.2" fill="#cbd5e1" />
          {renderStripe(18, 61 + liftY, 118, 3.8)}
          {renderEraAndWearOverlays(18, 53 + liftY, 118, 19, { showRearChevron: true, showPerimeterLeds: true })}
        </g>
        <rect x="18" y={53 + liftY} width="118" height="19" rx="1.4" fill="none" stroke="#0f172a" strokeWidth="1.1" />
        {/* Side Aluminum Wildland Tool Boxes */}
        <rect x="25" y={57 + liftY} width="26" height="12" rx="1" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        <rect x="97" y={57 + liftY} width="32" height="12" rx="1" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        <line x1="34" y1={60 + liftY} x2="42" y2={60 + liftY} stroke="#0f172a" strokeWidth="1" />
        <line x1="109" y1={60 + liftY} x2="117" y2={60 + liftY} stroke="#0f172a" strokeWidth="1" />
        {firePlacement === 'body' && renderUnitBadge(80, 48 + liftY)}
        {/* Crew-Cab 4x4 Pickup Cab (Ford F-550 or Ram 5500) */}
        <defs><clipPath id={cabClip}><path d={hoodPath} /></clipPath></defs>
        <path d={hoodPath} fill={bodyColor} />
        <g clipPath={`url(#${cabClip})`}>
          {renderTwoTone(140, 34 + liftY, 108, 38, { allowRoofCap: true, roofCapH: 5.5 })}
          {renderStripe(140, 58 + liftY, 108, 4)}
          {renderCabHashMarks(220, 54 + liftY)}
          {renderEraAndWearOverlays(140, 35 + liftY, 106, 37, { showRearChevron: false, showPerimeterLeds: true })}
        </g>
        <path d={hoodPath} fill="none" stroke="#0f172a" strokeWidth="1.1" />
        {renderLightbar(168, 31 + liftY)}
        {/* Crew Cab Rear & Front Windows */}
        <rect x="146" y={39 + liftY} width="20" height="10.5" rx="1.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
        <path d={`M 170 ${39 + liftY} L 191 ${39 + liftY} L 201 ${49.5 + liftY} L 170 ${49.5 + liftY} Z`} fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
        {/* Grille & Headlight */}
        <rect x="243" y={53 + liftY} width="3.6" height="12" fill={isRam ? '#1e293b' : '#cbd5e1'} stroke="#0f172a" strokeWidth="0.4" />
        <rect x="238" y={56 + liftY} width="4.8" height="3.8" rx="0.6" fill={headlightFill} />
        {/* Front Bumper + Optional Off-Road Ranch Guard, Winch & Bumper Turret */}
        <rect x="242" y={65 + liftY} width="10" height="7" rx="1" fill={hasOffRoadPkg ? '#1e293b' : '#cbd5e1'} stroke="#0f172a" strokeWidth="0.8" />
        {hasOffRoadPkg && (
          <g>
            {/* Heavy Steel Brush Guard */}
            <path d={`M 248 ${65 + liftY} L 251 ${50 + liftY} L 259 ${51 + liftY} L 261 ${66 + liftY}`} fill="none" stroke="#0f172a" strokeWidth="2.1" strokeLinejoin="round" />
            <line x1="250" y1={56 + liftY} x2="260" y2={56 + liftY} stroke="#334155" strokeWidth="1.3" />
            <line x1="250" y1={61 + liftY} x2="260.5" y2={61 + liftY} stroke="#334155" strokeWidth="1.3" />
            {/* Winch Housing */}
            <rect x="253" y={65.5 + liftY} width="6.5" height="4.8" rx="0.8" fill="#475569" stroke="#0f172a" strokeWidth="0.7" />
            {/* Remote Front Bumper Water Monitor / Turret */}
            <rect x="252" y={46 + liftY} width="5" height="4.2" rx="0.7" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.6" />
            <line x1="256" y1={47.5 + liftY} x2="265" y2={44 + liftY} stroke="#eab308" strokeWidth="2.1" strokeLinecap="round" />
          </g>
        )}
        {/* Cab Door Lettering & Unit Badge */}
        {firePlacement === 'rear-door' ? (
          <>
            {renderUnitBadge(147, 60.5 + liftY)}
            {renderLettering(initials, 173, 60.5 + liftY, { fontSize: 5.8, defaultFill: stripeColor })}
          </>
        ) : (
          <>
            {renderLettering(initials, 146, 65 + liftY, { fontSize: 5.8, defaultFill: stripeColor })}
            {firePlacement === 'front-door' && renderUnitBadge(172, 60.5 + liftY)}
          </>
        )}
        {renderWheel(73, 75, 12.2, { offRoad: true })}
        {renderWheel(217, 75, 12.2, { offRoad: true })}
      </svg>
    );
  }

  // 4c. TANKERS / WATER TENDERS (Elliptical Stainless, Kenworth T880 Vocational, Pierce Custom Tandem)
  if (category === 'tanker') {
    const effectiveTank = tankGal || (isPierce ? 2500 : 3000);
    const effectivePump = pumpGpm || (isPierce ? 1500 : 1000);
    const hasMidshipPump = effectivePump >= 1000;
    const hasFoldingTankRack = effectiveTank >= 2500;
    const hasDualDump = effectiveTank >= 3000;
    const tankTopY = effectiveTank >= 3000 ? 22 : effectiveTank >= 2500 ? 25 : 28;
    const tankH = 75 - tankTopY;
    const bodyClip = `tnk-${uid}`;
    const kwClip = `kw-${uid}`;
    const tankGradId = `tnkgrad-${uid}`;
    const headlightFill = isModern ? '#e0f2fe' : '#fef08a';

    // Custom Kenworth T880 Long-Nose Vocational Cab Helper
    const renderKenworthCab = (cabX, floorY) => {
      const kwPath = `M ${cabX} 29 L ${cabX + 40} 29 L ${cabX + 46} 45 L ${cabX + 86} 47 L ${cabX + 88} ${floorY} L ${cabX} ${floorY} Z`;
      return (
        <g>
          {/* Tall Vertical Chrome Exhaust Stack */}
          <rect x={cabX - 4.5} y="15" width="3.5" height="52" rx="1" fill="#e2e8f0" stroke="#334155" strokeWidth="0.65" />
          <path d={`M ${cabX - 3} 15 Q ${cabX - 7} 11 ${cabX - 9} 13.5`} fill="none" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
          <defs><clipPath id={kwClip}><path d={kwPath} /></clipPath></defs>
          <path d={kwPath} fill={bodyColor} />
          <g clipPath={`url(#${kwClip})`}>
            {renderTwoTone(cabX, 28, 90, floorY - 28, { allowRoofCap: true, roofCapH: 6 })}
            {renderStripe(cabX, floorY - 17, 90, 4.6)}
            {renderCabHashMarks(cabX + 64, floorY - 22)}
            {renderEraAndWearOverlays(cabX, 29, 88, floorY - 29, { showRearChevron: false, showPerimeterLeds: true })}
          </g>
          <path d={kwPath} fill="none" stroke="#0f172a" strokeWidth="1.15" />
          {renderLightbar(cabX + 16, 25)}
          {/* Cab Door & Windshield */}
          <path d={`M ${cabX + 12} 34 L ${cabX + 37} 34 L ${cabX + 43} 46 L ${cabX + 12} 46 Z`} fill="#0f172a" stroke="#64748b" strokeWidth="0.85" />
          {/* Chrome Fuel Tank Under Cab */}
          <rect x={cabX + 4} y={floorY - 9} width="26" height="8" rx="3" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
          {/* Kenworth Chrome Grille & Dual Headlights */}
          <rect x={cabX + 84} y="47" width="4.5" height="19" rx="0.8" fill="#e2e8f0" stroke="#334155" strokeWidth="0.7" />
          <rect x={cabX + 79} y="53" width="5" height="4" rx="0.6" fill={headlightFill} />
          <rect x={cabX + 83} y={floorY - 7} width="11" height="7" rx="1.2" fill="#e2e8f0" stroke="#334155" strokeWidth="0.8" />
          {renderLettering(initials, cabX + 8, floorY - 11.5, { fontSize: 5.8, defaultFill: stripeColor })}
          {(firePlacement === 'front-door' || firePlacement === 'rear-door') && renderUnitBadge(cabX + 18, 56.5)}
        </g>
      );
    };

    return (
      <svg viewBox="0 0 320 102" className={className} aria-label={callsign || 'Tanker / Water Tender'}>
        {renderCadGrid(320, 102)}
        <line x1="12" y1="91" x2="308" y2="91" stroke="#334155" strokeWidth="1" />
        <defs>
          <linearGradient id={tankGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="32%" stopColor="#cbd5e1" />
            <stop offset="68%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <clipPath id={bodyClip}>
            <rect x="24" y={tankTopY} width="174" height={tankH} rx={isElliptical ? 11 : 1.8} />
          </clipPath>
        </defs>
        {/* Heavy Tandem Chassis Frame */}
        <rect x="26" y="75" width="246" height="3.5" fill="#0f172a" />
        {/* Rear Newton Quick-Dump Water Chute */}
        <path d="M 10 64 L 24 61 L 24 72 L 10 74 Z" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.85" />
        {hasDualDump && (
          <rect x="14" y="55" width="10" height="5.5" rx="0.8" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.7" />
        )}

        {isElliptical ? (
          /* ELLIPTICAL POLISHED STAINLESS WATER TANKER BODY */
          <g>
            {/* Top Fill Dome Hatch */}
            <rect x="92" y={tankTopY - 4} width="26" height="4.5" rx="1.2" fill="#e2e8f0" stroke="#334155" strokeWidth="0.8" />
            {/* Main Polished Elliptical Barrel */}
            <rect x="24" y={tankTopY} width="144" height={tankH - 13} rx="12" fill={`url(#${tankGradId})`} stroke="#334155" strokeWidth="1.15" />
            {/* Colored Livery Center Band on Barrel */}
            <rect x="25" y={tankTopY + 11} width="142" height={Math.max(12, tankH - 35)} fill={bodyColor} opacity="0.94" />
            {renderStripe(25, tankTopY + Math.round((tankH - 13) * 0.48), 142, 4.4)}
            {/* Stainless Retention Bands */}
            {[46, 82, 118, 150].map((bx) => (
              <line key={bx} x1={bx} y1={tankTopY + 1} x2={bx} y2={tankTopY + tankH - 14} stroke="#475569" strokeWidth="1.1" opacity="0.7" />
            ))}
            {/* Lower Skirt & Wheel-Well Body */}
            <rect x="24" y="61" width="146" height="15" rx="1.2" fill={bodyColor} stroke="#0f172a" strokeWidth="1.1" />
            {renderRearChevron(24, 61, 15)}
            {renderCompartment(30, 63, 24, 11)}
            {renderCompartment(136, 63, 28, 11)}
            {/* Zico Folding Portable Drop-Tank Rack on Side (2500+ Gal) */}
            {hasFoldingTankRack && (
              <g>
                <rect x="52" y={tankTopY + 7} width="84" height="11" rx="1.2" fill="#1e293b" stroke="#0f172a" strokeWidth="0.85" />
                <rect x="55" y={tankTopY + 9} width="78" height="7" rx="0.6" fill="#f59e0b" opacity="0.9" />
                <line x1="68" y1={tankTopY + 7} x2="68" y2={tankTopY + 18} stroke="#cbd5e1" strokeWidth="1.3" />
                <line x1="120" y1={tankTopY + 7} x2="120" y2={tankTopY + 18} stroke="#cbd5e1" strokeWidth="1.3" />
              </g>
            )}
            {firePlacement === 'body' && renderUnitBadge(32, tankTopY + 18)}
          </g>
        ) : (
          /* ENCLOSED BODY TANKER-PUMPER (Pierce Enforcer or Kenworth/Rosenbauer) */
          <g>
            {/* Rooftop Hosebed & Portable Tank Chute */}
            <rect x="30" y={tankTopY - 4} width="114" height="4.2" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.75" />
            <rect x="24" y={tankTopY} width="174" height={tankH} rx="1.6" fill={bodyColor} />
            <g clipPath={`url(#${bodyClip})`}>
              {renderTwoTone(24, tankTopY, 174, tankH, { allowRoofCap: false })}
              {isStainlessBody && <rect x="24" y="67" width="174" height="8" fill="#cbd5e1" opacity="0.92" />}
              {renderStripe(24, 54, 146, 5)}
              {renderEraAndWearOverlays(24, tankTopY, 174, tankH, { showRearChevron: true, showPerimeterLeds: true })}
            </g>
            <rect x="24" y={tankTopY} width="174" height={tankH} rx="1.6" fill="none" stroke="#0f172a" strokeWidth="1.15" />
            {renderCompartment(30, tankTopY + 5, 28, tankH - 11)}
            {renderCompartment(134, tankTopY + 5, 28, tankH - 11)}
            {/* Zico Folding Drop Tank Bay Above Tandem Wheels (2500+ Gal) */}
            {hasFoldingTankRack ? (
              <g>
                <rect x="64" y={tankTopY + 6} width="64" height="16" rx="1.2" fill="#1e293b" stroke="#0f172a" strokeWidth="0.85" />
                <rect x="67" y={tankTopY + 8.5} width="58" height="11" rx="0.7" fill="#f59e0b" opacity="0.9" />
                <line x1="78" y1={tankTopY + 6} x2="78" y2={tankTopY + 22} stroke="#e2e8f0" strokeWidth="1.4" />
                <line x1="114" y1={tankTopY + 6} x2="114" y2={tankTopY + 22} stroke="#e2e8f0" strokeWidth="1.4" />
              </g>
            ) : (
              renderCompartment(64, tankTopY + 6, 64, 17)
            )}
            {firePlacement === 'body' && renderUnitBadge(35, tankTopY + 14.5)}
          </g>
        )}

        {/* Pump Module: Midship Pump Panel (1000+ GPM) vs Compact PTO Transfer Panel (500 GPM) */}
        {hasMidshipPump ? (
          <g>
            <rect x="170" y={tankTopY + 3} width="26" height={tankH - 6} rx="1.2" fill="#1e293b" stroke="#0f172a" strokeWidth="0.9" />
            <circle cx="177" cy={tankTopY + 10} r="1.9" fill="#f8fafc" />
            <circle cx="183" cy={tankTopY + 10} r="1.9" fill="#f8fafc" />
            <circle cx="189" cy={tankTopY + 10} r="1.9" fill="#f8fafc" />
            {effectivePump >= 1500 && (
              <rect x="172" y={tankTopY + 15} width="22" height="5" rx="0.7" fill="#d97706" stroke="#0f172a" strokeWidth="0.5" />
            )}
            <circle cx="178" cy="61" r="3.6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.7" />
            <circle cx="188" cy="61" r="3.6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.7" />
          </g>
        ) : (
          <g>
            <rect x="172" y="54" width="22" height="19" rx="1" fill="#1e293b" stroke="#0f172a" strokeWidth="0.8" />
            <circle cx="183" cy="64" r="3.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.7" />
          </g>
        )}

        {/* Cab: Kenworth T880 Long-Nose OR Commercial Freightliner OR Custom Pierce */}
        {isKenworth ? renderKenworthCab(202, 76) : renderOEMCab(202, 76, isPierce ? roofLift : 0, false, false)}

        {/* Heavy Tandem Rear Axles + Steer Axle */}
        {renderWheel(80, 77, 12.2)}
        {renderWheel(109, 77, 12.2)}
        {renderWheel(isKenworth ? 268 : 262, 77, 12.5)}
      </svg>
    );
  }

  // 4d. HAZMAT / MOBILE COMMAND UNITS (Walk-In Command Center, Awning, HVAC, Telescoping Mast & Sat Dome)
  if (category === 'hazmat') {
    const hasCommandMast = upfitOption === 'command-mast';
    const bodyClip = `hm-${uid}`;
    return (
      <svg viewBox="0 0 320 104" className={className} aria-label={callsign || 'HazMat / Mobile Command'}>
        {renderCadGrid(320, 104)}
        <line x1="12" y1="93" x2="308" y2="93" stroke="#334155" strokeWidth="1" />
        {/* Rear Entry Bumper & Chassis */}
        <rect x="12" y="74" width="9" height="4.5" rx="0.7" fill="#e2e8f0" stroke="#334155" strokeWidth="0.7" />
        <rect x="26" y="78" width="242" height="3.2" fill="#0f172a" />
        {/* Rooftop Dual HVAC Pods */}
        <rect x="44" y="21" width="24" height="5" rx="1.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.75" />
        <rect x="128" y="21" width="24" height="5" rx="1.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.75" />
        {/* Optional Full Mobile Command Tech Suite: Telescoping Mast, Satellite Dome, Will-Burt Light Tower */}
        {hasCommandMast ? (
          <g>
            {/* Telescoping Pneumatic Antenna & PTZ Camera Mast */}
            <rect x="24" y="6" width="3.2" height="20" rx="0.6" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
            <rect x="21" y="4" width="9.2" height="3.5" rx="0.8" fill="#1e293b" stroke="#64748b" strokeWidth="0.6" />
            <circle cx="29" cy="5.7" r="1.2" fill="#38bdf8" />
            {/* Ku-Band Satellite Dish Dome */}
            <path d="M 80 26 Q 94 11 108 26 Z" fill="#f8fafc" stroke="#475569" strokeWidth="0.85" />
            <rect x="78" y="24.5" width="32" height="2.2" rx="0.6" fill="#64748b" />
            {/* Will-Burt Stowed Scene Light Tower */}
            <rect x="160" y="19.5" width="28" height="6.5" rx="0.8" fill="#334155" stroke="#0f172a" strokeWidth="0.75" />
            <rect x="163" y="16.8" width="12" height="2.8" rx="0.5" fill="#fef08a" stroke="#334155" strokeWidth="0.55" />
          </g>
        ) : (
          /* Standard Low-Profile Radio Antenna & Stowed Lightbar */
          <g>
            <line x1="30" y1="26" x2="30" y2="12" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="164" y="22" width="22" height="4" rx="0.7" fill="#475569" stroke="#0f172a" strokeWidth="0.6" />
          </g>
        )}
        {/* Main Walk-In HazMat / Mobile Command Body */}
        <defs><clipPath id={bodyClip}><rect x="18" y="26" width="180" height="53" rx="1.8" /></clipPath></defs>
        <rect x="18" y="26" width="180" height="53" rx="1.8" fill={bodyColor} />
        <g clipPath={`url(#${bodyClip})`}>
          {renderTwoTone(18, 26, 180, 53, { allowRoofCap: true, roofCapH: 7 })}
          {isStainlessBody && <rect x="18" y="71" width="180" height="8" fill="#cbd5e1" opacity="0.92" />}
          {renderStripe(18, 56, 180, 5)}
          {renderEraAndWearOverlays(18, 26, 180, 53, { showRearChevron: true, showPerimeterLeds: true })}
        </g>
        <rect x="18" y="26" width="180" height="53" rx="1.8" fill="none" stroke="#0f172a" strokeWidth="1.15" />
        {/* Side Roll-Out Command Awning Housing (Extended Lip when Command Mast Suite selected) */}
        <rect
          x="32"
          y="28.5"
          width={hasCommandMast ? 156 : 124}
          height={hasCommandMast ? 4.4 : 2.8}
          rx="1"
          fill={hasCommandMast ? '#e2e8f0' : '#94a3b8'}
          stroke="#334155"
          strokeWidth="0.65"
        />
        {/* Tinted Walk-In Conference / Command Post Windows */}
        <rect x="66" y="35.5" width="38" height="14" rx="1.4" fill="#0f172a" stroke="#64748b" strokeWidth="0.85" />
        <rect x="110" y="35.5" width="38" height="14" rx="1.4" fill="#0f172a" stroke="#64748b" strokeWidth="0.85" />
        <line x1="70" y1="38" x2="82" y2="38" stroke="#38bdf8" strokeWidth="0.8" opacity="0.55" />
        <line x1="114" y1="38" x2="128" y2="38" stroke="#38bdf8" strokeWidth="0.8" opacity="0.55" />
        {/* Lower HazMat Metering, Decon & Generator Compartments */}
        {renderCompartment(24, 36, 34, 38)}
        {renderCompartment(154, 36, 38, 38)}
        {/* NFPA 704 4-Color HazMat Diamond Placard */}
        <g transform="translate(102, 54)">
          <polygon points="5,0 10,5 5,10 0,5" fill="#f8fafc" stroke="#0f172a" strokeWidth="0.55" />
          <polygon points="5,0.5 7.5,3 5,5.5 2.5,3" fill="#ef4444" />
          <polygon points="2.5,3 5,5.5 2.5,8 0.5,5.5" fill="#2563eb" />
          <polygon points="7.5,3 9.5,5.5 7.5,8 5,5.5" fill="#facc15" />
        </g>
        {firePlacement === 'body' && renderUnitBadge(30, 46)}
        {/* Cab (Commercial Freightliner LDV or Custom Pierce/Spartan Tandem) */}
        {renderOEMCab(202, 79, isCommercial ? 0 : roofLift, false, !isCommercial)}
        {/* Tandem Rear Axles + Front Steer */}
        {renderWheel(82, 80, 12.2)}
        {renderWheel(111, 80, 12.2)}
        {renderWheel(260, 80, 12.5)}
      </svg>
    );
  }

  // 4e. BATTALION CHIEF / COMMAND SUVs (Chevy Tahoe PPV, Ford Expedition MAX SSV, Ford F-250 Command Buggy w/ Cap)
  if (category === 'command-suv') {
    const hasTactical = upfitOption === 'tactical-command';
    const suvClip = `suv-${uid}`;
    const headlightFill = isModern ? '#e0f2fe' : '#fef08a';

    // Ford F-250 Crew-Cab Command Pickup w/ Color-Matched Fiberglass Topper
    if (isF250) {
      const bodyPath =
        'M 22 48 L 24 31 Q 26 27 32 27 L 166 27 L 182 43 L 226 46 Q 231 47 231 52 L 231 68 L 22 68 Z';
      return (
        <svg viewBox="0 0 264 92" className={className} aria-label={callsign || 'Battalion Command Buggy'}>
          {renderCadGrid(264, 92)}
          <line x1="12" y1="81" x2="252" y2="81" stroke="#334155" strokeWidth="1" />
          {/* Roof Antennas & Optional Tactical Floodlight Pod */}
          {hasTactical && (
            <g>
              <line x1="56" y1="27" x2="56" y2="11" stroke="#cbd5e1" strokeWidth="1.1" />
              <line x1="72" y1="27" x2="72" y2="14" stroke="#cbd5e1" strokeWidth="1.1" />
              <rect x="86" y="22.5" width="16" height="4.5" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.65" />
              <rect x="89" y="23.6" width="10" height="2" rx="0.5" fill="#fef08a" />
            </g>
          )}
          <defs><clipPath id={suvClip}><path d={bodyPath} /></clipPath></defs>
          <path d={bodyPath} fill={bodyColor} />
          <g clipPath={`url(#${suvClip})`}>
            {renderTwoTone(22, 26, 210, 42, { allowRoofCap: true, roofCapH: 6 })}
            {renderStripe(22, 53, 210, 4.2)}
            {renderCabHashMarks(204, 49)}
            {renderEraAndWearOverlays(22, 27, 209, 41, { showRearChevron: true, showPerimeterLeds: true })}
          </g>
          <path d={bodyPath} fill="none" stroke="#0f172a" strokeWidth="1.2" />
          {/* Seam Between Crew Cab & Fiberglass Command Cap */}
          <line x1="112" y1="27" x2="112" y2="68" stroke="#0f172a" strokeWidth="1.15" />
          {/* Command Cap Side Flip-Up Windoor & Lock Handle */}
          <rect x="31" y="32" width="74" height="16" rx="1.6" fill="#0f172a" stroke="#64748b" strokeWidth="0.9" />
          <rect x="61" y="45" width="14" height="2.2" rx="0.6" fill="#cbd5e1" />
          {/* Crew Cab Rear & Front Windows */}
          <rect x="117" y="32" width="22" height="12.5" rx="1.3" fill="#0f172a" stroke="#64748b" strokeWidth="0.85" />
          <path d="M 143 32 L 164 32 L 176 44.5 L 143 44.5 Z" fill="#0f172a" stroke="#64748b" strokeWidth="0.85" />
          {/* Side Step Bar */}
          <rect x="116" y="67.5" width="60" height="2.6" rx="0.8" fill="#475569" stroke="#0f172a" strokeWidth="0.5" />
          {renderLightbar(136, 23.2)}
          {/* Headlight & Grille */}
          <rect x="227" y="48" width="4" height="13" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
          <rect x="221" y="50" width="5.5" height="4" rx="0.6" fill={headlightFill} />
          <rect x="226" y="61" width="9" height="7" rx="1.2" fill={hasTactical ? '#1e293b' : '#cbd5e1'} stroke="#0f172a" strokeWidth="0.8" />
          {/* Optional Tactical Push Bumper w/ Grille LEDs */}
          {hasTactical && (
            <g>
              <path d="M 232 62 L 235 47 L 241 48 L 242 63" fill="none" stroke="#0f172a" strokeWidth="2.1" strokeLinejoin="round" />
              <line x1="234" y1="53" x2="241.5" y2="53" stroke="#334155" strokeWidth="1.4" />
              <rect x="236" y="51.2" width="3.5" height="1.8" fill="#ef4444" />
            </g>
          )}
          {/* Lettering & Battalion Unit Badge */}
          {renderLettering(initials, 34, 62.5, { fontSize: 6.2, defaultFill: stripeColor })}
          {firePlacement === 'body'
            ? renderUnitBadge(82, 62)
            : firePlacement === 'rear-door'
            ? renderUnitBadge(119, 57.5)
            : renderUnitBadge(146, 57.5)}
          {renderWheel(64, 69, 11.8)}
          {renderWheel(198, 69, 11.8)}
        </svg>
      );
    }

    // Chevrolet Tahoe PPV OR Ford Expedition MAX SSV
    const rearX = isExpedition ? 22 : 30;
    const roofStartX = isExpedition ? 27 : 38;
    const bodyPath = `M ${rearX} 54 L ${roofStartX} 29 Q ${roofStartX + 3} 26 ${roofStartX + 9} 26 L 160 26 L 179 42 L 222 45 Q 228 46 229 52 L 229 68 L ${rearX} 68 Z`;

    return (
      <svg viewBox="0 0 264 92" className={className} aria-label={callsign || 'Battalion Chief SUV'}>
        {renderCadGrid(264, 92)}
        <line x1="12" y1="81" x2="252" y2="81" stroke="#334155" strokeWidth="1" />
        {/* Roof Antennas & Optional Tactical Scene Floodlight Pod */}
        {hasTactical && (
          <g>
            <line x1={roofStartX + 18} y1="26" x2={roofStartX + 18} y2="11" stroke="#cbd5e1" strokeWidth="1.1" />
            <line x1={roofStartX + 32} y1="26" x2={roofStartX + 32} y2="14" stroke="#cbd5e1" strokeWidth="1.1" />
            <rect x={roofStartX + 46} y="21.5" width="16" height="4.5" rx="1" fill="#1e293b" stroke="#64748b" strokeWidth="0.65" />
            <rect x={roofStartX + 49} y="22.6" width="10" height="2" rx="0.5" fill="#fef08a" />
          </g>
        )}
        <defs><clipPath id={suvClip}><path d={bodyPath} /></clipPath></defs>
        <path d={bodyPath} fill={bodyColor} />
        <g clipPath={`url(#${suvClip})`}>
          {renderTwoTone(rearX, 25, 210, 43, { allowRoofCap: true, roofCapH: 6 })}
          {renderStripe(rearX, 53, 210, 4.2)}
          {renderCabHashMarks(200, 49)}
          {renderEraAndWearOverlays(rearX, 26, 229 - rearX, 42, { showRearChevron: true, showPerimeterLeds: true })}
        </g>
        <path d={bodyPath} fill="none" stroke="#0f172a" strokeWidth="1.2" />
        {/* Full-Length Tinted 3-Row SUV Greenhouse */}
        <path
          d={`M ${roofStartX + 7} 31 L 156 31 L 173 44 L ${rearX + 10} 44 Z`}
          fill="#0f172a"
          stroke="#64748b"
          strokeWidth="0.85"
        />
        {/* B & C Window Pillars */}
        <line x1={isExpedition ? 82 : 86} y1="31" x2={isExpedition ? 80 : 84} y2="44" stroke="#1e293b" strokeWidth="3.2" />
        <line x1="126" y1="31" x2="126" y2="44" stroke="#1e293b" strokeWidth="3.2" />
        {/* Internal Rear Command Console Hint Behind Cargo Glass */}
        <rect x={rearX + 15} y="37" width="24" height="5.5" rx="0.8" fill="#334155" opacity="0.85" />
        <line x1={rearX + 18} y1="39.5" x2={rearX + 34} y2="39.5" stroke="#38bdf8" strokeWidth="0.8" opacity="0.7" />
        {/* Low-Profile Pursuit LED Lightbar */}
        {renderLightbar(124, 22.3)}
        {/* Lower Running Board */}
        <rect x="82" y="67.5" width="90" height="2.4" rx="0.7" fill="#334155" />
        {/* Grille & Pursuit Headlight */}
        <rect x="225" y="48" width="4" height="12" fill={isChevy ? '#1e293b' : '#cbd5e1'} stroke="#0f172a" strokeWidth="0.45" />
        <rect x="219" y="49.5" width="5.5" height="3.8" rx="0.7" fill={headlightFill} />
        {/* Rear Tail Light */}
        <rect x={rearX} y="47" width="3.5" height="8" rx="0.6" fill="#ef4444" stroke="#0f172a" strokeWidth="0.4" />
        {/* Optional Steel Push Bumper w/ Grille LEDs */}
        {hasTactical && (
          <g>
            <path d="M 227 66 L 231 47 L 237 48 L 238 66 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="0.85" />
            <rect x="232" y="52" width="3.5" height="2" fill="#ef4444" />
            <rect x="232" y="56" width="3.5" height="2" fill="#f8fafc" />
          </g>
        )}
        {/* Lettering & Battalion Unit Badge */}
        {renderLettering(initials, rearX + 14, 62.5, { fontSize: 6.2, defaultFill: stripeColor })}
        {firePlacement === 'body'
          ? renderUnitBadge(rearX + 46, 61.5)
          : firePlacement === 'rear-door'
          ? renderUnitBadge(98, 57.5)
          : renderUnitBadge(138, 57.5)}
        {renderWheel(65, 69, 11.4)}
        {renderWheel(196, 69, 11.4)}
      </svg>
    );
  }

  // 5. PUMPERS & RESCUE-PUMPERS
  const isRescuePumper = category === 'rescue-pumper';
  const bodyTopY = isRescuePumper ? 27 : 32;
  const bodyH = 73 - bodyTopY;
  const bodyClip = `pmp-${uid}`;

  return (
    <svg viewBox="0 0 284 96" className={className} aria-label={callsign || 'Fire Engine'}>
      {renderCadGrid(284, 96)}
      <line x1="12" y1="87" x2="272" y2="87" stroke="#334155" strokeWidth="1" />
      <rect x="14" y="69" width="10" height="4" rx="0.7" fill="#e2e8f0" stroke="#334155" strokeWidth="0.7" />
      <rect x="28" y="72" width="212" height="3" fill="#0f172a" />
      {isRescuePumper ? (
        <rect x="26" y="22.5" width="98" height="4.5" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
      ) : (
        <rect x="26" y="28.5" width="102" height="3.5" rx="0.6" fill="#d97706" />
      )}
      <defs><clipPath id={bodyClip}><rect x="22" y={bodyTopY} width="138" height={bodyH} rx="1.5" /></clipPath></defs>
      <rect x="22" y={bodyTopY} width="138" height={bodyH} rx="1.5" fill={bodyColor} />
      <g clipPath={`url(#${bodyClip})`}>
        {renderTwoTone(22, bodyTopY, 138, bodyH, { allowRoofCap: false })}
        {isSeagrave && <rect x="22" y="65" width="138" height="8" fill="#cbd5e1" opacity="0.9" />}
        {renderStripe(22, 54, 110, 5)}
        {renderEraAndWearOverlays(22, bodyTopY, 138, bodyH, { showRearChevron: true, showPerimeterLeds: true })}
      </g>
      <rect x="22" y={bodyTopY} width="138" height={bodyH} rx="1.5" fill="none" stroke="#0f172a" strokeWidth="1.15" />
      {renderCompartment(27, bodyTopY + 5, 28, bodyH - 11)}
      {renderCompartment(62, bodyTopY + 5, 28, isRescuePumper ? 20 : 16)}
      {renderCompartment(97, bodyTopY + 5, 28, bodyH - 11)}
      {firePlacement === 'body' && renderUnitBadge(32, bodyTopY + 14.5)}
      {/* Mid-Ship Pump Panel */}
      <rect x="131" y={bodyTopY + 3} width="26" height={bodyH - 6} rx="1.2" fill="#1e293b" stroke="#0f172a" strokeWidth="0.9" />
      <circle cx="138" cy={bodyTopY + 10} r="2" fill="#f8fafc" />
      <circle cx="144" cy={bodyTopY + 10} r="2" fill="#f8fafc" />
      <circle cx="150" cy={bodyTopY + 10} r="2" fill="#f8fafc" />
      <circle cx="139" cy="60" r="3.6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.7" />
      <circle cx="149" cy="60" r="3.6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.7" />
      {renderOEMCab(164, 73)}
      {renderWheel(76, 74, 12.5)}
      {renderWheel(220, 74, 12.5)}
    </svg>
  );
}

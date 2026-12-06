import React, { useMemo } from 'react';
import { DEFAULT_LIVERY } from '../data/liveries.js';

let svgUidCounter = 0;

function extractUnitCode(callsign) {
  if (!callsign) return '';
  const cleaned = callsign.replace(/\(.*?\)/g, '').trim();
  const match = cleaned.match(/^([A-Za-z]+)\s*(\d+[A-Za-z]?)/);
  if (match) {
    return `${match[1][0].toUpperCase()}${match[2].toUpperCase()}`;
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

  const renderWheel = (cx, cy, r) => {
    const rimFill = wheelStyle === 'blackout' ? '#1e293b' : wheelStyle === 'painted' ? bodyColor : '#e2e8f0';
    const rimStroke = wheelStyle === 'blackout' ? '#64748b' : '#475569';
    const hubFill = wheelStyle === 'blackout' ? '#475569' : '#94a3b8';
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill="#0f172a" stroke="#334155" strokeWidth="1" />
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

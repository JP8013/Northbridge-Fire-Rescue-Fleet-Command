import React, { useEffect, useMemo, useState } from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import { Icons } from './Icons.jsx';
import {
  DEFAULT_LIVERY,
  FLEET_REPAINT_COST_PER_RIG,
  LIVERY_PRESETS
} from '../data/liveries.js';
import { fmtMoney, fmtShortMoney } from '../utils/format.js';

const VISUAL_LIVERY_KEYS = [
  'primary',
  'roof',
  'twoToneStyle',
  'stripe',
  'stripeOutline',
  'pattern',
  'chevronStyle',
  'cabHashMarks',
  'initials',
  'showUnitNumber',
  'letteringStyle',
  'doorStyle',
  'wheelStyle',
  'lightbarStyle'
];

const FREE_LIVERY_KEYS = ['unitBadgePlacement', 'unitBadgeStyle'];

function hasVisualChanges(a, b) {
  return VISUAL_LIVERY_KEYS.some((k) => (a?.[k] ?? DEFAULT_LIVERY[k]) !== (b?.[k] ?? DEFAULT_LIVERY[k]));
}

function hasFreeChanges(a, b) {
  return FREE_LIVERY_KEYS.some((k) => (a?.[k] ?? DEFAULT_LIVERY[k]) !== (b?.[k] ?? DEFAULT_LIVERY[k]));
}

function normalizeBadgePlacementForTab(tab, placement) {
  if (tab === 'fire') {
    return ['front-door', 'rear-door', 'body'].includes(placement) ? placement : 'front-door';
  }
  return ['rear-box', 'front-box', 'cab-door'].includes(placement)
    ? placement
    : placement === 'rear-door'
    ? 'front-box'
    : 'rear-box';
}

export default function LiveryModal({
  isOpen,
  livery,
  emsLivery,
  fleet,
  operatingFund,
  currentYear,
  onApplyLiveries,
  onClose
}) {
  const [studioTab, setStudioTab] = useState('fire'); // fire | ems
  const [draftFire, setDraftFire] = useState(() => ({
    ...DEFAULT_LIVERY,
    ...livery,
    unitBadgePlacement: normalizeBadgePlacementForTab('fire', livery?.unitBadgePlacement)
  }));
  const [draftEms, setDraftEms] = useState(() => ({
    ...DEFAULT_LIVERY,
    ...emsLivery,
    unitBadgePlacement: normalizeBadgePlacementForTab('ems', emsLivery?.unitBadgePlacement)
  }));
  const [draftCadGrid, setDraftCadGrid] = useState(() => Boolean(livery?.cadGrid));
  const [syncAllOnApply, setSyncAllOnApply] = useState(false);
  const [firePreviewSet, setFirePreviewSet] = useState('core'); // core | specialty

  useEffect(() => {
    if (!isOpen) return;
    setDraftFire({
      ...DEFAULT_LIVERY,
      ...livery,
      unitBadgePlacement: normalizeBadgePlacementForTab('fire', livery?.unitBadgePlacement)
    });
    setDraftEms({
      ...DEFAULT_LIVERY,
      ...emsLivery,
      unitBadgePlacement: normalizeBadgePlacementForTab('ems', emsLivery?.unitBadgePlacement)
    });
    setDraftCadGrid(Boolean(livery?.cadGrid));
    setSyncAllOnApply(false);
  }, [isOpen, livery, emsLivery]);

  const activeDraft = studioTab === 'fire' ? draftFire : draftEms;
  const updateActiveDraft = (patch) => {
    if (studioTab === 'fire') {
      setDraftFire((prev) => ({ ...prev, ...patch }));
    } else {
      setDraftEms((prev) => ({ ...prev, ...patch }));
    }
  };

  const pricing = useMemo(() => {
    const normalizedStoredFire = {
      ...DEFAULT_LIVERY,
      ...livery,
      unitBadgePlacement: normalizeBadgePlacementForTab('fire', livery?.unitBadgePlacement)
    };
    const normalizedStoredEms = {
      ...DEFAULT_LIVERY,
      ...emsLivery,
      unitBadgePlacement: normalizeBadgePlacementForTab('ems', emsLivery?.unitBadgePlacement)
    };
    const fireChanged = hasVisualChanges(normalizedStoredFire, draftFire);
    const emsChanged = hasVisualChanges(normalizedStoredEms, draftEms);
    const freeChanged =
      hasFreeChanges(normalizedStoredFire, draftFire) ||
      hasFreeChanges(normalizedStoredEms, draftEms) ||
      Boolean(livery?.cadGrid) !== Boolean(draftCadGrid) ||
      syncAllOnApply;

    const customOverrideCount = fleet.filter((u) => !u.isUsedPaint && Boolean(u.customLivery)).length;
    const affectedFireRigs = fleet.filter(
      (u) => u.category !== 'ambulance' && !u.isUsedPaint && (syncAllOnApply || !u.customLivery)
    ).length;
    const affectedEmsRigs = fleet.filter(
      (u) => u.category === 'ambulance' && !u.isUsedPaint && (syncAllOnApply || !u.customLivery)
    ).length;

    const repaintedRigs = (fireChanged ? affectedFireRigs : 0) + (emsChanged ? affectedEmsRigs : 0);
    const totalCost = repaintedRigs * FLEET_REPAINT_COST_PER_RIG;

    return {
      fireChanged,
      emsChanged,
      freeChanged,
      customOverrideCount,
      affectedFireRigs,
      affectedEmsRigs,
      repaintedRigs,
      totalCost,
      hasAnyChange: fireChanged || emsChanged || freeChanged
    };
  }, [livery, emsLivery, draftFire, draftEms, draftCadGrid, syncAllOnApply, fleet]);

  if (!isOpen) return null;

  const previewLivery = { ...activeDraft, cadGrid: draftCadGrid };
  const canAfford = operatingFund >= pricing.totalCost;

  const handleApply = () => {
    if (!pricing.hasAnyChange) {
      onClose();
      return;
    }
    onApplyLiveries({
      nextFireLivery: { ...draftFire, cadGrid: draftCadGrid },
      nextEmsLivery: { ...draftEms, cadGrid: draftCadGrid },
      fireChanged: pricing.fireChanged,
      emsChanged: pricing.emsChanged,
      syncAllDeptRigs: syncAllOnApply,
      repaintedRigs: pricing.repaintedRigs,
      totalCost: pricing.totalCost
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Icons.Palette className="w-4 h-4 text-rose-400" />
              <span>Department Fleet Livery Studio</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Preview changes live for free • Repainting charges {fmtShortMoney(FLEET_REPAINT_COST_PER_RIG)} Operating per affected rig when applied
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer">
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Fire vs EMS Studio Tabs */}
        <div className="px-5 pt-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              onClick={() => setStudioTab('fire')}
              className={`px-3.5 py-2 text-xs font-extrabold rounded-t-xl border-b-2 cursor-pointer transition flex items-center gap-1.5 ${
                studioTab === 'fire'
                  ? 'border-red-500 text-white bg-slate-800/80'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Fire Apparatus</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-300">
                {pricing.affectedFireRigs}
              </span>
              {pricing.fireChanged && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
            <button
              onClick={() => setStudioTab('ems')}
              className={`px-3.5 py-2 text-xs font-extrabold rounded-t-xl border-b-2 cursor-pointer transition flex items-center gap-1.5 ${
                studioTab === 'ems'
                  ? 'border-sky-500 text-white bg-slate-800/80'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>EMS / Ambulances</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-300">
                {pricing.affectedEmsRigs}
              </span>
              {pricing.emsChanged && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
          </div>

          {studioTab === 'ems' && (
            <button
              onClick={() =>
                setDraftEms((prev) => ({
                  ...draftFire,
                  unitBadgePlacement: normalizeBadgePlacementForTab('ems', prev.unitBadgePlacement)
                }))
              }
              className="mb-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-sky-300 cursor-pointer transition"
            >
              Copy Fire → EMS
            </button>
          )}
        </div>

        {/* Studio Body */}
        <div className="p-5 space-y-5 overflow-y-auto text-xs">
          {/* Live Rig Previews */}
          {studioTab === 'fire' ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">
                  Live Department Livery Preview
                </span>
                <div className="inline-flex bg-slate-900 border border-slate-800 rounded-lg p-0.5 gap-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setFirePreviewSet('core')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                      firePreviewSet === 'core' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Core Fleet
                  </button>
                  <button
                    type="button"
                    onClick={() => setFirePreviewSet('specialty')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                      firePreviewSet === 'specialty' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Brush / Tanker / HazMat / SUV
                  </button>
                </div>
              </div>

              {firePreviewSet === 'core' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">Engine 1 • Rescue-Pumper</div>
                    <ApparatusSVG
                      category="rescue-pumper"
                      brand="Pierce"
                      model="Velocity Rescue-Pumper"
                      callsign="Engine 1"
                      livery={previewLivery}
                      cabStyle='10" Raised Roof'
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">Tower 1 • Mid-Mount Tower</div>
                    <ApparatusSVG
                      category="tower-ladder"
                      brand="Sutphen"
                      model="SPH 100' Mid-Mount Tower"
                      callsign="Tower 1"
                      livery={previewLivery}
                      cabStyle="Flat Roof Cab"
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">Rescue 1 • Heavy Rescue</div>
                    <ApparatusSVG
                      category="heavy-rescue"
                      brand="Pierce"
                      model="Velocity Heavy Rescue"
                      callsign="Rescue 1"
                      livery={previewLivery}
                      cabStyle='10" Raised Roof'
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">Brush 1 • F-550 Type 6 (Off-Road Turret)</div>
                    <ApparatusSVG
                      category="brush"
                      brand="Ford F-550 / Skeeter"
                      model="Type 6 Brush Truck"
                      callsign="Brush 1"
                      livery={previewLivery}
                      upfitOption="offroad-turret"
                      tankGal={300}
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">Tanker 1 • 3000-Gal Elliptical</div>
                    <ApparatusSVG
                      category="tanker"
                      brand="Freightliner / Fouts"
                      model="M2-112 3000-Gal Elliptical Tanker"
                      callsign="Tanker 1"
                      livery={previewLivery}
                      tankGal={3000}
                      pumpGpm={1000}
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">HazMat 1 • Velocity Command (Sat Mast)</div>
                    <ApparatusSVG
                      category="hazmat"
                      brand="Pierce"
                      model="Velocity Walk-In HazMat / Command"
                      callsign="HazMat 1"
                      livery={previewLivery}
                      cabStyle='10" Raised Roof'
                      upfitOption="command-mast"
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold mb-1">Battalion 1 • Tahoe PPV (Tactical)</div>
                    <ApparatusSVG
                      category="command-suv"
                      brand="Chevrolet"
                      model="Tahoe PPV Battalion SUV"
                      callsign="Battalion 1"
                      livery={previewLivery}
                      upfitOption="tactical-command"
                      year={currentYear}
                      condition={100}
                      className="w-full h-24"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] text-slate-400 font-bold mb-1">Medic 1 • Type I 4x4 Truck</div>
                <ApparatusSVG
                  category="ambulance"
                  brand="Horton / Ford F-550"
                  model="623 Type I Medic"
                  callsign="Medic 1"
                  livery={previewLivery}
                  cabStyle="Type I 4x4 Truck"
                  year={currentYear}
                  condition={100}
                  className="w-full h-24"
                />
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold mb-1">Medic 3 • Type II Sprinter Van</div>
                <ApparatusSVG
                  category="ambulance"
                  brand="Mercedes-Benz"
                  model="Sprinter 3500 Type II Van"
                  callsign="Medic 3"
                  livery={previewLivery}
                  cabStyle="Type II High-Roof Van"
                  year={currentYear}
                  condition={100}
                  className="w-full h-24"
                />
              </div>
            </div>
          )}

          {/* SECTION 1: PAINT & TWO-TONE */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              1. Paint & Two-Tone Scheme
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Primary Body Paint</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {LIVERY_PRESETS.bodyColors.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => updateActiveDraft({ primary: c.hex })}
                      title={c.name}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        activeDraft.primary?.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <label
                    title="Pick custom hex color"
                    className="ml-1 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={activeDraft.primary || '#dc2626'}
                      onChange={(e) => updateActiveDraft({ primary: e.target.value })}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer p-0"
                    />
                    <span>{activeDraft.primary}</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Two-Tone Split Style</label>
                <select
                  value={activeDraft.twoToneStyle || 'roof-cap'}
                  onChange={(e) => updateActiveDraft({ twoToneStyle: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.twoToneStyles.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {activeDraft.twoToneStyle !== 'solid' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Two-Tone Accent / Roof Color</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {LIVERY_PRESETS.roofColors.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => updateActiveDraft({ roof: c.hex })}
                      title={c.name}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        activeDraft.roof?.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-red-400 scale-110'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <label
                    title="Pick custom two-tone hex color"
                    className="ml-1 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={activeDraft.roof || '#ffffff'}
                      onChange={(e) => updateActiveDraft({ roof: e.target.value })}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer p-0"
                    />
                    <span>{activeDraft.roof}</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: STRIPES & REFLECTIVE GRAPHICS */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              2. Stripes & Reflective Graphics
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Stripe Pattern</label>
                <select
                  value={activeDraft.pattern || 'straight'}
                  onChange={(e) => updateActiveDraft({ pattern: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.patterns.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Rear Safety Chevrons</label>
                <select
                  value={activeDraft.chevronStyle || 'auto'}
                  onChange={(e) => updateActiveDraft({ chevronStyle: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.chevronStyles.map((ch) => (
                    <option key={ch.id} value={ch.id}>{ch.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Main Scotchlite Stripe Color</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {LIVERY_PRESETS.stripeColors.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => updateActiveDraft({ stripe: c.hex })}
                      title={c.name}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        activeDraft.stripe?.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-red-400 scale-110'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <label
                    title="Pick custom stripe color"
                    className="ml-1 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={activeDraft.stripe || '#ffffff'}
                      onChange={(e) => updateActiveDraft({ stripe: e.target.value })}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer p-0"
                    />
                    <span>{activeDraft.stripe}</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                  Secondary Pinstripe / Outline
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => updateActiveDraft({ stripeOutline: 'none' })}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                      !activeDraft.stripeOutline || activeDraft.stripeOutline === 'none'
                        ? 'bg-red-950/60 border-red-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    None
                  </button>
                  {LIVERY_PRESETS.stripeOutlineColors
                    .filter((c) => c.hex !== 'none')
                    .map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => updateActiveDraft({ stripeOutline: c.hex })}
                        title={c.name}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          activeDraft.stripeOutline?.toLowerCase() === c.hex.toLowerCase()
                            ? 'border-red-400 scale-110'
                            : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  <label
                    title="Pick custom outline color"
                    className="ml-1 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={
                        activeDraft.stripeOutline && activeDraft.stripeOutline !== 'none'
                          ? activeDraft.stripeOutline
                          : '#facc15'
                      }
                      onChange={(e) => updateActiveDraft({ stripeOutline: e.target.value })}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer p-0"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => updateActiveDraft({ cabHashMarks: !activeDraft.cabHashMarks })}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition ${
                  activeDraft.cabHashMarks
                    ? 'bg-amber-950/70 border-amber-500 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                Cab Front-Corner Hash Marks: {activeDraft.cabHashMarks ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* SECTION 3: LETTERING, NUMBERING & HARDWARE */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              3. Numbering, Lettering & Hardware
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Door Initials</label>
                <input
                  type="text"
                  maxLength={5}
                  value={activeDraft.initials || ''}
                  onChange={(e) => updateActiveDraft({ initials: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Lettering Style</label>
                <select
                  value={activeDraft.letteringStyle || 'sans'}
                  onChange={(e) => updateActiveDraft({ letteringStyle: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.letteringStyles.map((ls) => (
                    <option key={ls.id} value={ls.id}>{ls.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={() => updateActiveDraft({ showUnitNumber: !activeDraft.showUnitNumber })}
                  className={`w-full py-2 px-2.5 rounded-lg border text-xs font-bold cursor-pointer transition ${
                    activeDraft.showUnitNumber
                      ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Unit Number Badge: {activeDraft.showUnitNumber ? 'ON' : 'OFF'}
                </button>
              </div>

              {activeDraft.showUnitNumber && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Badge Placement <span className="text-emerald-400 font-normal">(Free)</span>
                    </label>
                    <select
                      value={
                        studioTab === 'fire'
                          ? ['front-door', 'rear-door', 'body'].includes(activeDraft.unitBadgePlacement)
                            ? activeDraft.unitBadgePlacement
                            : 'front-door'
                          : ['rear-box', 'front-box', 'cab-door'].includes(activeDraft.unitBadgePlacement)
                          ? activeDraft.unitBadgePlacement
                          : 'rear-box'
                      }
                      onChange={(e) => updateActiveDraft({ unitBadgePlacement: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    >
                      {(studioTab === 'fire'
                        ? LIVERY_PRESETS.fireBadgePlacements
                        : LIVERY_PRESETS.emsBadgePlacements
                      ).map((pos) => (
                        <option key={pos.id} value={pos.id}>{pos.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Badge Style <span className="text-emerald-400 font-normal">(Free)</span>
                    </label>
                    <select
                      value={activeDraft.unitBadgeStyle || 'boxed'}
                      onChange={(e) => updateActiveDraft({ unitBadgeStyle: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    >
                      {LIVERY_PRESETS.unitBadgeStyles.map((bs) => (
                        <option key={bs.id} value={bs.id}>{bs.name}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Compartment Doors</label>
                <select
                  value={activeDraft.doorStyle || 'auto'}
                  onChange={(e) => updateActiveDraft({ doorStyle: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.doorStyles.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Wheel Style</label>
                <select
                  value={activeDraft.wheelStyle || 'chrome'}
                  onChange={(e) => updateActiveDraft({ wheelStyle: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.wheelStyles.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Lightbar Style</label>
                <select
                  value={activeDraft.lightbarStyle || 'auto'}
                  onChange={(e) => updateActiveDraft({ lightbarStyle: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  {LIVERY_PRESETS.lightbarStyles.map((lb) => (
                    <option key={lb.id} value={lb.id}>{lb.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => setDraftCadGrid((v) => !v)}
                className={`py-1.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition ${
                  draftCadGrid
                    ? 'bg-sky-950/70 border-sky-500 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                CAD Spec Grid (Free): {draftCadGrid ? 'ON' : 'OFF'}
              </button>
              <span className="text-[11px] text-slate-400">
                Operating Fund: <strong className="font-mono text-sky-400">{fmtMoney(operatingFund)}</strong>
              </span>
            </div>
          </div>

          {/* Live Repaint Cost Summary Banner */}
          {pricing.totalCost > 0 && (
            <div
              className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                canAfford
                  ? 'bg-amber-950/35 border-amber-500/40 text-amber-100'
                  : 'bg-rose-950/60 border-rose-500/60 text-rose-100'
              }`}
            >
              <div>
                <span className="font-extrabold">Fleet Repaint Estimate: </span>
                <span>
                  {pricing.repaintedRigs} department rig{pricing.repaintedRigs === 1 ? '' : 's'} ×{' '}
                  {fmtShortMoney(FLEET_REPAINT_COST_PER_RIG)}
                  {pricing.fireChanged && pricing.emsChanged
                    ? ' (Fire + EMS)'
                    : pricing.fireChanged
                    ? ' (Fire Fleet)'
                    : ' (EMS Fleet)'}
                </span>
              </div>
              <span className="font-mono font-extrabold">
                {fmtMoney(pricing.totalCost)} Operating {!canAfford ? '• Insufficient Funds' : ''}
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 bg-slate-800 border-t border-slate-700 flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                updateActiveDraft({
                  ...DEFAULT_LIVERY,
                  unitBadgePlacement: studioTab === 'fire' ? 'front-door' : 'rear-box',
                  cadGrid: draftCadGrid
                })
              }
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Reset {studioTab === 'fire' ? 'Fire' : 'EMS'} Default
            </button>
            <button
              onClick={() => setSyncAllOnApply((v) => !v)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                syncAllOnApply
                  ? 'bg-indigo-700 border-indigo-400 text-white'
                  : 'bg-slate-900 hover:bg-indigo-700/70 border-slate-600 text-slate-200'
              }`}
            >
              {syncAllOnApply ? '✓ Will Sync All Dept Rigs' : 'Sync All Dept Rigs'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              disabled={pricing.totalCost > 0 && !canAfford}
              className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-slate-700 disabled:text-slate-400 text-xs font-extrabold text-white cursor-pointer transition"
            >
              {!pricing.hasAnyChange
                ? 'Done'
                : pricing.totalCost > 0
                ? `Apply & Repaint (${fmtShortMoney(pricing.totalCost)} Op)`
                : 'Save Settings (Free)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

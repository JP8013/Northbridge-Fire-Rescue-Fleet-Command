import React from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import { Icons } from './Icons.jsx';
import {
  APPARATUS_MODELS,
  BODY_OPTIONS,
  BRUSH_TANK_OPTIONS,
  BRUSH_UPFIT_OPTIONS,
  CAB_OPTIONS,
  HAZMAT_TECH_OPTIONS,
  PUMP_OPTIONS,
  SUV_UPFIT_OPTIONS,
  TANKER_PUMP_OPTIONS,
  TANKER_TANK_OPTIONS,
  TANK_OPTIONS
} from '../data/apparatus.js';
import {
  fmtMoney,
  fmtShortMoney,
  getConditionColor,
  isBrush,
  isCommandSuv,
  isEngine,
  isHazMat,
  isHeavyRescue,
  isTanker
} from '../utils/format.js';
import { getEffectiveOrderStationId } from '../utils/fleet.js';
import { getTier1PmReductionPct, isOemStandardizable, normalizeFireBrand } from '../utils/standardization.js';

const BUILDER_CATEGORIES = [
  { id: 'pumper', label: 'Engine / Pumper', sub: 'Custom & Commercial' },
  { id: 'rescue-pumper', label: 'Rescue-Pumper', sub: 'Heavy Compartment Body' },
  { id: 'heavy-rescue', label: 'Heavy Rescue', sub: 'Tech Rescue & Light Tower' },
  { id: 'aerial-stick', label: 'Aerial Ladder', sub: "100'–107' Straight Stick" },
  { id: 'tower-ladder', label: 'Tower Ladder', sub: "95'–100' Platform Boom" },
  { id: 'tanker', label: 'Tanker / Tender', sub: '2,000–3,000 Gal Shuttle' },
  { id: 'hazmat', label: 'HazMat / Command', sub: 'Walk-In Mobile Command' },
  { id: 'brush', label: 'Brush / Wildland', sub: 'Type 6 & Type 3 4x4' },
  { id: 'command-suv', label: 'Battalion SUV', sub: '0 Bays • Parks Anywhere' },
  { id: 'ambulance', label: 'Ambulance / Medic', sub: 'Type I 4x4 & Type II Van' }
];

export default function ProcurementTab({
  fleet = [],
  stations,
  buildQueue,
  marketListings,
  livery,
  emsLivery,
  currentYear,
  standardization,
  monthlyOrderedBrands,
  activeEffects = [],
  selectedModel,
  builderQuote,
  builderBundleReason,
  builderLoyaltyInfo,
  builderCategory,
  setBuilderCategory,
  builderModelId,
  setBuilderModelId,
  builderCab,
  setBuilderCab,
  builderPump,
  setBuilderPump,
  builderTank,
  setBuilderTank,
  builderBody,
  setBuilderBody,
  builderUpfit,
  setBuilderUpfit,
  builderQuantity,
  setBuilderQuantity,
  builderPayment,
  setBuilderPayment,
  preferredReplaceUnit = null,
  onClearPreferredReplace,
  onOpenCustomPurchase,
  onOpenMarketPurchase,
  onResetUsedMarket
}) {
  const isStandardizableModel = isOemStandardizable(selectedModel.category);
  const effectiveQty = isStandardizableModel ? builderQuantity : 1;
  const isCustomCabModel = String(selectedModel.chassis || '').toLowerCase().includes('custom');
  const supplyCrunchEffect = activeEffects.find((e) => e.type === 'supply-crunch') || null;
  const supplyRetainerEffect = activeEffects.find((e) => e.type === 'supply-retainer') || null;

  return (
    <div className="space-y-6">
      {/* OEM FIRE APPARATUS FLEET STANDARDIZATION (BRAND LOYALTY) CARD */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Shield className="w-4 h-4 text-amber-400" />
              <span>OEM Fire Apparatus Standardization (Brand Loyalty)</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Heavy fire OEMs (Engines, Aerials, Rescues, Tankers, HazMat — excludes Medics, Brush & SUVs) •{' '}
              <strong className="text-slate-200">Tier 1 (3 rigs):</strong> -5% OEM orders & -10–12% PM •{' '}
              <strong className="text-slate-200">Tier 2 (4+ rigs):</strong> -10% OEM orders, -20% PM, +3 ISO & -1m breakdown repairs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
            {standardization.hasAnyTier2 && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
                +3 ISO Bonus Active
              </span>
            )}
            {monthlyOrderedBrands.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300">
                5% Same-Month Bundle: {monthlyOrderedBrands.join(', ')}
              </span>
            )}
          </div>
        </div>

        {standardization.brandList.length === 0 ? (
          <div className="text-xs text-slate-500 bg-slate-950 border border-slate-800 rounded-xl p-3">
            No fire apparatus currently owned. Order fire rigs from the same OEM to unlock standardization perks.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {standardization.brandList.map((b) => (
              <div
                key={b.brand}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 text-xs ${
                  b.tier === 2
                    ? 'bg-emerald-950/30 border-emerald-500/50'
                    : b.tier === 1
                    ? 'bg-amber-950/25 border-amber-500/40'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-white">
                    {b.brand}{' '}
                    <span className="font-mono text-slate-400 font-bold">({b.count})</span>
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                      b.tier === 2
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : b.tier === 1
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {b.tierLabel}
                  </span>
                </div>

                {b.tier === 2 ? (
                  <div className="text-[11px] text-emerald-300 font-semibold">
                    -10% OEM • -20% PM • +3 ISO • -1m Shop Repairs
                  </div>
                ) : b.tier === 1 ? (
                  <div className="text-[11px] text-amber-200 font-semibold">
                    -5% OEM • -{b.pmReductionPct}% PM • <span className="text-slate-400 font-normal">1 more rig for Tier 2</span>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400">
                    {b.rigsToNextTier} more fire rig{b.rigsToNextTier === 1 ? '' : 's'} for Tier 1 (-5% OEM, -{getTier1PmReductionPct(b.brand)}% PM)
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* OEM SUPPLY CRUNCH / PRICE LOCK BANNER */}
      {supplyCrunchEffect && (
        <div className="bg-amber-950/50 border border-amber-500/60 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <Icons.Alert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>OEM Supply Chain Crunch Active:</strong> +8% surcharge & +4 months build lead time on all new custom factory orders (Used & Stock Demo Market unaffected).
            </span>
          </div>
          <span className="font-mono font-extrabold text-amber-300 shrink-0">{supplyCrunchEffect.monthsLeft}m left</span>
        </div>
      )}
      {!supplyCrunchEffect && supplyRetainerEffect && (
        <div className="bg-emerald-950/35 border border-emerald-500/40 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200">
          <span className="font-bold">✓ OEM Dealer Price-Lock Retainer Active — Protected from supply-chain surcharges & delays.</span>
          <span className="font-mono font-bold text-emerald-300 shrink-0">{supplyRetainerEffect.monthsLeft}m left</span>
        </div>
      )}

      {/* Custom Factory Builder (3-Step Flow: Type -> Brand/Model -> Specs) */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white">Custom OEM Apparatus Spec Builder</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Pick an apparatus type, choose a manufacturer & model, then configure your build specs. Order 2+ fire rigs or bundle with the same brand this month for an extra 5% off.
            </p>
          </div>
          {builderCategory && (
            <button
              onClick={() => {
                setBuilderCategory(null);
                setBuilderModelId(null);
                setBuilderQuantity(1);
                if (onClearPreferredReplace) onClearPreferredReplace();
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-300 cursor-pointer transition"
            >
              Start Over
            </button>
          )}
        </div>

        {preferredReplaceUnit && (
          <div className="bg-cyan-950/45 border border-cyan-500/50 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs text-cyan-100">
            <span>
              <strong>Replacement Target Selected:</strong> {preferredReplaceUnit.callsign} ({preferredReplaceUnit.year}{' '}
              {preferredReplaceUnit.brand} {preferredReplaceUnit.model}) — will be pre-selected when you open Assign & Order.
            </span>
            <button
              onClick={onClearPreferredReplace}
              className="p-1 rounded hover:bg-cyan-900/60 text-cyan-300 cursor-pointer shrink-0"
              aria-label="Clear replacement target"
            >
              <Icons.X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* STEP 1: SELECT APPARATUS TYPE */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-200">
            <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-black">
              1
            </span>
            <span>Select Apparatus Type</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {BUILDER_CATEGORIES.map((cat) => {
              const modelsInCat = APPARATUS_MODELS.filter((m) => m.category === cat.id);
              const minPrice = Math.min(...modelsInCat.map((m) => m.baseCost));
              const isSelected = builderCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setBuilderCategory(cat.id);
                    setBuilderModelId(null);
                    setBuilderQuantity(1);
                    setBuilderUpfit('standard');
                  }}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    isSelected
                      ? 'bg-red-950/50 border-red-500 text-white shadow-md shadow-red-950/40'
                      : 'bg-slate-950 hover:bg-slate-800/70 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{cat.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{cat.sub}</div>
                  <div className="mt-2 flex items-center justify-between text-[10px] font-bold">
                    <span className="text-emerald-400">From {fmtShortMoney(minPrice)}</span>
                    <span className="text-slate-500">{modelsInCat.length} OEMs</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 2: SELECT BRAND & MODEL */}
        {builderCategory && (
          <div className="space-y-2 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-200">
              <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-black">
                2
              </span>
              <span>Choose Manufacturer & Model</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {APPARATUS_MODELS.filter((m) => m.category === builderCategory).map((m) => {
                const isSelected = builderModelId === m.id;
                const stdModel = isOemStandardizable(m.category);
                const normBrand = stdModel ? normalizeFireBrand(m.brand) : null;
                const brandInfo = stdModel ? standardization.getBrandInfo(normBrand) : null;
                const hasSameMonthBundle = stdModel && monthlyOrderedBrands.includes(normBrand);

                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      setBuilderModelId(m.id);
                      setBuilderUpfit('standard');
                      if (!isOemStandardizable(m.category)) setBuilderQuantity(1);
                      if (m.defaultPump) setBuilderPump(m.defaultPump);
                      if (m.defaultTank) setBuilderTank(m.defaultTank);
                    }}
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-red-950/45 border-red-500 text-white shadow-md shadow-red-950/40'
                        : 'bg-slate-950 hover:bg-slate-800/70 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {m.brand}
                          </span>
                          {brandInfo && brandInfo.tier > 0 && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                                brandInfo.tier === 2
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              }`}
                            >
                              {brandInfo.tierLabel}: -{brandInfo.orderDiscountPct}%
                            </span>
                          )}
                          {hasSameMonthBundle && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-extrabold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                              Bundle -5%
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          {m.buildMonths}m build
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-white mt-1.5">{m.model}</div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{m.desc}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                      <span className="text-[10px] text-slate-400">{m.chassis}</span>
                      <span className="font-mono font-extrabold text-emerald-400">{fmtShortMoney(m.baseCost)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: CONFIGURE SPECS, QUANTITY, STATION ASSIGNMENTS & ORDER */}
        {builderCategory && builderModelId && (
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-200">
                <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-black">
                  3
                </span>
                <span>
                  Configure Specs & Order — {selectedModel.brand} {selectedModel.model}
                </span>
              </div>
              {isStandardizableModel && builderLoyaltyInfo && builderLoyaltyInfo.tier > 0 && (
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">
                  {builderLoyaltyInfo.brand} {builderLoyaltyInfo.tierLabel} Active (-{builderLoyaltyInfo.orderDiscountPct}% OEM)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Configurator */}
              <div className="lg:col-span-7 space-y-3.5">
                {/* Quantity Selector (Heavy Fire OEM Apparatus Only) */}
                {isStandardizableModel && (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-white">Order Quantity</div>
                      <div className="text-[11px] text-slate-400">
                        Order 2+ trucks at once for an automatic 5% Multi-Unit Discount
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4].map((q) => (
                        <button
                          key={q}
                          onClick={() => setBuilderQuantity(q)}
                          className={`w-9 h-8 rounded-lg border text-xs font-extrabold cursor-pointer transition ${
                            builderQuantity === q
                              ? 'bg-red-600 border-red-400 text-white shadow'
                              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Category-Tailored Visual Spec Options */}
                {isBrush(selectedModel.category) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Wildland Booster Tank</label>
                      <select
                        value={builderTank}
                        onChange={(e) => setBuilderTank(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {BRUSH_TANK_OPTIONS.map((t) => (
                          <option key={t.gal} value={t.gal}>
                            {t.label} {t.cost > 0 ? `(+${fmtShortMoney(t.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Wildland Upfit Package</label>
                      <select
                        value={builderUpfit}
                        onChange={(e) => setBuilderUpfit(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {BRUSH_UPFIT_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label} {o.cost > 0 ? `(+${fmtShortMoney(o.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {isTanker(selectedModel.category) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Water Tank & Dump System</label>
                      <select
                        value={builderTank}
                        onChange={(e) => setBuilderTank(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {TANKER_TANK_OPTIONS.map((t) => (
                          <option key={t.gal} value={t.gal}>
                            {t.label} {t.cost > 0 ? `(+${fmtShortMoney(t.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Pump Module</label>
                      <select
                        value={builderPump}
                        onChange={(e) => setBuilderPump(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {TANKER_PUMP_OPTIONS.map((p) => (
                          <option key={p.gpm} value={p.gpm}>
                            {p.label} {p.cost > 0 ? `(+${fmtShortMoney(p.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Body Construction</label>
                      <select
                        value={builderBody}
                        onChange={(e) => setBuilderBody(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {BODY_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label} {b.cost > 0 ? `(+${fmtShortMoney(b.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    {isCustomCabModel && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Cab Roof Height</label>
                        <select
                          value={builderCab}
                          onChange={(e) => setBuilderCab(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {CAB_OPTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label} {c.cost > 0 ? `(+${fmtShortMoney(c.cost)})` : '(Std)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {isHazMat(selectedModel.category) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        HazMat & Mobile Command Tech Suite
                      </label>
                      <select
                        value={builderUpfit}
                        onChange={(e) => setBuilderUpfit(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {HAZMAT_TECH_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label} {o.cost > 0 ? `(+${fmtShortMoney(o.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Body Construction</label>
                      <select
                        value={builderBody}
                        onChange={(e) => setBuilderBody(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {BODY_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label} {b.cost > 0 ? `(+${fmtShortMoney(b.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    {isCustomCabModel && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Cab Roof Height</label>
                        <select
                          value={builderCab}
                          onChange={(e) => setBuilderCab(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {CAB_OPTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label} {c.cost > 0 ? `(+${fmtShortMoney(c.cost)})` : '(Std)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {isCommandSuv(selectedModel.category) && (
                  <div className="space-y-2.5">
                    <div className="bg-emerald-950/35 border border-emerald-500/45 rounded-xl px-3 py-2 text-[11px] text-emerald-200 font-semibold">
                      ✓ Command Driveway Parking — Battalion SUVs park at any station even when all apparatus bays are full (0 bays used).
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Battalion Command Upfit Package</label>
                      <select
                        value={builderUpfit}
                        onChange={(e) => setBuilderUpfit(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {SUV_UPFIT_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label} {o.cost > 0 ? `(+${fmtShortMoney(o.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedModel.category !== 'ambulance' &&
                  !isBrush(selectedModel.category) &&
                  !isTanker(selectedModel.category) &&
                  !isHazMat(selectedModel.category) &&
                  !isCommandSuv(selectedModel.category) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Cab Roof Height</label>
                      <select
                        value={builderCab}
                        onChange={(e) => setBuilderCab(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {CAB_OPTIONS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label} {c.cost > 0 ? `(+${fmtShortMoney(c.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Body Construction</label>
                      <select
                        value={builderBody}
                        onChange={(e) => setBuilderBody(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {BODY_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label} {b.cost > 0 ? `(+${fmtShortMoney(b.cost)})` : '(Std)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!isHeavyRescue(selectedModel.category) && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Fire Pump Rating</label>
                        <select
                          value={builderPump}
                          onChange={(e) => setBuilderPump(Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {PUMP_OPTIONS.map((p) => (
                            <option key={p.gpm} value={p.gpm}>
                              {p.label} {p.cost > 0 ? `(+${fmtShortMoney(p.cost)})` : '(Std)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    {isEngine(selectedModel.category) && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Water Tank</label>
                        <select
                          value={builderTank}
                          onChange={(e) => setBuilderTank(Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {TANK_OPTIONS.map((t) => (
                            <option key={t.gal} value={t.gal}>
                              {t.label} {t.cost > 0 ? `(+${fmtShortMoney(t.cost)})` : '(Std)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* Financing Selector */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    onClick={() => setBuilderPayment('lease')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                      builderPayment === 'lease'
                        ? 'bg-red-950/40 border-red-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-extrabold">7-Yr Municipal Lease</div>
                    <div className="text-[11px] mt-0.5">
                      {fmtShortMoney(builderQuote.downPayment)} down + {fmtShortMoney(builderQuote.annualLeasePayment)}/yr
                    </div>
                  </button>
                  <button
                    onClick={() => setBuilderPayment('outright')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                      builderPayment === 'outright'
                        ? 'bg-red-950/40 border-red-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-extrabold">Outright Capital Cash</div>
                    <div className="text-[11px] mt-0.5">{fmtMoney(builderQuote.totalCost)} total</div>
                  </button>
                </div>
              </div>

              {/* Right Column: Live Preview & Itemized Checkout Summary */}
              <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase font-bold text-slate-400">Live Department Spec Preview</span>
                    {effectiveQty > 1 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600/25 border border-red-500/40 text-red-200 font-extrabold">
                        Qty {effectiveQty}
                      </span>
                    )}
                  </div>
                  <div className="bg-slate-900 rounded-xl p-3 border border-slate-800">
                    <ApparatusSVG
                      category={selectedModel.category}
                      brand={selectedModel.brand}
                      model={selectedModel.model}
                      livery={selectedModel.category === 'ambulance' ? emsLivery || livery : livery}
                      callsign={preferredReplaceUnit?.callsign || ''}
                      cabStyle={builderQuote.cabLabel}
                      upfitOption={builderUpfit}
                      tankGal={builderTank}
                      pumpGpm={builderPump}
                      bodyMaterial={builderQuote.bodyLabel}
                      year={currentYear}
                      condition={100}
                      className="w-full h-28"
                    />
                  </div>

                  {/* Itemized Checkout Breakdown */}
                  <div className="mt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Build Lead Time</span>
                      <span className="font-bold text-amber-300">{builderQuote.totalBuildMonths} Months</span>
                    </div>

                    {effectiveQty > 1 && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Per-Unit Price (After Discounts)</span>
                        <span className="font-mono font-bold text-slate-200">
                          {fmtMoney(builderQuote.perUnitFinalCost)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between pt-1.5 border-t border-slate-800">
                      <span className="text-slate-400">
                        Base + Options Subtotal{effectiveQty > 1 ? ` (${effectiveQty} × ${fmtShortMoney(builderQuote.perUnitSubtotal)})` : ''}
                      </span>
                      <span className="font-mono font-semibold text-slate-200">
                        {fmtMoney(builderQuote.subtotalAllUnits)}
                      </span>
                    </div>

                    {builderQuote.supplyCrunchActive && builderQuote.supplyCrunchSurchargeTotal > 0 && (
                      <div className="flex justify-between text-amber-300">
                        <span>Includes Supply Crunch (+8% / +4m)</span>
                        <span className="font-mono font-bold">+{fmtMoney(builderQuote.supplyCrunchSurchargeTotal)}</span>
                      </div>
                    )}

                    {builderQuote.loyaltyDiscountPct > 0 && (
                      <div className="flex justify-between text-emerald-400">
                        <span>
                          OEM Loyalty Discount ({builderLoyaltyInfo?.tierLabel} -{builderQuote.loyaltyDiscountPct}%)
                        </span>
                        <span className="font-mono font-bold">-{fmtMoney(builderQuote.loyaltyDiscountAmount)}</span>
                      </div>
                    )}

                    {builderQuote.bundleDiscountPct > 0 && (
                      <div className="flex justify-between items-start gap-2 text-sky-400">
                        <div>
                          <div>Multi-Unit / Brand Bundle (-5%)</div>
                          {builderBundleReason && (
                            <div className="text-[10px] text-sky-300/80">{builderBundleReason}</div>
                          )}
                        </div>
                        <span className="font-mono font-bold shrink-0">-{fmtMoney(builderQuote.bundleDiscountAmount)}</span>
                      </div>
                    )}

                    <div className="flex justify-between pt-1.5 border-t border-slate-800">
                      <span className="text-slate-200 font-bold">
                        Final Order Total
                        {builderQuote.totalDiscountPct > 0 && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-extrabold">
                            -{builderQuote.totalDiscountPct}% Saved
                          </span>
                        )}
                      </span>
                      <span className="font-mono font-extrabold text-white">{fmtMoney(builderQuote.totalCost)}</span>
                    </div>

                    {builderPayment === 'lease' ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Due Today (15% Down • Capital)</span>
                          <span className="font-mono font-extrabold text-emerald-400">
                            {fmtMoney(builderQuote.downPayment)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Combined Annual Lease (7 yrs)</span>
                          <span className="font-mono font-bold text-amber-300">
                            {fmtMoney(builderQuote.annualLeasePayment)}/yr
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Due Today (Capital)</span>
                        <span className="font-mono font-extrabold text-emerald-400">
                          {fmtMoney(builderQuote.totalCost)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={onOpenCustomPurchase}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold shadow-lg cursor-pointer transition"
                >
                  {effectiveQty > 1
                    ? `Assign Replacement / Stations & Order ${effectiveQty} Units →`
                    : 'Assign Replacement / Station & Order →'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Active Factory Build Queue */}
      {buildQueue.length > 0 && (
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <h3 className="text-sm font-extrabold text-white mb-3 flex items-center gap-2">
            <Icons.Clock className="w-4 h-4 text-amber-400" />
            <span>Active Factory Build Queue ({buildQueue.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {buildQueue.map((ord) => {
              const pct = Math.round(((ord.totalMonths - ord.monthsRemaining) / ord.totalMonths) * 100);
              const effStId = getEffectiveOrderStationId(ord, fleet);
              const destSt = stations.find((s) => s.id === effStId);
              return (
                <div key={ord.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-start text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-white">{ord.callsign}</span>
                        {ord.replacesCallsign && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-bold">
                            Replacing {ord.replacesCallsign} → {ord.replaceDisposition === 'auction' ? 'Auto-Auction' : 'Reserve'}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-400">
                        {ord.brand} {ord.model} • {destSt ? destSt.name.split('—')[0].trim() : 'Station'}
                      </div>
                    </div>
                    <span className="font-mono text-amber-300 font-bold">{ord.monthsRemaining}m left</span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: `${Math.max(6, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Used & Stock Demo Market */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-extrabold text-white">Used Municipal & Stock Demo Market ({marketListings.length} Listings)</h2>
            <p className="text-xs text-slate-400">
              Fast delivery rigs in their previous department's paint—auto-refreshes every quarter or reset anytime.
            </p>
          </div>
          <button
            onClick={onResetUsedMarket}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer transition"
          >
            <Icons.Refresh className="w-3.5 h-3.5 text-sky-400" />
            <span>Reset Market</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {marketListings.map((item) => (
            <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-3">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                      item.isDealerSpecial
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : item.listingType === 'Stock Demo'
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {item.listingType} • {item.deliveryMonths === 0 ? 'Immediate' : `${item.deliveryMonths}m Delivery`}
                  </span>
                  <div className="text-sm font-extrabold text-white mt-1">
                    {item.year} {item.brand} {item.model}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Seller: {item.sellerName} • {Math.round(item.mileage / 1000)}k mi •{' '}
                    <span className={getConditionColor(item.condition)}>{item.condition}% Cond</span>
                  </div>
                </div>
                <div className="text-right font-mono font-extrabold text-emerald-400 text-sm">
                  {fmtMoney(item.price)}
                </div>
              </div>

              <div className="bg-slate-900 rounded-lg p-2 border border-slate-800">
                <ApparatusSVG
                  category={item.category}
                  brand={item.brand}
                  model={item.model}
                  livery={{ ...(item.category === 'ambulance' ? emsLivery || livery : livery), ...item.sellerLivery, cadGrid: livery.cadGrid }}
                  cabStyle={item.cabStyle}
                  upfitOption={item.upfitOption || 'standard'}
                  tankGal={item.tankGal}
                  pumpGpm={item.pumpGpm}
                  bodyMaterial={item.bodyMaterial}
                  year={item.year}
                  condition={item.condition}
                  className="w-full h-24"
                />
              </div>

              <button
                onClick={() => onOpenMarketPurchase(item)}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 border border-emerald-500/50 text-xs font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer transition shadow"
              >
                <Icons.ShoppingCart className="w-3.5 h-3.5" />
                <span>Purchase / Replace Apparatus...</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

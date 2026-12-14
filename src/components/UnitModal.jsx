import React, { useState, useEffect } from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import { Icons } from './Icons.jsx';
import { CAB_OPTIONS } from '../data/apparatus.js';
import { LIVERY_PRESETS } from '../data/liveries.js';
import {
  fmtMoney,
  fmtShortMoney,
  getConditionColor,
  isHeavyRescue
} from '../utils/format.js';
import { getOverhaulCost, getRefurbCost, getSalvageValue } from '../utils/fleet.js';
import {
  COLD_STORAGE_PREP_FEE,
  YARD_STATION_ID,
  computeInHouseBayQuote,
  getBrokenAuctionValue,
  getDealerOutsourceCost,
  getOpenYardBayIndex,
  getPartsDonorScrapValue,
  isUnitBlockedByAerialLift
} from '../utils/yard.js';
import { estimateUnitRunsFallback } from '../utils/incidents.js';

export default function UnitModal({
  unit,
  fleet = [],
  livery,
  emsLivery,
  currentYear,
  stations,
  donorPartsKits = {},
  standardization = null,
  isDecisionTarget = false,
  incomingReplacement = null,
  showUnitLiveryEditor,
  setShowUnitLiveryEditor,
  onClose,
  onChangeCallsign,
  onChangeCabStyle,
  onMoveStation,
  onToggleRole,
  onUpdateUnitLivery,
  onResetUnitLivery,
  onRepaintToDept,
  onShopOverhaul,
  onRefurbish,
  onAuctionUnit,
  onAssignToYardBay,
  onOutsourceToDealer,
  onEnterColdStorage,
  onRecommissionUnit,
  onDesignatePartsDonor
}) {
  const [confirmDonor, setConfirmDonor] = useState(false);

  useEffect(() => {
    setConfirmDonor(false);
  }, [unit?.id]);

  if (!unit) return null;

  const baseLivery = unit.category === 'ambulance' ? emsLivery || livery : livery;
  const unitLivery = unit.customLivery
    ? { ...baseLivery, ...unit.customLivery, cadGrid: livery.cadGrid }
    : { ...baseLivery, cadGrid: livery.cadGrid };
  const unitAge = Math.max(0, currentYear - unit.year);
  const overhaulCost = getOverhaulCost(unit);
  const refurbCost = getRefurbCost(unit);
  const salvageVal =
    unit.status === 'Pending Repair'
      ? getBrokenAuctionValue(unit, currentYear)
      : getSalvageValue(unit, currentYear);
  const donorScrapVal = getPartsDonorScrapValue(unit, currentYear);
  const lifetimeRuns = estimateUnitRunsFallback(unit, currentYear);
  const lastMonthRuns = typeof unit.lastMonthRuns === 'number' ? unit.lastMonthRuns : 0;

  const isInYard = unit.stationId === YARD_STATION_ID;
  const aerialBlocked = isUnitBlockedByAerialLift(unit, stations);
  const openYardBay = getOpenYardBayIndex(fleet, stations);

  const overhaulInHouseQuote = computeInHouseBayQuote({
    unit,
    baseCost: overhaulCost,
    baseMonths: 2,
    donorPartsKits,
    standardization
  });
  const overhaulDealerCost = getDealerOutsourceCost(overhaulCost, false);
  const refurbInHouseQuote = computeInHouseBayQuote({
    unit,
    baseCost: refurbCost,
    baseMonths: 5,
    donorPartsKits,
    standardization
  });
  const refurbDealerCost = getDealerOutsourceCost(refurbCost, false);

  const pendingInHouseQuote =
    unit.status === 'Pending Repair'
      ? computeInHouseBayQuote({
          unit,
          baseCost: unit.shopBaseCost || 0,
          baseMonths: unit.repairMonths || 1,
          donorPartsKits,
          standardization,
          alreadyPaid: Boolean(unit.shopPaid),
          alreadyAppliedDonorKit: Boolean(unit.donorKitApplied)
        })
      : null;
  const pendingDealerCost =
    unit.status === 'Pending Repair'
      ? getDealerOutsourceCost(unit.shopBaseCost || 0, Boolean(unit.shopPaid))
      : 0;

  const moveLocked =
    unit.status === 'On Loan' ||
    unit.status === 'In Shop' ||
    unit.status === 'Cold Storage' ||
    unit.status === 'Recommissioning' ||
    unit.status === 'Parts Donor';
  const roleLocked =
    unit.status === 'On Loan' ||
    unit.status === 'Cold Storage' ||
    unit.status === 'Recommissioning' ||
    unit.status === 'Parts Donor';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">{unit.callsign}</h3>
            <p className="text-[11px] text-slate-400">
              {unit.year} {unit.brand} {unit.model}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Apparatus Inspection Modal"
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {/* Live Rig Preview */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <ApparatusSVG
              category={unit.category}
              brand={unit.brand}
              model={unit.model}
              livery={unitLivery}
              callsign={unit.callsign}
              cabStyle={unit.cabStyle}
              upfitOption={unit.upfitOption || 'standard'}
              tankGal={unit.tankGal}
              pumpGpm={unit.pumpGpm}
              bodyMaterial={unit.bodyMaterial}
              year={unit.year}
              condition={unit.condition}
              className="w-full h-28"
            />
          </div>

          {/* Shop / Queue / Yard Mode / Loan / Pending Decision Banners */}
          {unit.status === 'In Shop' && (
            <div className="bg-amber-950/60 border border-amber-500/50 rounded-xl p-2.5 text-amber-100 flex items-center gap-2">
              <Icons.Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>
                  {unit.shopLocation === 'yard-bay'
                    ? `In The Yard — Maintenance Bay ${unit.shopBayIndex || 1}`
                    : unit.shopLocation === 'offsite-upfitter'
                    ? 'At Regional Body Shop'
                    : `Outsourced to ${unit.brand} OEM Dealer`}{' '}
                  ({unit.repairMonths}m remaining):
                </strong>{' '}
                {unit.breakdownTitle || 'Scheduled Maintenance'}
              </span>
            </div>
          )}

          {unit.status === 'Pending Repair' && (
            <div className="bg-rose-950/60 border border-rose-500/55 rounded-xl p-3 text-rose-100 space-y-2">
              <div className="flex items-start gap-2">
                <Icons.Alert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">
                    Pending Repair Queue ({unit.repairMonths}m needed) — {unit.breakdownTitle || 'Repair Required'}
                  </div>
                  <div className="text-[11px] text-rose-200/85 mt-0.5">
                    {aerialBlocked
                      ? 'Ladders & Towers require the Heavy Aerial Lift & Pit at The Yard — Outsource to OEM Dealer or complete the Heavy Aerial Lift directive.'
                      : openYardBay
                      ? `Maintenance Bay ${openYardBay} is open at The Yard.`
                      : 'All Maintenance Bays at The Yard are currently full. Use Swap to Lift in The Yard panel or Outsource to Dealer.'}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {!aerialBlocked && openYardBay && (
                  <button
                    onClick={() => onAssignToYardBay && onAssignToYardBay(unit.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer transition"
                  >
                    Assign to Yard Bay {openYardBay} (
                    {unit.shopPaid
                      ? `Resume • ${pendingInHouseQuote.finalMonths}m`
                      : pendingInHouseQuote.finalCost === 0
                      ? `Free • ${pendingInHouseQuote.finalMonths}m`
                      : `${fmtShortMoney(pendingInHouseQuote.finalCost)} • ${pendingInHouseQuote.finalMonths}m`}
                    )
                  </button>
                )}
                <button
                  onClick={() => onOutsourceToDealer && onOutsourceToDealer(unit.id)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold cursor-pointer transition"
                >
                  Outsource to Dealer (
                  {pendingDealerCost === 0
                    ? `Free • ${unit.repairMonths}m`
                    : `${fmtShortMoney(pendingDealerCost)} • ${unit.repairMonths}m`}
                  )
                </button>
              </div>
            </div>
          )}

          {unit.status === 'Cold Storage' && (
            <div className="bg-cyan-950/55 border border-cyan-500/50 rounded-xl p-2.5 text-cyan-100 flex items-center gap-2">
              <Icons.Clock className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                <strong>Cold Storage (Mothballed at The Yard):</strong> $0/mo PM, zero wear & breakdowns. Cannot respond to Major Incidents until recommissioned (1m prep).
              </span>
            </div>
          )}

          {unit.status === 'Recommissioning' && (
            <div className="bg-amber-950/55 border border-amber-500/50 rounded-xl p-2.5 text-amber-100 flex items-center gap-2">
              <Icons.Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Recommissioning from Cold Storage ({unit.recommissionMonths || 1}m remaining):</strong> Fluid flush, battery/pump check & hose reload underway in its Yard stall.
              </span>
            </div>
          )}

          {unit.status === 'Parts Donor' && (
            <div className="bg-rose-950/70 border border-rose-500/60 rounded-xl p-2.5 text-rose-100 flex items-center gap-2">
              <Icons.Alert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>Parts Donor — Irreversible ({unit.donorMonths || 1}m remaining):</strong> Mechanics are stripping components. Upon completion, hull scraps for +{fmtMoney(donorScrapVal)} Capital & stocks +1 {unit.brand} Donor Parts Kit.
              </span>
            </div>
          )}

          {unit.status === 'On Loan' && (
            <div className="bg-indigo-950/60 border border-indigo-500/50 rounded-xl p-2.5 text-indigo-200 flex items-center gap-2">
              <Icons.Clock className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>
                <strong>On Mutual Aid Loan ({unit.loanMonths}m remaining):</strong>{' '}
                Loaned to {unit.loanedTo || 'neighboring town'}. Home bay reserved until return.
              </span>
            </div>
          )}

          {incomingReplacement && (
            <div className="bg-cyan-950/55 border border-cyan-500/50 rounded-xl p-2.5 text-cyan-100 flex items-center gap-2">
              <Icons.Refresh className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                <strong>Replacement On Order ({incomingReplacement.monthsRemaining}m remaining):</strong>{' '}
                {incomingReplacement.brand} {incomingReplacement.model} ({incomingReplacement.callsign}) will take this slot and{' '}
                {incomingReplacement.replaceDisposition === 'auction'
                  ? 'auto-auction this rig on delivery'
                  : 'move this rig to The Yard (Ready-Line)'}.
              </span>
            </div>
          )}

          {isDecisionTarget && (
            <div className="bg-amber-950/50 border border-amber-500/50 rounded-xl p-2.5 text-amber-200 flex items-center gap-2">
              <Icons.Clipboard className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Pending Chief's Desk Decision:</strong> Resolve the open decision involving this rig before retiring or refurbishing it.
              </span>
            </div>
          )}

          {/* Callsign, Station & Role Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] uppercase text-slate-400 font-bold mb-1">Callsign</label>
              <input
                type="text"
                value={unit.callsign}
                onChange={(e) => onChangeCallsign(unit.id, e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-slate-400 font-bold mb-1">Station Assignment</label>
              <select
                value={unit.stationId}
                disabled={moveLocked}
                onChange={(e) => onMoveStation(unit.id, e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 disabled:opacity-50 rounded-lg px-2.5 py-2 text-white"
              >
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <button
                onClick={() => onToggleRole(unit.id)}
                disabled={roleLocked}
                className={`w-full py-2 px-3 rounded-lg border font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition ${
                  unit.role === 'Frontline'
                    ? 'bg-red-950/50 border-red-500/60 text-red-200 hover:bg-red-900/60'
                    : 'bg-amber-950/50 border-amber-500/60 text-amber-200 hover:bg-amber-900/60'
                }`}
              >
                Role: {unit.role} (Switch)
              </button>
            </div>
          </div>

          {/* Specs & Condition Strip */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
              <span className="text-[10px] text-slate-400 block">Age / Mileage</span>
              <span className="font-bold text-white">
                {unitAge} yrs • {Math.round(unit.mileage / 1000)}k mi
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
              <span className="text-[10px] text-slate-400 block">Condition</span>
              <span className={`font-extrabold ${getConditionColor(unit.condition)}`}>
                {Math.round(unit.condition)}%
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
              <span className="text-[10px] text-slate-400 block">Configuration</span>
              <span className="font-bold text-slate-200">
                {unit.aerialHeight
                  ? `${unit.aerialHeight}' Aerial`
                  : isHeavyRescue(unit.category)
                  ? 'Heavy Rescue Box'
                  : unit.pumpGpm
                  ? `${unit.pumpGpm} GPM`
                  : unit.cabStyle}
              </span>
            </div>
          </div>

          {/* Call Response Tracker */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1.5">
              <Icons.Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Call Response Tracker</span>
            </span>
            <div className="flex items-center gap-3 font-mono text-xs">
              <span className="text-slate-300">
                Lifetime Runs: <strong className="text-white">{lifetimeRuns.toLocaleString()}</strong>
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-300">
                Last Month: <strong className="text-sky-400">{lastMonthRuns.toLocaleString()}</strong>
              </span>
            </div>
          </div>

          {/* Single-Truck Livery & Diagram Editor */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
            <button
              onClick={() => setShowUnitLiveryEditor((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold text-slate-200 hover:bg-slate-900 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Icons.Palette className="w-4 h-4 text-rose-400" />
                <span>Edit This Truck's Livery & Diagram Only</span>
              </span>
              <span className="text-[11px] text-slate-400">{showUnitLiveryEditor ? 'Hide ▲' : 'Open ▼'}</span>
            </button>

            {showUnitLiveryEditor && (
              <div className="p-3.5 border-t border-slate-800 space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Primary Body Paint</label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {LIVERY_PRESETS.bodyColors.map((c) => (
                            <button
                              key={c.hex}
                              onClick={() => onUpdateUnitLivery(unit.id, { primary: c.hex })}
                              title={c.name}
                              className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                                unitLivery.primary?.toLowerCase() === c.hex.toLowerCase() ? 'border-white scale-110' : 'border-slate-700'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                          <input
                            type="color"
                            title="Custom primary color"
                            value={unitLivery.primary || '#dc2626'}
                            onChange={(e) => onUpdateUnitLivery(unit.id, { primary: e.target.value })}
                            className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer p-0"
                          />
                        </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Two-Tone Roof</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {LIVERY_PRESETS.roofColors.map((c) => (
                        <button
                          key={c.hex}
                          onClick={() => onUpdateUnitLivery(unit.id, { roof: c.hex })}
                          title={c.name}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            unitLivery.roof?.toLowerCase() === c.hex.toLowerCase() ? 'border-red-400 scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                      <input
                        type="color"
                        title="Custom two-tone color"
                        value={unitLivery.roof || '#ffffff'}
                        onChange={(e) => onUpdateUnitLivery(unit.id, { roof: e.target.value })}
                        className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer p-0"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Stripe Color</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {LIVERY_PRESETS.stripeColors.map((c) => (
                        <button
                          key={c.hex}
                          onClick={() => onUpdateUnitLivery(unit.id, { stripe: c.hex })}
                          title={c.name}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            unitLivery.stripe?.toLowerCase() === c.hex.toLowerCase() ? 'border-red-400 scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                      <input
                        type="color"
                        title="Custom stripe color"
                        value={unitLivery.stripe || '#ffffff'}
                        onChange={(e) => onUpdateUnitLivery(unit.id, { stripe: e.target.value })}
                        className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer p-0"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Door Initials</label>
                    <input
                      type="text"
                      maxLength={5}
                      value={unitLivery.initials || ''}
                      onChange={(e) =>
                        onUpdateUnitLivery(unit.id, { initials: e.target.value.toUpperCase() })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Stripe Pattern</label>
                    <select
                      value={unitLivery.pattern || 'straight'}
                      onChange={(e) => onUpdateUnitLivery(unit.id, { pattern: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                    >
                      {LIVERY_PRESETS.patterns.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Compartment Doors</label>
                    <select
                      value={unitLivery.doorStyle || 'auto'}
                      onChange={(e) => onUpdateUnitLivery(unit.id, { doorStyle: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                    >
                      {LIVERY_PRESETS.doorStyles.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Wheel Style</label>
                    <select
                      value={unitLivery.wheelStyle || 'chrome'}
                      onChange={(e) => onUpdateUnitLivery(unit.id, { wheelStyle: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                    >
                      {LIVERY_PRESETS.wheelStyles.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Lightbar Style</label>
                    <select
                      value={unitLivery.lightbarStyle || 'auto'}
                      onChange={(e) => onUpdateUnitLivery(unit.id, { lightbarStyle: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                    >
                      {LIVERY_PRESETS.lightbarStyles.map((lb) => (
                        <option key={lb.id} value={lb.id}>{lb.name}</option>
                      ))}
                    </select>
                  </div>
                  {unit.category !== 'ambulance' && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Cab Roof Height</label>
                      <select
                        value={unit.cabStyle || 'Flat Roof Cab'}
                        onChange={(e) => onChangeCabStyle(unit.id, e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                      >
                        {CAB_OPTIONS.map((c) => (
                          <option key={c.id} value={c.label}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => onResetUnitLivery(unit.id)}
                    disabled={Boolean(unit.isUsedPaint)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-500 border border-slate-600 disabled:border-slate-800 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    {unit.isUsedPaint ? 'Use $18k Repaint Below for Dept Colors' : 'Reset to Dept Default'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* THE YARD — RESERVE STALL MODE CONTROLS (Only when parked at The Yard) */}
          {isInYard && (
            <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-amber-300 flex items-center gap-1.5">
                  <Icons.Wrench className="w-3.5 h-3.5" />
                  <span>The Yard — Reserve Stall Mode</span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300 font-bold">
                  Current:{' '}
                  {unit.status === 'Cold Storage'
                    ? 'Cold Storage'
                    : unit.status === 'Recommissioning'
                    ? `Recommissioning (${unit.recommissionMonths || 1}m)`
                    : unit.status === 'Parts Donor'
                    ? `Parts Donor (${unit.donorMonths || 1}m)`
                    : unit.status === 'Pending Repair'
                    ? 'Pending Repair'
                    : 'Ready-Line'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {/* 1. Ready-Line / Recommission */}
                <div
                  className={`rounded-lg border p-2.5 space-y-1.5 ${
                    unit.status === 'Active'
                      ? 'bg-emerald-950/35 border-emerald-500/50'
                      : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <div className="text-[11px] font-extrabold text-emerald-300">Ready-Line</div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    Stocked & fueled. Auto-covers Major Incidents and deploys to Stations 1–3 with 0 wait.
                  </p>
                  {unit.status === 'Cold Storage' ? (
                    <button
                      onClick={() => onRecommissionUnit && onRecommissionUnit(unit.id)}
                      className="w-full py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold cursor-pointer transition"
                    >
                      Recommission (1m Prep)
                    </button>
                  ) : (
                    <div className="text-[10px] font-bold text-slate-500">
                      {unit.status === 'Active'
                        ? '✓ Active Mode'
                        : unit.status === 'Recommissioning'
                        ? `Prepping (${unit.recommissionMonths || 1}m)`
                        : 'Unavailable'}
                    </div>
                  )}
                </div>

                {/* 2. Cold Storage */}
                <div
                  className={`rounded-lg border p-2.5 space-y-1.5 ${
                    unit.status === 'Cold Storage'
                      ? 'bg-cyan-950/35 border-cyan-500/50'
                      : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <div className="text-[11px] font-extrabold text-cyan-300">Cold Storage</div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    {fmtShortMoney(COLD_STORAGE_PREP_FEE)} prep fee. Drops PM to $0/mo & pauses wear. 1m prep to return.
                  </p>
                  <button
                    onClick={() => onEnterColdStorage && onEnterColdStorage(unit.id)}
                    disabled={unit.status !== 'Active' || isDecisionTarget}
                    className="w-full py-1.5 px-2 rounded-lg bg-cyan-700 hover:bg-cyan-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10px] font-extrabold cursor-pointer transition"
                  >
                    {unit.status === 'Cold Storage'
                      ? '✓ In Cold Storage'
                      : `Mothball (-${fmtShortMoney(COLD_STORAGE_PREP_FEE)} Op)`}
                  </button>
                </div>

                {/* 3. Parts Donor (Irreversible) */}
                <div
                  className={`rounded-lg border p-2.5 space-y-1.5 ${
                    unit.status === 'Parts Donor'
                      ? 'bg-rose-950/45 border-rose-500/55'
                      : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <div className="text-[11px] font-extrabold text-rose-300">Parts Donor</div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    Irreversible 2m strip → +{fmtShortMoney(donorScrapVal)} scrap & +1 {unit.brand} Donor Kit (-25%, -1m).
                  </p>
                  {unit.status === 'Parts Donor' ? (
                    <div className="text-[10px] font-extrabold text-rose-300">
                      Stripping ({unit.donorMonths || 1}m left)
                    </div>
                  ) : !confirmDonor ? (
                    <button
                      onClick={() => setConfirmDonor(true)}
                      disabled={
                        (unit.status !== 'Active' &&
                          unit.status !== 'Pending Repair' &&
                          unit.status !== 'Cold Storage') ||
                        isDecisionTarget ||
                        Boolean(incomingReplacement)
                      }
                      className="w-full py-1.5 px-2 rounded-lg bg-rose-900/80 hover:bg-rose-700 disabled:bg-slate-800 disabled:text-slate-500 border border-rose-500/40 text-rose-100 text-[10px] font-extrabold cursor-pointer transition"
                    >
                      Strip for Parts...
                    </button>
                  ) : (
                    <div className="flex gap-1">
                      <button
                        onClick={() => {
                          setConfirmDonor(false);
                          onDesignatePartsDonor && onDesignatePartsDonor(unit.id);
                        }}
                        className="flex-1 py-1.5 px-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold cursor-pointer"
                      >
                        Confirm Strip
                      </button>
                      <button
                        onClick={() => setConfirmDonor(false)}
                        className="px-2 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Maintenance, Repaint, Refurbish & Auction Actions */}
          <div className="space-y-2">
            {unit.isUsedPaint && (
              <button
                onClick={() => onRepaintToDept(unit)}
                disabled={unit.status === 'Parts Donor'}
                className="w-full py-2.5 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-extrabold cursor-pointer transition"
              >
                Repaint to Department Colors ({fmtShortMoney(18000)} Operating)
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Shop Overhaul */}
              {aerialBlocked ? (
                <button
                  onClick={() => onShopOverhaul(unit, 'dealer')}
                  disabled={unit.status !== 'Active' || isDecisionTarget}
                  className="py-2.5 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold cursor-pointer transition"
                >
                  {isDecisionTarget
                    ? 'Locked (Pending Decision)'
                    : `Dealer Overhaul (${fmtShortMoney(overhaulDealerCost)} Op • 2m)`}
                </button>
              ) : (
                <button
                  onClick={() => onShopOverhaul(unit, 'yard')}
                  disabled={unit.status !== 'Active' || isDecisionTarget}
                  className="py-2.5 px-3 rounded-xl bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold cursor-pointer transition"
                >
                  {isDecisionTarget
                    ? 'Locked (Pending Decision)'
                    : openYardBay
                    ? `Yard Bay Overhaul (${fmtShortMoney(overhaulInHouseQuote.finalCost)} Op • ${overhaulInHouseQuote.finalMonths}m${
                        overhaulInHouseQuote.usesDonorKit ? ' • Kit!' : ''
                      })`
                    : `Queue Overhaul (${fmtShortMoney(overhaulCost)} Op • 2m)`}
                </button>
              )}

              {/* OEM / In-House Refurbishment */}
              {aerialBlocked ? (
                <button
                  onClick={() => onRefurbish(unit, 'dealer')}
                  disabled={
                    unit.status !== 'Active' ||
                    unit.refurbished ||
                    isDecisionTarget ||
                    (unitAge < 5 && unit.condition >= 90)
                  }
                  className="py-2.5 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold cursor-pointer transition"
                >
                  {unit.refurbished
                    ? 'Already Refurbished'
                    : isDecisionTarget
                    ? 'Locked (Pending Decision)'
                    : unitAge < 5 && unit.condition >= 90
                    ? 'Too New to Refurbish'
                    : `Dealer Refurb (${fmtShortMoney(refurbDealerCost)} Cap • 5m)`}
                </button>
              ) : (
                <button
                  onClick={() => onRefurbish(unit, 'yard')}
                  disabled={
                    unit.status !== 'Active' ||
                    unit.refurbished ||
                    isDecisionTarget ||
                    (unitAge < 5 && unit.condition >= 90)
                  }
                  className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold cursor-pointer transition"
                >
                  {unit.refurbished
                    ? 'Already Refurbished'
                    : isDecisionTarget
                    ? 'Locked (Pending Decision)'
                    : unitAge < 5 && unit.condition >= 90
                    ? 'Too New to Refurbish'
                    : openYardBay
                    ? `Yard Refurb (${fmtShortMoney(refurbInHouseQuote.finalCost)} Cap • ${refurbInHouseQuote.finalMonths}m${
                        refurbInHouseQuote.usesDonorKit ? ' • Kit!' : ''
                      })`
                    : `Queue Refurb (${fmtShortMoney(refurbCost)} Cap • 5m)`}
                </button>
              )}
            </div>

            {aerialBlocked && unit.status === 'Active' && (
              <div className="text-[11px] text-amber-300/90 bg-amber-950/35 border border-amber-500/35 rounded-lg px-2.5 py-1.5">
                Aerial/Tower units require the Heavy Aerial Lift & Pit at The Yard for in-house work (otherwise 1.85x OEM Dealer rate applies).
              </div>
            )}

            <button
              onClick={() => onAuctionUnit(unit)}
              disabled={
                (unit.status !== 'Active' &&
                  unit.status !== 'Cold Storage' &&
                  unit.status !== 'Pending Repair') ||
                isDecisionTarget
              }
              className="w-full py-2.5 px-3 rounded-xl bg-rose-950/80 hover:bg-rose-800 disabled:bg-slate-800 disabled:border-slate-700 disabled:text-slate-500 border border-rose-500/50 text-rose-200 font-extrabold cursor-pointer transition"
            >
              {unit.status === 'In Shop'
                ? `Cannot Auction While In Shop (${unit.repairMonths}m left)`
                : unit.status === 'On Loan'
                ? `Cannot Auction While On Loan (${unit.loanMonths}m left)`
                : unit.status === 'Parts Donor'
                ? `Locked as Irreversible Parts Donor (${unit.donorMonths || 1}m left)`
                : unit.status === 'Recommissioning'
                ? `Cannot Auction While Recommissioning (${unit.recommissionMonths || 1}m left)`
                : isDecisionTarget
                ? 'Resolve Pending Chief Decision Before Auctioning'
                : unit.status === 'Pending Repair'
                ? `Retire & Auction As-Is (+${fmtMoney(salvageVal)} Capital)`
                : `Retire & Auction Apparatus (+${fmtMoney(salvageVal)} Capital)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

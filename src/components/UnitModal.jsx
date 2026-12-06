import React from 'react';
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
import { estimateUnitRunsFallback } from '../utils/incidents.js';

export default function UnitModal({
  unit,
  livery,
  emsLivery,
  currentYear,
  stations,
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
  onAuctionUnit
}) {
  if (!unit) return null;

  const baseLivery = unit.category === 'ambulance' ? emsLivery || livery : livery;
  const unitLivery = unit.customLivery
    ? { ...baseLivery, ...unit.customLivery, cadGrid: livery.cadGrid }
    : { ...baseLivery, cadGrid: livery.cadGrid };
  const unitAge = Math.max(0, currentYear - unit.year);
  const overhaulCost = getOverhaulCost(unit);
  const refurbCost = getRefurbCost(unit);
  const salvageVal = getSalvageValue(unit, currentYear);
  const lifetimeRuns = estimateUnitRunsFallback(unit, currentYear);
  const lastMonthRuns = typeof unit.lastMonthRuns === 'number' ? unit.lastMonthRuns : 0;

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
              year={unit.year}
              condition={unit.condition}
              className="w-full h-28"
            />
          </div>

          {/* Shop / Loan / Pending Decision Banners */}
          {unit.status === 'In Shop' && (
            <div className="bg-rose-950/60 border border-rose-500/50 rounded-xl p-2.5 text-rose-200 flex items-center gap-2">
              <Icons.Wrench className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>In Shop ({unit.repairMonths}m remaining):</strong>{' '}
                {unit.breakdownTitle || 'Scheduled Maintenance'}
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
                  : 'move this rig to Reserve Lot'}.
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
                disabled={unit.status === 'On Loan'}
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
                disabled={unit.status === 'On Loan'}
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

          {/* Maintenance, Repaint, Refurbish & Auction Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {unit.isUsedPaint && (
              <button
                onClick={() => onRepaintToDept(unit)}
                className="sm:col-span-2 py-2.5 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white font-extrabold cursor-pointer transition"
              >
                Repaint to Department Colors ({fmtShortMoney(18000)} Operating)
              </button>
            )}
            <button
              onClick={() => onShopOverhaul(unit)}
              disabled={unit.status !== 'Active' || isDecisionTarget}
              className="py-2.5 px-3 rounded-xl bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold cursor-pointer transition"
            >
              {isDecisionTarget
                ? 'Locked (Pending Decision)'
                : `Shop Overhaul (${fmtShortMoney(overhaulCost)} Op • +16%)`}
            </button>
            <button
              onClick={() => onRefurbish(unit)}
              disabled={
                unit.status !== 'Active' ||
                unit.refurbished ||
                isDecisionTarget ||
                (unitAge < 5 && unit.condition >= 90)
              }
              className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold cursor-pointer transition"
            >
              {unit.refurbished
                ? 'Already OEM Refurbished'
                : isDecisionTarget
                ? 'Locked (Pending Decision)'
                : unitAge < 5 && unit.condition >= 90
                ? 'Too New to Refurbish'
                : `OEM Refurb (${fmtShortMoney(refurbCost)} Cap • 5m)`}
            </button>
            <button
              onClick={() => onAuctionUnit(unit)}
              disabled={unit.status !== 'Active' || isDecisionTarget}
              className="sm:col-span-2 py-2.5 px-3 rounded-xl bg-rose-950/80 hover:bg-rose-800 disabled:bg-slate-800 disabled:border-slate-700 disabled:text-slate-500 border border-rose-500/50 text-rose-200 font-extrabold cursor-pointer transition"
            >
              {unit.status === 'In Shop'
                ? `Cannot Auction While In Shop (${unit.repairMonths}m left)`
                : unit.status === 'On Loan'
                ? `Cannot Auction While On Loan (${unit.loanMonths}m left)`
                : isDecisionTarget
                ? 'Resolve Pending Chief Decision Before Auctioning'
                : `Retire & Auction Apparatus (+${fmtMoney(salvageVal)} Capital)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

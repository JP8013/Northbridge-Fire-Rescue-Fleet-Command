import React, { useState } from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import { Icons } from './Icons.jsx';
import {
  fmtMoney,
  fmtShortMoney,
  getConditionBg,
  getConditionColor,
  isAerial
} from '../utils/format.js';
import {
  YARD_RESERVE_STALL_CAP,
  computeInHouseBayQuote,
  getDealerOutsourceCost,
  getExternalShopUnits,
  getOpenYardBayIndex,
  getPendingRepairUnits,
  getYardBayUnits,
  getYardMaintenanceBayCapacity,
  isUnitBlockedByAerialLift,
  yardHasAerialLift
} from '../utils/yard.js';

export default function YardPanel({
  yardStation,
  stations,
  fleet,
  donorPartsKits = {},
  standardization,
  currentYear,
  livery,
  emsLivery,
  authProjects = {},
  onManageYard,
  onSelectUnit,
  onAssignToYardBay,
  onSwapToLift,
  onOutsourceToDealer
}) {
  const [swapPickerUnitId, setSwapPickerUnitId] = useState(null);

  if (!yardStation) return null;

  const bayCap = getYardMaintenanceBayCapacity(stations);
  const hasLift = yardHasAerialLift(stations);
  const bayUnits = getYardBayUnits(fleet);
  const externalShopUnits = getExternalShopUnits(fleet);
  const pendingQueue = getPendingRepairUnits(fleet);
  const openBayIndex = getOpenYardBayIndex(fleet, stations);

  const parkedStallUnits = fleet.filter((u) => u.stationId === yardStation.id);
  const emptyStalls = Math.max(0, YARD_RESERVE_STALL_CAP - parkedStallUnits.length);

  const hasTownRequest = Object.keys(authProjects || {}).length > 0 && !yardStation.construction;
  const activeOemTiers = (standardization?.brandList || []).filter((b) => b.tier > 0);
  const donorKitEntries = Object.entries(donorPartsKits || {}).filter(([, qty]) => qty > 0);

  const stationShortById = {};
  stations.forEach((s) => {
    stationShortById[s.id] = s.isReserveLot ? 'The Yard' : s.name.split('—')[0].trim();
  });

  const getRigLivery = (u) => {
    const baseLivery = u.category === 'ambulance' ? emsLivery || livery : livery;
    return u.customLivery
      ? { ...baseLivery, ...u.customLivery, cadGrid: livery.cadGrid }
      : { ...baseLivery, cadGrid: livery.cadGrid };
  };

  return (
    <section className="bg-slate-900 border border-amber-500/35 rounded-2xl overflow-hidden shadow-lg">
      {/* 1. FACILITY BANNER */}
      <div className="px-4 py-3.5 bg-gradient-to-r from-slate-800/90 via-slate-800/80 to-amber-950/35 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Icons.Wrench className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-sm font-extrabold text-white">{yardStation.name}</h2>
            {hasTownRequest && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-extrabold">
                Capital Upgrade Authorized
              </span>
            )}
            {yardStation.construction && (
              <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-extrabold">
                Building: {yardStation.construction.label} ({yardStation.construction.monthsRemaining}m left)
              </span>
            )}
            {pendingQueue.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/50 text-rose-300 text-[10px] font-extrabold">
                {pendingQueue.length} Awaiting Triage
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">{yardStation.district}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span
            className={`px-2.5 py-1 rounded-full border ${
              bayUnits.length >= bayCap
                ? 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                : 'bg-slate-950 border-slate-700 text-slate-200'
            }`}
          >
            Shop Bays: {bayUnits.length}/{bayCap}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border ${
              hasLift
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {hasLift ? 'Heavy Aerial Lift ✓' : 'No Aerial Lift (Dealer Only)'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border ${
              parkedStallUnits.length >= YARD_RESERVE_STALL_CAP
                ? 'bg-rose-950/70 border-rose-500/50 text-rose-300'
                : 'bg-slate-950 border-slate-700 text-slate-200'
            }`}
          >
            Reserve Stalls: {parkedStallUnits.length}/{YARD_RESERVE_STALL_CAP}
          </span>
          <button
            onClick={() => onManageYard(yardStation.id)}
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1 cursor-pointer transition ${
              hasTownRequest
                ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                : 'bg-slate-950 hover:bg-slate-700 border-slate-600 text-slate-200'
            }`}
          >
            <Icons.Sliders className="w-3 h-3" />
            <span>Manage The Yard</span>
          </button>
        </div>
      </div>

      {/* 2. OEM PARTS WAREHOUSE & DONOR KITS STRIP */}
      <div className="px-4 py-2.5 bg-slate-950/75 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 mr-1">
            OEM Parts Warehouse:
          </span>
          {activeOemTiers.length === 0 ? (
            <span className="text-slate-500">No OEM Standardization tiers stocked yet (3+ same-brand fire rigs unlocks Tier 1)</span>
          ) : (
            activeOemTiers.map((b) => (
              <span
                key={b.brand}
                className={`px-2 py-0.5 rounded-md font-bold border ${
                  b.tier >= 2
                    ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-300'
                    : 'bg-sky-950/60 border-sky-500/45 text-sky-300'
                }`}
              >
                {b.brand} Tier {b.tier} ({b.count} rigs{b.tier >= 2 ? ' • -1m Repair' : ''})
              </span>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider font-extrabold text-amber-400/90 mr-1">
            Donor Parts Kits:
          </span>
          {donorKitEntries.length === 0 ? (
            <span className="text-slate-500">None stocked</span>
          ) : (
            donorKitEntries.map(([brand, qty]) => (
              <span
                key={brand}
                title="Auto-consumed on next in-house Yard repair for this OEM brand: -25% cost & -1m turnaround"
                className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 font-extrabold"
              >
                {brand} ×{qty} (-25% / -1m)
              </span>
            ))
          )}
        </div>
      </div>

      <div className="p-4 space-y-5">
        {/* 3. HEAVY MAINTENANCE BAYS */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Icons.Wrench className="w-3.5 h-3.5 text-amber-400" />
              <span>
                Heavy Maintenance Bays ({bayUnits.length}/{bayCap} Occupied)
              </span>
            </h3>
            <span className="text-[11px] text-slate-400">
              1+ month repairs & refurbishments occupy 1 bay • Routine monthly PM happens overnight at stations
            </span>
          </div>

          <div className={`grid grid-cols-1 ${bayCap >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-3`}>
            {Array.from({ length: bayCap }).map((_, i) => {
              const bayNum = i + 1;
              const u = bayUnits.find((x) => x.shopBayIndex === bayNum) || null;
              if (!u) {
                return (
                  <div
                    key={`maint-bay-${bayNum}`}
                    className="border border-dashed border-slate-700/90 bg-slate-950/60 rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[116px]"
                  >
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Maintenance Bay {bayNum} — Open
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      {hasLift
                        ? 'Ready for any apparatus repair or refurbishment (Aerial Lift Ready)'
                        : 'Ready for Pumpers, Rescues, Brush, Tankers, HazMat, Medics & SUVs'}
                    </span>
                  </div>
                );
              }

              const totalM = Math.max(1, u.repairTotalMonths || u.repairMonths || 1);
              const remM = Math.max(1, u.repairMonths || 1);
              const donePct = Math.max(12, Math.min(92, Math.round(((totalM - remM + 0.5) / totalM) * 100)));
              const jobBadge =
                u.shopJobType === 'refurb'
                  ? 'Refurbishment'
                  : u.shopJobType === 'overhaul'
                  ? 'Shop Overhaul'
                  : u.shopJobType === 'recall'
                  ? 'OEM Recall'
                  : 'Repair';

              return (
                <button
                  key={`maint-bay-${bayNum}`}
                  onClick={() => onSelectUnit(u.id)}
                  className="text-left bg-slate-950 hover:bg-slate-900/90 border border-amber-500/50 rounded-xl p-3.5 transition cursor-pointer space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-extrabold">
                          Bay {bayNum}
                        </span>
                        <span className="text-sm font-extrabold text-white">{u.callsign}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                          {jobBadge}
                        </span>
                        {u.donorKitApplied && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold">
                            Donor Kit
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {u.year} {u.brand} {u.model} • Home: {stationShortById[u.stationId] || 'Station'}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-amber-300 shrink-0">
                      {remM}m left
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-amber-200 font-semibold truncate pr-2">
                        {u.breakdownTitle || 'Scheduled Maintenance'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {totalM - remM}/{totalM}m
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-600 to-amber-400 rounded-full"
                        style={{ width: `${donePct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* External OEM Dealer / Offsite Upfitter Tracker */}
          {externalShopUnits.length > 0 && (
            <div className="bg-indigo-950/25 border border-indigo-500/35 rounded-xl p-3 space-y-2">
              <div className="text-[10px] uppercase tracking-wider font-extrabold text-indigo-300">
                External OEM Dealer & Offsite Upfitter Service ({externalShopUnits.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {externalShopUnits.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => onSelectUnit(u.id)}
                    className="text-left bg-slate-950/90 hover:bg-slate-900 border border-indigo-500/40 rounded-lg px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {u.callsign}{' '}
                        <span className="text-[10px] font-bold text-indigo-300">
                          • {u.shopLocation === 'offsite-upfitter' ? 'Regional Body Shop' : `${u.brand} OEM Dealer`}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {u.breakdownTitle || 'External Service'}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-indigo-300 shrink-0">
                      {u.repairMonths}m left
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 4. PENDING REPAIR QUEUE & TRIAGE */}
        <div className="space-y-2.5 pt-1 border-t border-slate-800/90">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Icons.Alert
                className={`w-3.5 h-3.5 ${pendingQueue.length > 0 ? 'text-rose-400' : 'text-slate-500'}`}
              />
              <span>Pending Repair Queue ({pendingQueue.length})</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              Queued rigs are out of service until assigned to a Maintenance Bay or Outsourced to an OEM Dealer
            </span>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-3 text-xs text-slate-500">
              No apparatus waiting in the Pending Repair Queue.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingQueue.map((u) => {
                const aerialBlocked = isUnitBlockedByAerialLift(u, stations);
                const inHouseQuote = computeInHouseBayQuote({
                  unit: u,
                  baseCost: u.shopBaseCost || 0,
                  baseMonths: u.repairMonths || 1,
                  donorPartsKits,
                  standardization,
                  alreadyPaid: Boolean(u.shopPaid),
                  alreadyAppliedDonorKit: Boolean(u.donorKitApplied)
                });
                const dealerCost = getDealerOutsourceCost(u.shopBaseCost || 0, Boolean(u.shopPaid));
                const fundLabel = (u.shopCostFund || 'operating') === 'capital' ? 'Cap' : 'Op';
                const showSwapChoices = swapPickerUnitId === u.id;

                return (
                  <div
                    key={u.id}
                    className="bg-rose-950/25 border border-rose-500/45 rounded-xl p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => onSelectUnit(u.id)}
                            className="text-sm font-extrabold text-white hover:text-amber-300 cursor-pointer underline-offset-2 hover:underline"
                          >
                            {u.callsign}
                          </button>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-bold">
                            {stationShortById[u.stationId] || 'Station'}
                          </span>
                          {u.shopPaid && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold">
                              Paused Mid-Job ({u.repairMonths}m left • Paid)
                            </span>
                          )}
                          {aerialBlocked && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-extrabold">
                              Requires Heavy Aerial Lift (Dealer Only)
                            </span>
                          )}
                          {!aerialBlocked && inHouseQuote.usesDonorKit && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-extrabold">
                              {u.brand} Donor Kit Ready (-25% / -1m)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-rose-200 font-semibold">
                          {u.breakdownTitle || 'Pending Repair'} • {u.year} {u.brand} {u.model} ({Math.round(u.condition)}% Cond)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!aerialBlocked && openBayIndex && (
                          <button
                            onClick={() => onAssignToYardBay(u.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer transition"
                          >
                            Assign to Bay {openBayIndex} (
                            {u.shopPaid
                              ? `Resume • ${inHouseQuote.finalMonths}m`
                              : inHouseQuote.finalCost === 0
                              ? `Free • ${inHouseQuote.finalMonths}m`
                              : `${fmtShortMoney(inHouseQuote.finalCost)} ${fundLabel} • ${inHouseQuote.finalMonths}m`}
                            )
                          </button>
                        )}

                        {!aerialBlocked && !openBayIndex && bayUnits.length > 0 && (
                          <button
                            onClick={() => setSwapPickerUnitId(showSwapChoices ? null : u.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer transition"
                          >
                            Swap to Lift {showSwapChoices ? '▲' : '▾'}
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setSwapPickerUnitId(null);
                            onOutsourceToDealer(u.id);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer transition"
                        >
                          Outsource to Dealer (
                          {dealerCost === 0
                            ? `Free • ${u.repairMonths}m`
                            : `${fmtShortMoney(dealerCost)} ${fundLabel} • ${u.repairMonths}m`}
                          )
                        </button>
                      </div>
                    </div>

                    {/* Swap-to-Lift Inline Bay Picker */}
                    {showSwapChoices && !aerialBlocked && !openBayIndex && (
                      <div className="bg-slate-950 border border-amber-500/45 rounded-lg p-2.5 space-y-2">
                        <div className="text-[11px] font-bold text-amber-200">
                          Choose which active Maintenance Bay rig to pause & bump back to queue (no lost progress):
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {bayUnits.map((bayRig) => (
                            <button
                              key={bayRig.id}
                              onClick={() => {
                                setSwapPickerUnitId(null);
                                onSwapToLift(u.id, bayRig.id);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-600 border border-slate-600 hover:border-amber-400 text-[11px] font-extrabold text-white cursor-pointer transition"
                            >
                              Bump Bay {bayRig.shopBayIndex}: {bayRig.callsign} ({bayRig.repairMonths}m left)
                            </button>
                          ))}
                          <button
                            onClick={() => setSwapPickerUnitId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-400 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. RESERVE STALLS (X/6 HARD CAP) */}
        <div className="space-y-2.5 pt-1 border-t border-slate-800/90">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Icons.Building className="w-3.5 h-3.5 text-sky-400" />
              <span>
                Reserve Stalls ({parkedStallUnits.length}/{YARD_RESERVE_STALL_CAP} Hard Cap)
              </span>
            </h3>
            <span className="text-[11px] text-slate-400">
              Click any parked rig to manage Ready-Line, Cold Storage ($0/mo PM), or irreversible Parts Donor stripping
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {parkedStallUnits.map((u) => {
              const age = Math.max(0, currentYear - u.year);
              const isCold = u.status === 'Cold Storage';
              const isRecomm = u.status === 'Recommissioning';
              const isDonor = u.status === 'Parts Donor';
              const isPending = u.status === 'Pending Repair';
              const isShop = u.status === 'In Shop';
              const isLoan = u.status === 'On Loan';

              let modeBadgeLabel = 'Ready-Line';
              let modeBadgeCls = 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
              if (isCold) {
                modeBadgeLabel = 'Cold Storage • $0 PM';
                modeBadgeCls = 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40';
              } else if (isRecomm) {
                modeBadgeLabel = `Recommissioning (${u.recommissionMonths || 1}m)`;
                modeBadgeCls = 'bg-amber-500/20 text-amber-300 border border-amber-500/45';
              } else if (isDonor) {
                modeBadgeLabel = `Parts Donor (${u.donorMonths || 1}m left)`;
                modeBadgeCls = 'bg-rose-500/20 text-rose-300 border border-rose-500/50';
              } else if (isPending) {
                modeBadgeLabel = 'Pending Repair';
                modeBadgeCls = 'bg-rose-500/20 text-rose-300 border border-rose-500/50';
              } else if (isShop) {
                modeBadgeLabel =
                  u.shopLocation === 'yard-bay'
                    ? `On Lift: Bay ${u.shopBayIndex} (${u.repairMonths}m)`
                    : `Dealer (${u.repairMonths}m)`;
                modeBadgeCls = 'bg-amber-500/20 text-amber-300 border border-amber-500/45';
              } else if (isLoan) {
                modeBadgeLabel = `On Loan (${u.loanMonths}m)`;
                modeBadgeCls = 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/45';
              }

              return (
                <button
                  key={u.id}
                  onClick={() => onSelectUnit(u.id)}
                  className={`text-left rounded-xl p-3 transition cursor-pointer flex flex-col justify-between gap-2 border ${
                    isDonor
                      ? 'bg-rose-950/20 border-rose-500/50 hover:border-rose-400'
                      : isCold
                      ? 'bg-slate-950/90 border-cyan-500/35 hover:border-cyan-400/70'
                      : 'bg-slate-950 hover:bg-slate-900/90 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-extrabold text-white">{u.callsign}</span>
                        {isAerial(u.category) && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-bold">
                            Aerial
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {u.year} {u.brand} {u.model}
                      </div>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${modeBadgeCls}`}>
                      {modeBadgeLabel}
                    </span>
                  </div>

                  <div
                    className={`bg-slate-900/80 rounded-lg px-2 py-1.5 border border-slate-800/80 ${
                      isCold || isDonor ? 'opacity-75' : ''
                    }`}
                  >
                    <ApparatusSVG
                      category={u.category}
                      brand={u.brand}
                      model={u.model}
                      livery={getRigLivery(u)}
                      callsign={u.callsign}
                      cabStyle={u.cabStyle}
                      upfitOption={u.upfitOption || 'standard'}
                      tankGal={u.tankGal}
                      pumpGpm={u.pumpGpm}
                      bodyMaterial={u.bodyMaterial}
                      year={u.year}
                      condition={u.condition}
                      className="w-full h-24"
                    />
                  </div>

                  {isDonor ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-rose-300 font-bold">
                          Stripping for {u.brand} Donor Kit
                        </span>
                        <span className="font-mono text-rose-200 font-bold">
                          {u.donorMonths || 1}m left
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-rose-600 to-orange-400"
                          style={{
                            width: `${Math.round(
                              (((u.donorTotalMonths || 2) - (u.donorMonths || 1) + 0.5) /
                                (u.donorTotalMonths || 2)) *
                                100
                            )}%`
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex justify-between items-center gap-1 text-[11px]">
                        <span className="text-slate-400">
                          {age} yrs • {Math.round((u.mileage || 0) / 1000)}k mi
                        </span>
                        <span className={`font-bold shrink-0 ${getConditionColor(u.condition)}`}>
                          {Math.round(u.condition)}% Cond
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${getConditionBg(u.condition)}`}
                          style={{ width: `${Math.max(5, Math.min(100, u.condition))}%` }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              );
            })}

            {Array.from({ length: emptyStalls }).map((_, idx) => (
              <div
                key={`yard-stall-empty-${idx}`}
                className="border border-dashed border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center text-center text-slate-500 min-h-[160px]"
              >
                <span className="text-xs font-bold text-slate-400">
                  Open Reserve Stall #{parkedStallUnits.length + idx + 1}
                </span>
                <span className="text-[11px] mt-1">
                  Park any backup rig (Ready-Line, Cold Storage, or Parts Donor)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

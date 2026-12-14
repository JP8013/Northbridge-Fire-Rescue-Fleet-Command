import React from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import FleetTimelineView from './FleetTimelineView.jsx';
import YardPanel from './YardPanel.jsx';
import { Icons } from './Icons.jsx';
import { getEffectiveStationNeeds, getUpcomingMandatesForStation } from '../data/stations.js';
import { fmtMoney, getConditionBg, getConditionColor, isCommandSuv } from '../utils/format.js';
import { getStationOccupancy } from '../utils/fleet.js';

export default function StationsTab({
  fleet,
  buildQueue,
  stations,
  leases,
  retiredFleet,
  hallOfFameLegends = [],
  onToggleHallOfFame,
  donorPartsKits = {},
  standardization = null,
  stationCallStats,
  lastMajorIncident,
  onDismissMajorIncident,
  stationsViewMode,
  setStationsViewMode,
  analytics,
  pmLevel,
  councilApproval,
  monthIndex,
  currentYear,
  livery,
  emsLivery,
  logs,
  getAuthorizedProjects,
  onManageStation,
  onSelectUnit,
  onPlanReplacement,
  onAssignToYardBay,
  onSwapToLift,
  onOutsourceToDealer
}) {
  const yardStation = stations.find((s) => s.isReserveLot || s.isYard) || null;
  const operatingStations = stations.filter((s) => !s.isReserveLot && !s.isYard);
  return (
    <div className="space-y-5">
      {/* 2-BUTTON SEGMENTED VIEW TOGGLE (Station View | Fleet Timeline) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Stations and Fleet View Mode"
          className="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1 shadow"
        >
          <button
            role="tab"
            aria-selected={stationsViewMode === 'stations'}
            onClick={() => setStationsViewMode('stations')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              stationsViewMode === 'stations'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icons.Building className="w-3.5 h-3.5" />
            <span>Station View</span>
          </button>
          <button
            role="tab"
            aria-selected={stationsViewMode === 'timeline'}
            onClick={() => setStationsViewMode('timeline')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              stationsViewMode === 'timeline'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icons.Clock className="w-3.5 h-3.5" />
            <span>Fleet Timeline</span>
            {retiredFleet.length > 0 && (
              <span className="ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-slate-950/70 text-slate-200 font-mono">
                {fleet.length + buildQueue.length}
              </span>
            )}
          </button>
        </div>
      </div>
      {/* MAJOR INCIDENT AFTER-ACTION BANNER (Dismissible, Non-Blocking) */}
      {lastMajorIncident && (
        <section
          className={`rounded-2xl border p-4 shadow-lg space-y-3 ${
            lastMajorIncident.fullResponse
              ? 'bg-emerald-950/35 border-emerald-500/50'
              : 'bg-rose-950/45 border-rose-500/60'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    lastMajorIncident.fullResponse
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                >
                  {lastMajorIncident.alarmTier || 'Major'} • {lastMajorIncident.totalSlots || lastMajorIncident.assignments.length}-Truck Incident • {lastMajorIncident.monthLabel}
                </span>
                <span
                  className={`text-[11px] font-extrabold ${
                    lastMajorIncident.fullResponse ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {lastMajorIncident.fullResponse
                    ? `Full ${lastMajorIncident.totalSlots || lastMajorIncident.assignments.length}-Truck Response Met`
                    : `Mutual Aid Shortfall (${lastMajorIncident.missingCount} Gap${
                        lastMajorIncident.missingCount === 1 ? '' : 's'
                      })`}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <Icons.Flame
                  className={`w-4 h-4 shrink-0 ${
                    lastMajorIncident.fullResponse ? 'text-amber-400' : 'text-rose-400'
                  }`}
                />
                <span>{lastMajorIncident.title}</span>
              </h2>
            </div>

            <button
              onClick={onDismissMajorIncident}
              aria-label="Dismiss After-Action Report"
              className="p-1.5 rounded-lg hover:bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <Icons.X className="w-4 h-4" />
            </button>
          </div>

          {/* Responding Slots / Mutual Aid Gaps (5 to 8+ Trucks) */}
          <div
            className={`grid grid-cols-2 ${
              (lastMajorIncident.assignments?.length || 5) >= 6 ? 'sm:grid-cols-4' : 'sm:grid-cols-5'
            } gap-2 text-xs`}
          >
            {lastMajorIncident.assignments.map((slot, idx) =>
              slot.filled ? (
                <div
                  key={`inc-slot-${idx}`}
                  className="bg-slate-950/85 border border-emerald-500/35 rounded-xl px-2.5 py-2"
                >
                  <div className="text-[10px] text-slate-400 font-semibold">{slot.requiredLabel}</div>
                  <div className="font-extrabold text-white mt-0.5 truncate">{slot.callsign}</div>
                  <div className="text-[10px] text-emerald-400 font-bold">
                    {slot.role === 'Reserve' ? 'Reserve Deployed' : 'Frontline'} • +1 run
                  </div>
                </div>
              ) : (
                <div
                  key={`inc-slot-${idx}`}
                  className="bg-amber-950/45 border border-amber-500/60 rounded-xl px-2.5 py-2"
                >
                  <div className="text-[10px] text-amber-300 font-semibold">{slot.requiredLabel}</div>
                  <div className="font-extrabold text-rose-300 mt-0.5">Mutual Aid Gap</div>
                  <div className="text-[10px] text-amber-200/80 font-bold">No Active Unit</div>
                </div>
              )
            )}
          </div>

          {/* Specialty Bonus & Financial / Approval Impact */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {lastMajorIncident.specialtyBonusLabel && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-extrabold flex items-center gap-1.5">
                  <Icons.Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{lastMajorIncident.specialtyBonusLabel} (+1% Approval, +$8k Op)</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono font-extrabold">
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  lastMajorIncident.approvalDelta >= 0
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                }`}
              >
                {lastMajorIncident.approvalDelta >= 0 ? '+' : ''}
                {lastMajorIncident.approvalDelta}% Council Approval
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  lastMajorIncident.operatingDelta >= 0
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                }`}
              >
                {lastMajorIncident.operatingDelta >= 0 ? '+' : '-'}
                {fmtMoney(Math.abs(lastMajorIncident.operatingDelta))}{' '}
                {lastMajorIncident.operatingDelta >= 0 ? 'Cost Recovery' : 'Mutual Aid Fees'}
              </span>
            </div>
          </div>
        </section>
      )}
      {stationsViewMode === 'timeline' ? (
        <FleetTimelineView
          fleet={fleet}
          buildQueue={buildQueue}
          stations={stations}
          leases={leases}
          retiredFleet={retiredFleet}
          hallOfFameLegends={hallOfFameLegends}
          onToggleHallOfFame={onToggleHallOfFame}
          monthIndex={monthIndex}
          currentYear={currentYear}
          onSelectUnit={onSelectUnit}
          onPlanReplacement={onPlanReplacement}
        />
      ) : (
        <>
          {/* Readiness KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
          <span className="text-[10px] uppercase text-slate-400 font-bold">Total Apparatus</span>
          <div className="text-lg font-extrabold text-white mt-0.5">{fleet.length} Rigs</div>
          <span className="text-[11px] text-slate-400">
            {analytics.inShopCount} In Shop
            {analytics.pendingRepairCount > 0 ? ` • ${analytics.pendingRepairCount} Queued` : ''}
            {analytics.onLoanCount > 0 ? ` • ${analytics.onLoanCount} On Loan` : ''}
          </span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
          <span className="text-[10px] uppercase text-slate-400 font-bold">Avg Frontline Age</span>
          <div className={`text-lg font-extrabold mt-0.5 ${Number(analytics.avgAge) > 12 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {analytics.avgAge} yrs
          </div>
          <span className="text-[11px] text-slate-400">NFPA Target: &lt;15 yrs</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
          <span className="text-[10px] uppercase text-slate-400 font-bold">Frontline Condition</span>
          <div className={`text-lg font-extrabold mt-0.5 ${getConditionColor(analytics.avgCond)}`}>
            {analytics.avgCond}%
          </div>
          <span className="text-[11px] text-slate-400">PM Tier: {pmLevel}</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
          <span className="text-[10px] uppercase text-slate-400 font-bold">Council Approval</span>
          <div className="text-lg font-extrabold text-sky-400 mt-0.5">{councilApproval}%</div>
          <span className="text-[11px] text-slate-400">ISO Score: {analytics.isoPoints}/100</span>
        </div>
      </div>

      {/* Station Cards (Stations 1–3) */}
      {operatingStations.map((st) => {
        const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: false });
        const unitsHere = occ.fleetHere;
        const bayCountHere = occ.bayFleetHere.length;
        const commandSuvCount = occ.commandSuvsHere.length;
        const stInfo = analytics.stationStatus[st.id] || { pct: 100, backfilled: false };
        const effectiveNeeds = getEffectiveStationNeeds(st, monthIndex);
        const upcomingMandates = getUpcomingMandatesForStation(st.id, monthIndex);
        const usableBays = occ.usable;
        const closedBays = st.construction?.disruptedBays || 0;
        const emptyBays = Math.max(0, usableBays - bayCountHere);
        const authProjects = getAuthorizedProjects(st);
        const hasTownRequest = Object.keys(authProjects).length > 0 && !st.construction;

        const needParts = [];
        if (effectiveNeeds.engine > 0) needParts.push(`${effectiveNeeds.engine} Eng`);
        if (effectiveNeeds.aerial > 0) needParts.push(`${effectiveNeeds.aerial} Aer`);
        if (effectiveNeeds.ems > 0) needParts.push(`${effectiveNeeds.ems} Med`);
        if (effectiveNeeds.heavyRescue > 0) needParts.push(`${effectiveNeeds.heavyRescue} HR`);
        if (effectiveNeeds.brush > 0) needParts.push(`${effectiveNeeds.brush} Brush`);
        if (effectiveNeeds.tanker > 0) needParts.push(`${effectiveNeeds.tanker} Tanker`);
        if (effectiveNeeds.hazmat > 0) needParts.push(`${effectiveNeeds.hazmat} HazMat`);
        if (effectiveNeeds.commandSuv > 0) needParts.push(`${effectiveNeeds.commandSuv} SUV`);

        return (
          <section key={st.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-md">
            {/* Station Banner */}
            <div className="px-4 py-3 bg-slate-800/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-extrabold text-white">{st.name}</h2>
                  {hasTownRequest && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-extrabold">
                      Town Request
                    </span>
                  )}
                  {st.construction && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-extrabold">
                      Building: {st.construction.monthsRemaining}m left
                    </span>
                  )}
                  {upcomingMandates.map((m) => (
                    <span
                      key={m.id}
                      className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-400/55 text-amber-200 text-[10px] font-bold"
                    >
                      Upcoming Mandate ({m.effectiveMonth - monthIndex}m): {m.label}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  {st.isReserveLot ? (
                    st.district
                  ) : (
                    <>
                      <span className="text-slate-200 font-semibold">
                        Last Month: {(stationCallStats?.[st.id]?.total ?? 0).toLocaleString()} Calls (
                        {stationCallStats?.[st.id]?.fire ?? 0} Fire • {stationCallStats?.[st.id]?.ems ?? 0} EMS)
                      </span>
                      {' • '}
                      <span>Needs: {needParts.join(', ')}</span>
                      {' • '}Aerial Bays: <strong className="text-slate-200">{st.aerialBays}</strong>
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                {st.isReserveLot ? (
                  <span className="px-2.5 py-1 rounded-full bg-amber-950/60 border border-amber-500/40 text-amber-300">
                    Auto-Reserve • Any Rig Size
                  </span>
                ) : (
                  <span
                    className={`px-2.5 py-1 rounded-full border ${
                      stInfo.pct === 100
                        ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-950/70 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {stInfo.pct}% District Coverage {stInfo.backfilled ? '(Reserve Backfill)' : ''}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-700 text-slate-300">
                  {st.isReserveLot ? 'Spaces' : 'Bays'}: {bayCountHere}/{usableBays}
                  {commandSuvCount > 0 ? ` • +${commandSuvCount} SUV` : ''}
                  {closedBays > 0 ? ` (${closedBays} Closed)` : ''}
                </span>
                <button
                  onClick={() => onManageStation(st.id)}
                  className={`px-2.5 py-1 rounded-full border flex items-center gap-1 cursor-pointer transition ${
                    hasTownRequest
                      ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                      : 'bg-slate-950 hover:bg-slate-700 border-slate-600 text-slate-200'
                  }`}
                >
                  <Icons.Sliders className="w-3 h-3" />
                  <span>Manage Station</span>
                </button>
              </div>
            </div>

            {/* Bays Grid */}
            <div className="p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
              {unitsHere.map((u) => {
                const age = Math.max(0, currentYear - u.year);
                const baseLivery = u.category === 'ambulance' ? emsLivery || livery : livery;
                const rigLivery = u.customLivery
                  ? { ...baseLivery, ...u.customLivery, cadGrid: livery.cadGrid }
                  : { ...baseLivery, cadGrid: livery.cadGrid };
                return (
                  <button
                    key={u.id}
                    onClick={() => onSelectUnit(u.id)}
                    className="text-left bg-slate-950 hover:bg-slate-900/90 border border-slate-800 hover:border-slate-600 rounded-xl p-3 transition cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-extrabold text-white whitespace-nowrap">{u.callsign}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold whitespace-nowrap ${
                              u.role === 'Frontline'
                                ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {u.role}
                          </span>
                          {isCommandSuv(u.category) && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/35 font-bold whitespace-nowrap">
                              0 Bays
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {u.year} {u.brand} {u.model}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap shrink-0 ${
                          u.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : u.status === 'On Loan'
                            ? 'bg-indigo-500/20 text-indigo-300'
                            : u.status === 'Pending Repair'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {u.status === 'In Shop'
                          ? u.shopLocation === 'yard-bay'
                            ? `Yard Bay ${u.shopBayIndex || 1} (${u.repairMonths}m)`
                            : `Dealer (${u.repairMonths}m)`
                          : u.status === 'Pending Repair'
                          ? 'Queued (Yard)'
                          : u.status === 'On Loan'
                          ? `On Loan (${u.loanMonths}m)`
                          : 'Active'}
                      </span>
                    </div>

                    <div className="bg-slate-900/80 rounded-lg px-2 py-1.5 border border-slate-800/80">
                      <ApparatusSVG
                        category={u.category}
                        brand={u.brand}
                        model={u.model}
                        livery={rigLivery}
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

                    <div className="space-y-1">
                      <div className="flex justify-between items-center gap-1 text-[11px]">
                        <span className="text-slate-400">
                          {age} yrs • {Math.round(u.mileage / 1000)}k mi •{' '}
                          <span className="text-sky-300 font-semibold">{u.lastMonthRuns ?? 0} runs/mo</span>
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
                  </button>
                );
              })}

              {/* Closed Bays Under Construction */}
              {Array.from({ length: closedBays }).map((_, idx) => (
                <div
                  key={`closed-${idx}`}
                  className="border-2 border-dashed border-amber-500/60 bg-amber-950/20 rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[160px]"
                >
                  <Icons.Wrench className="w-5 h-5 text-amber-400 mb-1.5" />
                  <span className="text-xs font-extrabold text-amber-300 uppercase">Bay Closed — Construction</span>
                  <span className="text-[11px] text-amber-200/80 mt-1">
                    {st.construction?.label} ({st.construction?.monthsRemaining}m left)
                  </span>
                </div>
              ))}

              {/* Empty Bays */}
              {Array.from({ length: emptyBays }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="border border-dashed border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center text-center text-slate-500 min-h-[160px]"
                >
                  <span className="text-xs font-bold text-slate-400">
                    {st.isReserveLot ? 'Open Reserve Parking Space' : 'Open Apparatus Bay'}
                  </span>
                  <span className="text-[11px] mt-1">
                    {st.isReserveLot ? 'Fits any rig (auto-Reserve)' : 'Assign a rig or order from Procurement'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* THE YARD — Fleet Maintenance & Reserve Facility */}
      {yardStation && (
        <YardPanel
          yardStation={yardStation}
          stations={stations}
          fleet={fleet}
          donorPartsKits={donorPartsKits}
          standardization={standardization}
          currentYear={currentYear}
          livery={livery}
          emsLivery={emsLivery}
          authProjects={getAuthorizedProjects(yardStation)}
          onManageYard={onManageStation}
          onSelectUnit={onSelectUnit}
          onAssignToYardBay={onAssignToYardBay}
          onSwapToLift={onSwapToLift}
          onOutsourceToDealer={onOutsourceToDealer}
        />
      )}

          {/* Department Operations Log */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
              Fleet Operations Log
            </h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs">
              {logs.map((line, i) => (
                <div key={i} className="bg-slate-950/80 border border-slate-800/70 rounded-lg px-3 py-2 text-slate-300">
                  {line}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

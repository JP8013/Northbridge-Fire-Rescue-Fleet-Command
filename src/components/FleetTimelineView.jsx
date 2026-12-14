import React, { useMemo, useState } from 'react';
import { MONTHS } from '../data/constants.js';
import { Icons } from './Icons.jsx';
import {
  fmtMoney,
  fmtShortMoney,
  getConditionColor,
  getNfpaLimits
} from '../utils/format.js';
import { getApparatusTypeGroup, getEffectiveOrderStationId } from '../utils/fleet.js';
import { estimateUnitRunsFallback } from '../utils/incidents.js';

function formatFutureMonth(monthIndex, addMonths) {
  const targetIdx = monthIndex + Math.max(0, addMonths || 0);
  const yr = 2026 + Math.floor(targetIdx / 12);
  const mo = MONTHS[targetIdx % 12];
  return `${mo} ${yr}`;
}

function findLeaseForItem(item, leases = []) {
  if (!leases || leases.length === 0) return null;
  if (item.isOrder) {
    return (
      leases.find((l) => Array.isArray(l.orderIds) && l.orderIds.includes(item.id)) ||
      leases.find((l) => Array.isArray(l.callsigns) && l.callsigns.includes(item.callsign)) ||
      leases.find((l) => typeof l.label === 'string' && l.label.startsWith(`${item.callsign} (`)) ||
      null
    );
  }
  return (
    leases.find((l) => Array.isArray(l.unitIds) && l.unitIds.includes(item.id)) ||
    leases.find((l) => Array.isArray(l.callsigns) && l.callsigns.includes(item.callsign)) ||
    leases.find((l) => typeof l.label === 'string' && l.label.startsWith(`${item.callsign} (`)) ||
    null
  );
}

function getLifecycleBarGradient(age, frontlineLimit, retireLimit) {
  const ratio = age / retireLimit;
  if (age >= retireLimit || ratio >= 0.95) {
    return 'bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500';
  }
  if (age >= frontlineLimit || ratio >= 0.72) {
    return 'bg-gradient-to-r from-emerald-500 via-amber-400 to-orange-500';
  }
  if (ratio >= 0.45) {
    return 'bg-gradient-to-r from-emerald-500 to-amber-400';
  }
  return 'bg-gradient-to-r from-emerald-500 to-emerald-400';
}

const TYPE_FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'engine', label: 'Engines / Pumpers' },
  { id: 'aerial', label: 'Aerials / Towers' },
  { id: 'heavy-rescue', label: 'Heavy Rescues' },
  { id: 'tanker', label: 'Tankers / Tenders' },
  { id: 'hazmat', label: 'HazMat / Command' },
  { id: 'brush', label: 'Brush / Wildland' },
  { id: 'command-suv', label: 'Battalion SUVs' },
  { id: 'ambulance', label: 'Ambulances' }
];

export default function FleetTimelineView({
  fleet,
  buildQueue,
  stations,
  leases,
  retiredFleet = [],
  hallOfFameLegends = [],
  onToggleHallOfFame,
  monthIndex,
  currentYear,
  onSelectUnit,
  onPlanReplacement
}) {
  // Active & Incoming Timeline Filters
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stationFilter, setStationFilter] = useState('all');
  const [sortBy, setSortBy] = useState('oldest');

  // Retired Archive Filters
  const [retTypeFilter, setRetTypeFilter] = useState('all');
  const [retDispFilter, setRetDispFilter] = useState('all');
  const [retSortBy, setRetSortBy] = useState('recent');

  const stationById = useMemo(() => {
    const map = {};
    stations.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [stations]);

  // Summary Strip Metrics
  const summary = useMemo(() => {
    const frontlineCount = fleet.filter((u) => u.role === 'Frontline').length;
    const reserveCount = fleet.filter((u) => u.role === 'Reserve').length;
    const inShopCount = fleet.filter((u) => u.status === 'In Shop').length;
    const pendingQueueCount = fleet.filter((u) => u.status === 'Pending Repair').length;
    const onLoanCount = fleet.filter((u) => u.status === 'On Loan').length;
    const coldDonorCount = fleet.filter(
      (u) => u.status === 'Cold Storage' || u.status === 'Recommissioning' || u.status === 'Parts Donor'
    ).length;
    const outOfServiceCount = inShopCount + pendingQueueCount + onLoanCount;

    const minBuildMonths =
      buildQueue.length > 0 ? Math.min(...buildQueue.map((b) => b.monthsRemaining || 1)) : null;
    const soonestDelivery =
      minBuildMonths !== null ? formatFutureMonth(monthIndex, minBuildMonths) : null;

    const replacementWatchCount = fleet.filter((u) => {
      if (u.role !== 'Frontline') return false;
      const age = Math.max(0, currentYear - u.year);
      const { frontline } = getNfpaLimits(u.category);
      return age >= frontline;
    }).length;

    return {
      totalOwned: fleet.length,
      frontlineCount,
      reserveCount,
      inShopCount,
      pendingQueueCount,
      onLoanCount,
      coldDonorCount,
      outOfServiceCount,
      onOrderCount: buildQueue.length,
      soonestDelivery,
      replacementWatchCount
    };
  }, [fleet, buildQueue, monthIndex, currentYear]);

  // Categories & specific units currently covered by an incoming order in buildQueue
  const queuedCategoryGroups = useMemo(() => {
    const set = new Set();
    buildQueue.forEach((b) => set.add(getApparatusTypeGroup(b.category)));
    return set;
  }, [buildQueue]);

  const replacementOrderByUnitId = useMemo(() => {
    const map = {};
    buildQueue.forEach((b) => {
      if (b.replacesUnitId) map[b.replacesUnitId] = b;
    });
    return map;
  }, [buildQueue]);

  // Build unified normalized rows (Owned Fleet + Factory Build Queue)
  const timelineRows = useMemo(() => {
    const ownedRows = fleet.map((u) => {
      const age = Math.max(0, currentYear - u.year);
      const { frontline: frontlineLimit, retire: retireLimit } = getNfpaLimits(u.category);
      const group = getApparatusTypeGroup(u.category);
      const runs = estimateUnitRunsFallback(u, currentYear);
      const lease = findLeaseForItem({ ...u, isOrder: false }, leases);

      const incomingReplacement = replacementOrderByUnitId[u.id] || null;
      const needsPlanReplacement =
        u.role === 'Frontline' &&
        (age >= frontlineLimit || age >= retireLimit - 3) &&
        !incomingReplacement &&
        !queuedCategoryGroups.has(group);

      const etaMonths =
        u.status === 'In Shop'
          ? u.repairMonths || 1
          : u.status === 'Pending Repair'
          ? (u.repairMonths || 1) + 0.5
          : u.status === 'Recommissioning'
          ? u.recommissionMonths || 1
          : u.status === 'Parts Donor'
          ? u.donorMonths || 1
          : u.status === 'On Loan'
          ? u.loanMonths || 1
          : 9999;

      return {
        isOrder: false,
        id: u.id,
        unit: u,
        callsign: u.callsign,
        year: u.year,
        age,
        frontlineLimit,
        retireLimit,
        brand: u.brand,
        model: u.model,
        category: u.category,
        typeGroup: group,
        stationId: u.stationId,
        stationShort: stationById[u.stationId]?.isReserveLot
          ? 'The Yard'
          : (stationById[u.stationId]?.name || 'Station').split('—')[0].trim(),
        role: u.role,
        status: u.status,
        condition: u.condition,
        runs,
        refurbished: Boolean(u.refurbished),
        repairMonths: u.repairMonths || 0,
        repairTotalMonths: u.repairTotalMonths || u.repairMonths || 1,
        shopLocation: u.shopLocation || null,
        shopBayIndex: u.shopBayIndex || null,
        breakdownTitle: u.breakdownTitle || null,
        recommissionMonths: u.recommissionMonths || 0,
        donorMonths: u.donorMonths || 0,
        donorTotalMonths: u.donorTotalMonths || 2,
        loanMonths: u.loanMonths || 0,
        loanedTo: u.loanedTo || null,
        etaMonths,
        lease,
        incomingReplacement,
        needsPlanReplacement
      };
    });

    const orderRows = buildQueue.map((ord) => {
      const group = getApparatusTypeGroup(ord.category);
      const lease = findLeaseForItem({ ...ord, isOrder: true }, leases);
      const totalM = Math.max(1, ord.totalMonths || 1);
      const remM = Math.max(1, ord.monthsRemaining || 1);
      const pctDone = Math.max(5, Math.min(98, Math.round(((totalM - remM) / totalM) * 100)));
      const estDelivery = formatFutureMonth(monthIndex, remM);

      const effStationId = getEffectiveOrderStationId(ord, fleet);

      return {
        isOrder: true,
        id: ord.id,
        order: ord,
        callsign: ord.callsign,
        year: currentYear + Math.floor(((monthIndex % 12) + remM) / 12),
        age: -1,
        brand: ord.brand,
        model: ord.model,
        category: ord.category,
        typeGroup: group,
        stationId: effStationId,
        stationShort: stationById[effStationId]?.isReserveLot
          ? 'The Yard'
          : (stationById[effStationId]?.name || 'Station').split('—')[0].trim(),
        role: 'On Order',
        status: 'On Order',
        condition: 100,
        runs: 0,
        refurbished: false,
        totalMonths: totalM,
        monthsRemaining: remM,
        pctDone,
        estDelivery,
        etaMonths: remM,
        lease,
        needsPlanReplacement: false
      };
    });

    let rows = [...ownedRows, ...orderRows];

    // Apply Filters
    if (typeFilter !== 'all') {
      rows = rows.filter((r) => r.typeGroup === typeFilter);
    }
    if (statusFilter !== 'all') {
      if (statusFilter === 'frontline') rows = rows.filter((r) => !r.isOrder && r.role === 'Frontline');
      else if (statusFilter === 'reserve') rows = rows.filter((r) => !r.isOrder && r.role === 'Reserve');
      else if (statusFilter === 'in-shop') rows = rows.filter((r) => !r.isOrder && r.status === 'In Shop');
      else if (statusFilter === 'pending-queue') rows = rows.filter((r) => !r.isOrder && r.status === 'Pending Repair');
      else if (statusFilter === 'cold-storage')
        rows = rows.filter((r) => !r.isOrder && (r.status === 'Cold Storage' || r.status === 'Recommissioning'));
      else if (statusFilter === 'parts-donor') rows = rows.filter((r) => !r.isOrder && r.status === 'Parts Donor');
      else if (statusFilter === 'on-loan') rows = rows.filter((r) => !r.isOrder && r.status === 'On Loan');
      else if (statusFilter === 'on-order') rows = rows.filter((r) => r.isOrder);
    }
    if (stationFilter !== 'all') {
      rows = rows.filter((r) => r.stationId === stationFilter);
    }

    // Apply Sort
    rows.sort((a, b) => {
      if (sortBy === 'oldest') {
        if (a.isOrder !== b.isOrder) return a.isOrder ? 1 : -1;
        return a.year - b.year || b.runs - a.runs;
      }
      if (sortBy === 'newest') {
        if (a.isOrder !== b.isOrder) return a.isOrder ? -1 : 1;
        return b.year - a.year || a.runs - b.runs;
      }
      if (sortBy === 'condition') {
        if (a.isOrder !== b.isOrder) return a.isOrder ? 1 : -1;
        return a.condition - b.condition || a.year - b.year;
      }
      if (sortBy === 'eta') {
        if (a.etaMonths !== b.etaMonths) return a.etaMonths - b.etaMonths;
        return a.year - b.year;
      }
      if (sortBy === 'station') {
        const stCmp = (a.stationId || '').localeCompare(b.stationId || '');
        if (stCmp !== 0) return stCmp;
        return a.callsign.localeCompare(b.callsign);
      }
      if (sortBy === 'runs') {
        if (a.isOrder !== b.isOrder) return a.isOrder ? 1 : -1;
        return b.runs - a.runs;
      }
      return 0;
    });

    return rows;
  }, [
    fleet,
    buildQueue,
    leases,
    currentYear,
    monthIndex,
    stationById,
    queuedCategoryGroups,
    replacementOrderByUnitId,
    typeFilter,
    statusFilter,
    stationFilter,
    sortBy
  ]);

  // Filtered & Sorted Retired Archive
  const filteredRetired = useMemo(() => {
    let list = [...retiredFleet];
    if (retTypeFilter !== 'all') {
      list = list.filter((r) => getApparatusTypeGroup(r.category) === retTypeFilter);
    }
    if (retDispFilter !== 'all') {
      list = list.filter((r) => r.disposition === retDispFilter);
    }
    list.sort((a, b) => {
      if (retSortBy === 'recent') return (b.retiredMonthIndex ?? 0) - (a.retiredMonthIndex ?? 0);
      if (retSortBy === 'oldest') return (a.year || 0) - (b.year || 0);
      if (retSortBy === 'runs') return (b.finalRuns || 0) - (a.finalRuns || 0);
      return 0;
    });
    return list;
  }, [retiredFleet, retTypeFilter, retDispFilter, retSortBy]);

  const totalRetiredProceeds = useMemo(
    () => retiredFleet.reduce((sum, r) => sum + (r.proceeds || 0), 0),
    [retiredFleet]
  );

  return (
    <div className="space-y-5">
      {/* 1. AT-A-GLANCE 4-CARD SUMMARY STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
          <span className="text-[10px] uppercase text-slate-400 font-bold">Total Active Fleet</span>
          <div className="text-lg font-extrabold text-white mt-0.5">{summary.totalOwned} Rigs</div>
          <span className="text-[11px] text-slate-400">
            {summary.frontlineCount} Frontline • {summary.reserveCount} Reserve
          </span>
        </div>

        <div
          className={`rounded-xl p-3 border ${
            summary.outOfServiceCount > 0
              ? 'bg-amber-950/30 border-amber-500/55'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <span className="text-[10px] uppercase text-slate-400 font-bold">Shop / Queue / Loan</span>
          <div
            className={`text-lg font-extrabold mt-0.5 ${
              summary.outOfServiceCount > 0 ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {summary.outOfServiceCount} Out
          </div>
          <span className="text-[11px] text-slate-400">
            {summary.inShopCount} Shop • {summary.pendingQueueCount} Queued • {summary.onLoanCount} Loan
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
          <span className="text-[10px] uppercase text-slate-400 font-bold">On Order (Factory Queue)</span>
          <div className="text-lg font-extrabold text-cyan-300 mt-0.5">{summary.onOrderCount} Builds</div>
          <span className="text-[11px] text-slate-400">
            {summary.soonestDelivery ? `Next: ${summary.soonestDelivery}` : 'No active builds'}
          </span>
        </div>

        <div
          className={`rounded-xl p-3 border ${
            summary.replacementWatchCount > 0
              ? 'bg-rose-950/25 border-rose-500/45'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <span className="text-[10px] uppercase text-slate-400 font-bold">Replacement Watch</span>
          <div
            className={`text-lg font-extrabold mt-0.5 ${
              summary.replacementWatchCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {summary.replacementWatchCount} Rigs
          </div>
          <span className="text-[11px] text-slate-400">Fire 15+y • Medic 7+y</span>
        </div>
      </div>

      {/* 2. ACTIVE & INCOMING FLEET TIMELINE */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-md">
        {/* Filter & Sort Toolbar */}
        <div className="p-3.5 sm:p-4 bg-slate-800/60 border-b border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Master Fleet Lifecycle & Delivery Timeline ({timelineRows.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                NFPA service-life progress, return ETAs, incoming factory builds, lease payoffs, and replacement alerts.
              </p>
            </div>
            {(typeFilter !== 'all' || statusFilter !== 'all' || stationFilter !== 'all') && (
              <button
                onClick={() => {
                  setTypeFilter('all');
                  setStatusFilter('all');
                  setStationFilter('all');
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-300 cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Type Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {TYPE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setTypeFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                  typeFilter === opt.id
                    ? 'bg-red-600 border-red-400 text-white'
                    : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Status, Station & Sort Selects */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by Status"
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              <option value="all">Status: All Active & On Order</option>
              <option value="frontline">Status: Frontline</option>
              <option value="reserve">Status: Reserve</option>
              <option value="in-shop">Status: Maintenance Bay / Dealer</option>
              <option value="pending-queue">Status: Pending Repair Queue</option>
              <option value="cold-storage">Status: Cold Storage / Recomm.</option>
              <option value="parts-donor">Status: Parts Donor</option>
              <option value="on-loan">Status: On Loan</option>
              <option value="on-order">Status: On Order (Undelivered)</option>
            </select>

            <select
              value={stationFilter}
              onChange={(e) => setStationFilter(e.target.value)}
              aria-label="Filter by Station"
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              <option value="all">Station: All Facilities</option>
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.isReserveLot ? 'The Yard — Maintenance & Reserve' : st.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort Fleet Timeline"
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              <option value="oldest">Sort: Oldest First</option>
              <option value="newest">Sort: Newest First</option>
              <option value="condition">Sort: Worst Condition</option>
              <option value="eta">Sort: Delivery / Return ETA</option>
              <option value="station">Sort: Station</option>
              <option value="runs">Sort: Lifetime Runs</option>
            </select>
          </div>
        </div>

        {/* Timeline Rows */}
        <div className="divide-y divide-slate-800/80">
          {timelineRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No apparatus or factory builds match your current filters.
            </div>
          ) : (
            timelineRows.map((row) => {
              const leasePerRig = row.lease
                ? (row.lease.unitCount || 1) > 1
                  ? `Lease: ${row.lease.yearsLeft} yrs left • ~${fmtShortMoney(
                      Math.round(row.lease.annualPayment / row.lease.unitCount)
                    )}/yr ea`
                  : `Lease: ${row.lease.yearsLeft} yrs left • ${fmtShortMoney(row.lease.annualPayment)}/yr`
                : null;

              return (
                <div
                  key={`${row.isOrder ? 'ord' : 'u'}-${row.id}`}
                  onClick={() => {
                    if (!row.isOrder) onSelectUnit(row.id);
                  }}
                  className={`p-3.5 sm:px-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center transition ${
                    row.isOrder
                      ? 'bg-cyan-950/10'
                      : 'hover:bg-slate-800/45 cursor-pointer'
                  }`}
                >
                  {/* LEFT COLUMN: Identity, Badges & Inspect Button */}
                  <div className="lg:col-span-5 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-extrabold text-white">{row.callsign}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          row.isOrder
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                            : row.role === 'Frontline'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {row.isOrder ? 'On Order' : row.role}
                      </span>
                      {!row.isOrder && row.status !== 'Active' && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-bold border ${
                            row.status === 'On Loan'
                              ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                              : row.status === 'Cold Storage'
                              ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                              : row.status === 'Parts Donor'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                              : row.status === 'Pending Repair'
                              ? 'bg-rose-500/20 text-rose-200 border-rose-500/45'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {row.status === 'On Loan'
                            ? `On Loan (${row.loanMonths}m)`
                            : row.status === 'Cold Storage'
                            ? 'Cold Storage'
                            : row.status === 'Recommissioning'
                            ? `Recomm. (${row.recommissionMonths}m)`
                            : row.status === 'Parts Donor'
                            ? `Parts Donor (${row.donorMonths}m)`
                            : row.status === 'Pending Repair'
                            ? 'Pending Queue'
                            : row.shopLocation === 'yard-bay'
                            ? `Yard Bay ${row.shopBayIndex || 1} (${row.repairMonths}m)`
                            : `Dealer (${row.repairMonths}m)`}
                        </span>
                      )}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300 font-semibold">
                        {row.stationShort}
                      </span>
                      {row.refurbished && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">
                          Refurbed
                        </span>
                      )}
                      {row.isOrder && row.order.replacesCallsign && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-bold">
                          Replacing {row.order.replacesCallsign} →{' '}
                          {row.order.replaceDisposition === 'auction' ? 'Auction' : 'Reserve'}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400">
                      {row.isOrder ? 'Factory Build' : row.year} • {row.brand} {row.model}
                    </div>

                    {/* Planning Badges + Explicit Inspect / Shop Button */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {!row.isOrder && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectUnit(row.id);
                          }}
                          className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-slate-100 flex items-center gap-1 cursor-pointer transition"
                        >
                          <Icons.Wrench className="w-3 h-3 text-sky-400" />
                          <span>Inspect / Shop</span>
                        </button>
                      )}

                      {leasePerRig && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] font-mono font-bold text-amber-300">
                          {leasePerRig}
                        </span>
                      )}

                      {row.incomingReplacement && (
                        <span className="px-2 py-0.5 rounded-md bg-cyan-950/60 border border-cyan-500/45 text-[10px] font-bold text-cyan-200">
                          Replacement Ordered ({row.incomingReplacement.monthsRemaining}m)
                        </span>
                      )}

                      {row.needsPlanReplacement && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlanReplacement(row.category, row.id);
                          }}
                          title="Open Procurement Spec Builder targeting this apparatus for replacement"
                          className="px-2 py-0.5 rounded-md bg-rose-950/70 hover:bg-rose-800 border border-rose-500/50 text-[10px] font-extrabold text-rose-200 flex items-center gap-1 cursor-pointer transition"
                        >
                          <Icons.Alert className="w-3 h-3 text-rose-400" />
                          <span>Plan Replacement →</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Visual Lifecycle / Return Countdown / Build Progress Bar */}
                  <div className="lg:col-span-7 space-y-1.5">
                    {row.isOrder ? (
                      /* C. Undelivered Factory Order — Dashed Cyan Build Progress Bar */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-cyan-300">
                            In Build: {row.monthsRemaining}m left ({row.pctDone}%)
                          </span>
                          <span className="text-slate-300 font-semibold">
                            Est. Delivery: <strong className="text-white">{row.estDelivery}</strong> → {row.stationShort}
                          </span>
                        </div>
                        <div className="relative h-3.5 rounded-full bg-slate-950 border border-dashed border-cyan-500/60 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-600 to-sky-400 rounded-full transition-all"
                            style={{ width: `${row.pctDone}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                          <span>Contract: {fmtMoney(row.order.totalCost)}</span>
                          <span>{row.order.paymentType}</span>
                        </div>
                      </>
                    ) : row.status === 'In Shop' ? (
                      /* B1. In Shop (Yard Bay or OEM Dealer) — Amber Return Countdown Bar */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-extrabold text-amber-300">
                            {row.shopLocation === 'yard-bay'
                              ? `The Yard Bay ${row.shopBayIndex || 1}`
                              : row.shopLocation === 'offsite-upfitter'
                              ? 'Regional Body Shop'
                              : `${row.brand} OEM Dealer`}{' '}
                            — {row.repairMonths}m left • {row.breakdownTitle || 'Maintenance'}
                          </span>
                          <span className="text-slate-400 font-mono">
                            Est. Return: {formatFutureMonth(monthIndex, row.repairMonths)}
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-950 border border-amber-500/50 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-600 to-amber-400"
                            style={{
                              width: `${Math.max(
                                15,
                                Math.min(
                                  92,
                                  Math.round(
                                    (((row.repairTotalMonths || 1) - row.repairMonths + 0.5) /
                                      Math.max(1, row.repairTotalMonths || 1)) *
                                      100
                                  )
                                )
                              )}%`
                            }}
                          />
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                          <span>
                            Age: <strong className="text-slate-200">{row.age} yrs</strong> ({row.frontlineLimit}y frontline / {row.retireLimit}y max)
                          </span>
                          <span>
                            <strong className={getConditionColor(row.condition)}>{Math.round(row.condition)}% Cond</strong> •{' '}
                            <strong className="text-slate-200">{row.runs.toLocaleString()}</strong> lifetime runs
                          </span>
                        </div>
                      </>
                    ) : row.status === 'Pending Repair' ? (
                      /* B1b. Pending Repair Queue */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-extrabold text-rose-300">
                            Pending Repair Queue ({row.repairMonths}m needed) • {row.breakdownTitle || 'Awaiting Bay Triage'}
                          </span>
                          <span className="text-rose-200/80 font-mono">Awaiting Yard Triage</span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-950 border border-dashed border-rose-500/60 overflow-hidden">
                          <div className="h-full bg-rose-500/40 w-1/4" />
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                          <span>Out of service — assign to Yard Bay, Swap to Lift, or Outsource to Dealer</span>
                          <span>
                            <strong className={getConditionColor(row.condition)}>{Math.round(row.condition)}% Cond</strong>
                          </span>
                        </div>
                      </>
                    ) : row.status === 'Cold Storage' || row.status === 'Recommissioning' ? (
                      /* B1c. Cold Storage / Recommissioning */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span
                            className={`font-extrabold ${
                              row.status === 'Recommissioning' ? 'text-amber-300' : 'text-cyan-300'
                            }`}
                          >
                            {row.status === 'Recommissioning'
                              ? `Recommissioning from Cold Storage — ${row.recommissionMonths}m left`
                              : 'Cold Storage (Mothballed at The Yard) — $0/mo PM'}
                          </span>
                          <span className="text-slate-400 font-mono">
                            {row.status === 'Recommissioning'
                              ? `Ready: ${formatFutureMonth(monthIndex, row.recommissionMonths)}`
                              : '0 Wear • Non-Responding'}
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-950 border border-cyan-500/45 overflow-hidden">
                          <div
                            className={`h-full ${
                              row.status === 'Recommissioning'
                                ? 'bg-gradient-to-r from-cyan-500 to-amber-400 w-1/2'
                                : 'bg-cyan-700/50 w-full'
                            }`}
                          />
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                          <span>
                            Age: <strong className="text-slate-200">{row.age} yrs</strong> • Condition:{' '}
                            <strong className={getConditionColor(row.condition)}>{Math.round(row.condition)}%</strong>
                          </span>
                          <span>
                            <strong className="text-slate-200">{row.runs.toLocaleString()}</strong> lifetime runs
                          </span>
                        </div>
                      </>
                    ) : row.status === 'Parts Donor' ? (
                      /* B1d. Irreversible Parts Donor Strip Countdown */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-extrabold text-rose-300">
                            Parts Donor (Irreversible) — {row.donorMonths}m left • Yields +1 {row.brand} Donor Kit
                          </span>
                          <span className="text-slate-400 font-mono">
                            Completes: {formatFutureMonth(monthIndex, row.donorMonths)}
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-950 border border-rose-500/55 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-rose-600 to-orange-400"
                            style={{
                              width: `${Math.round(
                                (((row.donorTotalMonths || 2) - row.donorMonths + 0.5) /
                                  (row.donorTotalMonths || 2)) *
                                  100
                              )}%`
                            }}
                          />
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                          <span>Hull automatically scrapped on completion; stall freed</span>
                          <span>
                            <strong className="text-slate-200">{row.runs.toLocaleString()}</strong> lifetime runs
                          </span>
                        </div>
                      </>
                    ) : row.status === 'On Loan' ? (
                      /* B2. On Loan — Indigo/Purple Return Countdown Bar */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-extrabold text-indigo-300">
                            Loaned to {row.loanedTo || 'Neighboring Dept'} — {row.loanMonths}m left
                          </span>
                          <span className="text-slate-400 font-mono">
                            Est. Return: {formatFutureMonth(monthIndex, row.loanMonths)}
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-950 border border-indigo-500/55 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-600 to-purple-400"
                            style={{ width: `${Math.max(25, Math.round(((3 - row.loanMonths) / 3) * 100) || 33)}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                          <span>
                            Age: <strong className="text-slate-200">{row.age} yrs</strong> ({row.frontlineLimit}y frontline / {row.retireLimit}y max)
                          </span>
                          <span>
                            <strong className={getConditionColor(row.condition)}>{Math.round(row.condition)}% Cond</strong> •{' '}
                            <strong className="text-slate-200">{row.runs.toLocaleString()}</strong> lifetime runs
                          </span>
                        </div>
                      </>
                    ) : (
                      /* A. Active Owned Truck — NFPA Lifecycle Bar */
                      (() => {
                        const pct = Math.max(4, Math.min(100, Math.round((row.age / row.retireLimit) * 100)));
                        const frontlineTickPct = Math.round((row.frontlineLimit / row.retireLimit) * 100);
                        const overRetire = row.age > row.retireLimit;
                        return (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                              <span className="text-slate-300 font-semibold">
                                Age:{' '}
                                <strong className={row.age >= row.frontlineLimit ? 'text-rose-400' : 'text-white'}>
                                  {row.age} yrs
                                </strong>
                                {overRetire && (
                                  <span className="ml-1 text-[10px] text-rose-400 font-extrabold">
                                    (+{row.age - row.retireLimit}y past NFPA max)
                                  </span>
                                )}
                              </span>
                              <span className="text-slate-400">
                                <strong className={getConditionColor(row.condition)}>{Math.round(row.condition)}% Cond</strong> •{' '}
                                <strong className="text-slate-200">{row.runs.toLocaleString()}</strong> runs
                              </span>
                            </div>

                            <div className="relative h-3.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${getLifecycleBarGradient(
                                  row.age,
                                  row.frontlineLimit,
                                  row.retireLimit
                                )}`}
                                style={{ width: `${pct}%` }}
                              />
                              {/* NFPA Frontline Limit Tick Mark (15y Fire / 7y Medic) */}
                              <div
                                title={`NFPA Frontline Limit (${row.frontlineLimit} yrs)`}
                                className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                                style={{ left: `${frontlineTickPct}%` }}
                              />
                              {/* NFPA Retirement Tick Mark (20y Fire / 10y Medic) */}
                              <div
                                title={`NFPA Retirement (${row.retireLimit} yrs)`}
                                className="absolute top-0 bottom-0 right-0 w-0.5 bg-rose-300/90"
                              />
                            </div>

                            <div className="relative flex justify-between text-[10px] text-slate-500 font-mono">
                              <span>0y</span>
                              <span
                                className="absolute -translate-x-1/2 text-slate-300"
                                style={{ left: `${frontlineTickPct}%` }}
                              >
                                {row.frontlineLimit}y Frontline
                              </span>
                              <span className="text-rose-300/90">{row.retireLimit}y Retire</span>
                            </div>
                          </>
                        );
                      })()
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 3. RETIRED & DECOMMISSIONED FLEET ARCHIVE */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Landmark className="w-4 h-4 text-slate-400" />
              <span>Retired & Decommissioned Fleet ({retiredFleet.length})</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Permanent archive of apparatus auctioned, sold via Direct Buyout, or condemned in service.
            </p>
          </div>
          {retiredFleet.length > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-mono font-bold">
              Total Proceeds: {fmtMoney(totalRetiredProceeds)}
            </span>
          )}
        </div>

        {retiredFleet.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-500">
            No apparatus have been retired, sold, or condemned yet.
          </div>
        ) : (
          <>
            {/* Retired Section Filters & Sorting */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <select
                value={retTypeFilter}
                onChange={(e) => setRetTypeFilter(e.target.value)}
                aria-label="Filter Retired by Apparatus Type"
                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
              >
                {TYPE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    Type: {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={retDispFilter}
                onChange={(e) => setRetDispFilter(e.target.value)}
                aria-label="Filter Retired by Disposition"
                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
              >
                <option value="all">Disposition: All</option>
                <option value="Auctioned">Disposition: Auctioned</option>
                <option value="Direct Buyout">Disposition: Direct Buyout</option>
                <option value="Parts Donor">Disposition: Parts Donor</option>
                <option value="Condemned">Disposition: Condemned</option>
              </select>

              <select
                value={retSortBy}
                onChange={(e) => setRetSortBy(e.target.value)}
                aria-label="Sort Retired Fleet"
                className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
              >
                <option value="recent">Sort: Most Recent</option>
                <option value="oldest">Sort: Oldest Model Year</option>
                <option value="runs">Sort: Most Lifetime Runs</option>
              </select>
            </div>

            {filteredRetired.length === 0 ? (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-500">
                No retired apparatus match these filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {filteredRetired.map((r) => {
                  const legendKey = `${r.id}-${r.retiredMonthIndex ?? 0}`;
                  const isInducted = hallOfFameLegends.some(
                    (l) => l.key === legendKey || l.retiredId === r.id
                  );
                  return (
                  <div
                    key={`ret-${r.id}-${r.retiredMonthIndex}`}
                    className={`bg-slate-950 border rounded-xl p-3.5 flex flex-col justify-between gap-2 ${
                      isInducted ? 'border-amber-500/50' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-white">{r.callsign}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                              r.disposition === 'Direct Buyout'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                                : r.disposition === 'Parts Donor'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : r.disposition === 'Condemned'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {r.disposition}
                          </span>
                          {r.refurbished && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                              Refurbed
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {r.year} {r.brand} {r.model}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-extrabold text-emerald-400">
                          +{fmtMoney(r.proceeds)}
                        </div>
                        <div className="text-[10px] text-slate-400">{r.retiredDate}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                      <span>
                        {Math.round((r.finalMileage || 0) / 1000)}k mi •{' '}
                        <strong className="text-slate-200">{(r.finalRuns || 0).toLocaleString()}</strong> runs •{' '}
                        {Math.round(r.finalCondition || 0)}% cond
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-300 font-medium truncate max-w-[180px]">
                          {r.buyerOrReason}
                        </span>
                        {onToggleHallOfFame && (
                          <button
                            onClick={() => onToggleHallOfFame(r)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border cursor-pointer transition shrink-0 ${
                              isInducted
                                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 hover:bg-amber-500/30'
                                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            {isInducted ? '★ Hall of Fame' : '☆ Induct Legend'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

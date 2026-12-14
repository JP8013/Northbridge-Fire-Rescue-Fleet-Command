import React, { useEffect, useMemo, useState } from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import { Icons } from './Icons.jsx';
import { fmtMoney, fmtShortMoney, getConditionColor, isAerial, isCommandSuv } from '../utils/format.js';
import {
  checkReplacementTargetCompatibility,
  getApparatusTypeGroup,
  getNextAvailableCallsign,
  getSalvageValue,
  getStationOccupancy,
  validatePurchaseAssignments
} from '../utils/fleet.js';

export default function PurchaseAssignmentModal({
  request,
  fleet,
  buildQueue,
  stations,
  capitalFund,
  currentYear,
  livery,
  emsLivery,
  onClose,
  onConfirm
}) {
  const [assignments, setAssignments] = useState([]);

  const isOpen = Boolean(request);
  const isMarket = request?.kind === 'market';
  const category = isMarket ? request?.listing?.category : request?.selectedModel?.category;
  const quantity = isMarket ? 1 : Math.max(1, request?.quantity || 1);
  const isImmediate = isMarket && (request?.listing?.deliveryMonths || 0) === 0;
  const deliveryMonths = isMarket
    ? request?.listing?.deliveryMonths || 0
    : request?.builderQuote?.totalBuildMonths || 0;

  const targetGroup = category ? getApparatusTypeGroup(category) : 'engine';

  // Sort fleet candidates: matching type group first, then compatible first, then Frontline, then oldest
  const sortedFleetCandidates = useMemo(() => {
    if (!category) return [];
    return [...fleet]
      .map((u) => {
        const compat = checkReplacementTargetCompatibility({
          targetUnit: u,
          newCategory: category,
          stations,
          fleet,
          buildQueue
        });
        const sameType = getApparatusTypeGroup(u.category) === targetGroup;
        return { unit: u, compat, sameType };
      })
      .sort((a, b) => {
        if (a.compat.ok !== b.compat.ok) return a.compat.ok ? -1 : 1;
        if (a.sameType !== b.sameType) return a.sameType ? -1 : 1;
        if (a.unit.role !== b.unit.role) return a.unit.role === 'Frontline' ? -1 : 1;
        return a.unit.year - b.unit.year;
      });
  }, [fleet, category, targetGroup, stations, buildQueue]);

  const reserveLot = useMemo(() => stations.find((s) => s.isReserveLot) || null, [stations]);
  const reserveLotOcc = useMemo(
    () => (reserveLot ? getStationOccupancy({ st: reserveLot, fleet, buildQueue, includeQueue: true }) : null),
    [reserveLot, fleet, buildQueue]
  );

  // Initialize assignments whenever a new request opens
  useEffect(() => {
    if (!request || !category) {
      setAssignments([]);
      return;
    }

    const preferredId = request.preferredReplaceUnitId || null;
    const preferredCandidate = preferredId
      ? sortedFleetCandidates.find((c) => c.unit.id === preferredId && c.compat.ok)
      : null;

    // Pick best open station for Add mode
    const findOpenStationId = (extraCounts) => {
      if (isCommandSuv(category)) {
        return stations[0]?.id || 'st1';
      }
      for (const st of stations) {
        const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
        const usedExtra = extraCounts[st.id] || 0;
        const aerialOk = !isAerial(category) || st.isReserveLot || occ.openAerialBays - usedExtra > 0;
        if (occ.openBays - usedExtra > 0 && aerialOk) {
          return st.id;
        }
      }
      return reserveLot?.id || stations[0]?.id || 'st4';
    };

    const usedAddCallsigns = [];
    const extraStationCounts = {};
    const initial = [];

    for (let i = 0; i < quantity; i++) {
      if (i === 0 && preferredCandidate) {
        const target = preferredCandidate.unit;
        const canMoveReserve = !isImmediate || (reserveLotOcc && reserveLotOcc.openBays > 0);
        initial.push({
          mode: 'replace',
          targetUnitId: target.id,
          oldDisposition: canMoveReserve ? 'reserve' : 'auction',
          stationId: target.stationId,
          callsign: target.callsign
        });
        usedAddCallsigns.push(target.callsign);
      } else {
        const stId = findOpenStationId(extraStationCounts);
        extraStationCounts[stId] = (extraStationCounts[stId] || 0) + 1;
        const nextCs = getNextAvailableCallsign(category, fleet, buildQueue, usedAddCallsigns);
        usedAddCallsigns.push(nextCs);
        initial.push({
          mode: 'add',
          targetUnitId: '',
          oldDisposition: 'reserve',
          stationId: stId,
          callsign: nextCs
        });
      }
    }

    setAssignments(initial);
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps

  const validation = useMemo(() => {
    if (!category || assignments.length === 0) {
      return { ok: false, reason: 'Configure assignment.', unitErrors: [] };
    }
    return validatePurchaseAssignments({
      assignments,
      category,
      stations,
      fleet,
      buildQueue,
      isImmediate
    });
  }, [assignments, category, stations, fleet, buildQueue, isImmediate]);

  if (!isOpen || !request) return null;

  const upfrontCost = isMarket
    ? request.listing.price
    : request.builderPayment === 'lease'
    ? request.builderQuote.downPayment
    : request.builderQuote.totalCost;
  const totalContractCost = isMarket ? request.listing.price : request.builderQuote.totalCost;
  const canAfford = capitalFund >= upfrontCost;

  const immediateAuctionProceeds = isImmediate
    ? assignments.reduce((sum, slot) => {
        if (slot.mode === 'replace' && slot.oldDisposition === 'auction' && slot.targetUnitId) {
          const u = fleet.find((x) => x.id === slot.targetUnitId);
          if (u) return sum + getSalvageValue(u, currentYear);
        }
        return sum;
      }, 0)
    : 0;

  const previewTitle = isMarket
    ? `${request.listing.year} ${request.listing.brand} ${request.listing.model}`
    : `${quantity > 1 ? `${quantity}x ` : ''}${request.selectedModel.brand} ${request.selectedModel.model}`;

  const previewLivery = isMarket
    ? {
        ...(category === 'ambulance' ? emsLivery || livery : livery),
        ...request.listing.sellerLivery,
        cadGrid: livery.cadGrid
      }
    : category === 'ambulance'
    ? emsLivery || livery
    : livery;

  const pickBestTargetForSlot = (slotIdx, currentAssignments) => {
    const takenIds = new Set(
      currentAssignments
        .filter((_, idx) => idx !== slotIdx)
        .filter((s) => s.mode === 'replace' && s.targetUnitId)
        .map((s) => s.targetUnitId)
    );
    const match = sortedFleetCandidates.find((c) => c.compat.ok && !takenIds.has(c.unit.id));
    return match ? match.unit : null;
  };

  const handleSwitchMode = (idx, nextMode) => {
    setAssignments((prev) => {
      const next = [...prev];
      const cur = next[idx];
      if (!cur || cur.mode === nextMode) return prev;

      if (nextMode === 'replace') {
        const picked = pickBestTargetForSlot(idx, prev);
        const canReserveNow = !isImmediate || (reserveLotOcc && reserveLotOcc.openBays > 0);
        next[idx] = {
          ...cur,
          mode: 'replace',
          targetUnitId: picked ? picked.id : '',
          stationId: picked ? picked.stationId : cur.stationId,
          oldDisposition: canReserveNow ? 'reserve' : 'auction',
          callsign: picked ? picked.callsign : cur.callsign
        };
      } else {
        const otherCallsigns = prev
          .filter((_, i) => i !== idx)
          .map((s) => s.callsign)
          .filter(Boolean);
        const freshCs = getNextAvailableCallsign(category, fleet, buildQueue, otherCallsigns);
        // Pick an open station if current station is full
        let bestStation = cur.stationId;
        const curSt = stations.find((s) => s.id === bestStation);
        const curOcc = curSt ? getStationOccupancy({ st: curSt, fleet, buildQueue, includeQueue: true }) : null;
        if (!curOcc || curOcc.openBays <= 0 || (isAerial(category) && !curSt.isReserveLot && curOcc.openAerialBays <= 0)) {
          const openSt = stations.find((st) => {
            const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
            return occ.openBays > 0 && (!isAerial(category) || st.isReserveLot || occ.openAerialBays > 0);
          });
          if (openSt) bestStation = openSt.id;
        }
        next[idx] = {
          ...cur,
          mode: 'add',
          targetUnitId: '',
          stationId: bestStation,
          callsign: freshCs
        };
      }
      return next;
    });
  };

  const handleSelectTargetUnit = (idx, unitId) => {
    const target = fleet.find((u) => u.id === unitId);
    setAssignments((prev) =>
      prev.map((slot, i) =>
        i === idx
          ? {
              ...slot,
              targetUnitId: unitId,
              stationId: target ? target.stationId : slot.stationId,
              callsign: target ? target.callsign : slot.callsign
            }
          : slot
      )
    );
  };

  const handleUpdateSlot = (idx, patch) => {
    setAssignments((prev) => prev.map((slot, i) => (i === idx ? { ...slot, ...patch } : slot)));
  };

  const formatStationOption = (st) => {
    const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
    if (st.isReserveLot) {
      return `${st.name} (${occ.openBays} open / ${occ.usable} Reserve Stalls)`;
    }
    if (isCommandSuv(category)) {
      return `${st.name} (Command Driveway • 0 Bays Used)`;
    }
    return `${st.name} (${occ.openBays} open / ${occ.usable} Bays • ${occ.openAerialBays} Aerial open)`;
  };

  const getStationShort = (stId) => {
    const st = stations.find((s) => s.id === stId);
    if (!st) return 'Station';
    return st.isReserveLot ? 'The Yard' : st.name.split('—')[0].trim();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded ${
                  isMarket
                    ? isImmediate
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'bg-red-500/20 text-red-300 border border-red-500/40'
                }`}
              >
                {isMarket
                  ? `${request.listing.listingType} • ${isImmediate ? 'Immediate Delivery' : `${deliveryMonths}m Delivery`}`
                  : `Custom OEM Build • ${deliveryMonths}m Delivery`}
              </span>
              {quantity > 1 && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 border border-slate-600 text-slate-200 font-extrabold">
                  {quantity} Units
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-white mt-1">{previewTitle}</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Purchase Panel"
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {/* Preview & Cost Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3 items-center">
            <div className="sm:col-span-5 bg-slate-900 rounded-lg p-2 border border-slate-800">
              <ApparatusSVG
                category={category}
                brand={isMarket ? request.listing.brand : request.selectedModel.brand}
                model={isMarket ? request.listing.model : request.selectedModel.model}
                livery={previewLivery}
                callsign={assignments[0]?.callsign || ''}
                cabStyle={isMarket ? request.listing.cabStyle : request.builderQuote.cabLabel}
                upfitOption={isMarket ? request.listing.upfitOption || 'standard' : request.builderUpfit || 'standard'}
                tankGal={isMarket ? request.listing.tankGal : request.builderTank}
                pumpGpm={isMarket ? request.listing.pumpGpm : request.builderPump}
                bodyMaterial={isMarket ? request.listing.bodyMaterial : request.builderQuote.bodyLabel}
                year={isMarket ? request.listing.year : currentYear}
                condition={isMarket ? request.listing.condition : 100}
                className="w-full h-20"
              />
            </div>
            <div className="sm:col-span-7 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">
                  {!isMarket && request.builderPayment === 'lease'
                    ? 'Due Today (15% Lease Down)'
                    : 'Purchase Price (Capital)'}
                </span>
                <span className="font-mono font-extrabold text-emerald-400">{fmtMoney(upfrontCost)}</span>
              </div>
              {!isMarket && request.builderPayment === 'lease' && (
                <div className="flex justify-between">
                  <span className="text-slate-400">7-Yr Annual Lease ({fmtMoney(totalContractCost)} total)</span>
                  <span className="font-mono font-bold text-amber-300">
                    {fmtMoney(request.builderQuote.annualLeasePayment)}/yr
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-slate-800">
                <span className="text-slate-400">Capital Fund Balance</span>
                <span className={`font-mono font-bold ${canAfford ? 'text-slate-200' : 'text-rose-400'}`}>
                  {fmtMoney(capitalFund)} → {fmtMoney(capitalFund - upfrontCost + immediateAuctionProceeds)}
                </span>
              </div>
              {immediateAuctionProceeds > 0 && (
                <div className="flex justify-between text-emerald-300 text-[11px]">
                  <span>Includes Immediate Salvage Proceeds</span>
                  <span className="font-mono font-bold">+{fmtMoney(immediateAuctionProceeds)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Per-Unit Assignment Cards */}
          <div className="space-y-3">
            {assignments.map((slot, idx) => {
              const targetUnit =
                slot.mode === 'replace' && slot.targetUnitId
                  ? fleet.find((u) => u.id === slot.targetUnitId) || null
                  : null;
              const targetStationShort = targetUnit ? getStationShort(targetUnit.stationId) : '';
              const slotErr = validation.unitErrors[idx];

              // Preview renamed callsign for demoted old unit
              const sameCallsign =
                targetUnit &&
                String(slot.callsign || '').trim().toLowerCase() ===
                  String(targetUnit.callsign || '').trim().toLowerCase();
              const otherSlotCallsigns = assignments
                .filter((_, i) => i !== idx)
                .map((s) => s.callsign)
                .filter(Boolean);
              const previewOldRenamed =
                targetUnit && sameCallsign
                  ? getNextAvailableCallsign(
                      targetUnit.category,
                      fleet,
                      buildQueue,
                      [String(slot.callsign || '').trim(), ...otherSlotCallsigns]
                    )
                  : targetUnit?.callsign || '';
              const estSalvage = targetUnit ? getSalvageValue(targetUnit, currentYear) : 0;

              // Target IDs already claimed by other slots in this multi-unit order
              const claimedByOtherSlot = new Set(
                assignments
                  .filter((_, i) => i !== idx)
                  .filter((s) => s.mode === 'replace' && s.targetUnitId)
                  .map((s) => s.targetUnitId)
              );

              return (
                <div
                  key={`assign-slot-${idx}`}
                  className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-3"
                >
                  {quantity > 1 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600/30 border border-red-500/40 text-red-200 font-mono">
                          Unit #{idx + 1}
                        </span>
                        <span>{slot.callsign || `Unit ${idx + 1}`}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {slot.mode === 'replace' && targetUnit
                          ? `Replacing ${targetUnit.callsign} @ ${targetStationShort}`
                          : `Adding to ${getStationShort(slot.stationId)}`}
                      </span>
                    </div>
                  )}

                  {/* 2-Button Mode Selector */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode(idx, 'replace')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                        slot.mode === 'replace'
                          ? 'bg-red-950/50 border-red-500 text-white shadow'
                          : 'bg-slate-900 hover:bg-slate-800/80 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-extrabold flex items-center gap-1.5">
                        <Icons.Refresh className="w-3.5 h-3.5 text-amber-400" />
                        <span>Replace Existing Rig</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Takes its station bay & role (works even if station is full)
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSwitchMode(idx, 'add')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                        slot.mode === 'add'
                          ? 'bg-emerald-950/45 border-emerald-500 text-white shadow'
                          : 'bg-slate-900 hover:bg-slate-800/80 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-extrabold flex items-center gap-1.5">
                        <Icons.Plus className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Add to Fleet (New Bay)</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Keep all existing rigs; assign to an open bay or The Yard
                      </div>
                    </button>
                  </div>

                  {/* MODE A: REPLACE EXISTING RIG */}
                  {slot.mode === 'replace' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-8">
                          <label className="block text-[11px] font-bold text-slate-300 mb-1">
                            Apparatus to Replace
                          </label>
                          <select
                            value={slot.targetUnitId}
                            onChange={(e) => handleSelectTargetUnit(idx, e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                          >
                            <option value="">— Select existing truck to replace —</option>
                            {sortedFleetCandidates.map(({ unit: u, compat, sameType }) => {
                              const alreadyPickedHere = claimedByOtherSlot.has(u.id);
                              const disabled = !compat.ok || alreadyPickedHere;
                              const stShort = getStationShort(u.stationId);
                              const age = Math.max(0, currentYear - u.year);
                              const unavailLabel =
                                compat.code === 'on-loan'
                                  ? 'On Loan'
                                  : compat.code === 'parts-donor'
                                  ? 'Parts Donor'
                                  : compat.code === 'recommissioning'
                                  ? 'Recommissioning'
                                  : compat.code === 'already-replacing'
                                  ? 'Already Replacing'
                                  : compat.code === 'no-open-bay'
                                  ? 'Station Full'
                                  : 'No Aerial Bay';
                              const statusTag = !compat.ok
                                ? ` [${unavailLabel}]`
                                : alreadyPickedHere
                                ? ' [Selected above]'
                                : sameType
                                ? ' ★'
                                : '';
                              return (
                                <option key={u.id} value={u.id} disabled={disabled}>
                                  {u.callsign} • {u.year} {u.brand} ({age}y, {Math.round(u.condition)}%) • {stShort} [{u.role}]
                                  {statusTag}
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-bold text-slate-300 mb-1">
                            New Unit Callsign
                          </label>
                          <input
                            type="text"
                            value={slot.callsign}
                            onChange={(e) => handleUpdateSlot(idx, { callsign: e.target.value })}
                            placeholder="e.g. Engine 1"
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                          />
                        </div>
                      </div>

                      {/* Disposition of Old Truck */}
                      {targetUnit && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-bold text-slate-300">
                            When the new rig {isImmediate ? 'is purchased' : `arrives (${deliveryMonths}m)`}, what happens to old {targetUnit.callsign}?
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateSlot(idx, { oldDisposition: 'reserve' })}
                              className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                                slot.oldDisposition === 'reserve'
                                  ? 'bg-amber-950/45 border-amber-400 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              <div className="text-xs font-extrabold">Move to The Yard (Ready-Line)</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {sameCallsign
                                  ? `Renumbered to ${previewOldRenamed}`
                                  : `Keeps callsign ${targetUnit.callsign}`}{' '}
                                • The Yard: {reserveLotOcc ? `${reserveLotOcc.openBays}/${reserveLotOcc.usable} stalls open` : '—'}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleUpdateSlot(idx, { oldDisposition: 'auction' })}
                              className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                                slot.oldDisposition === 'auction'
                                  ? 'bg-sky-950/45 border-sky-400 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              <div className="text-xs font-extrabold">
                                Auto-Auction {isImmediate ? 'Now' : 'on Delivery'}
                              </div>
                              <div className="text-[10px] text-emerald-300 mt-0.5">
                                {isImmediate ? `+${fmtMoney(estSalvage)}` : `~+${fmtShortMoney(estSalvage)} est.`} to Capital & Retired Archive
                              </div>
                            </button>
                          </div>

                          {/* Clear Summary Preview */}
                          <div className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-[11px] text-slate-300 space-y-1">
                            <div>
                              <strong className="text-white">{slot.callsign || targetUnit.callsign}</strong> takes{' '}
                              <strong className="text-white">{targetStationShort}</strong> ({targetUnit.role})
                              {!isImmediate && (
                                <span className="text-slate-400">
                                  {' '}— current {targetUnit.callsign} stays on duty until delivery
                                </span>
                              )}
                            </div>
                            <div className="text-slate-400">
                              Old {targetUnit.year} {targetUnit.brand} ({' '}
                              <span className={getConditionColor(targetUnit.condition)}>
                                {Math.round(targetUnit.condition)}%
                              </span>
                              ) →{' '}
                              {slot.oldDisposition === 'reserve' ? (
                                <span className="text-amber-300 font-semibold">
                                  The Yard as {previewOldRenamed}
                                  {!isImmediate && ' (auto-auctions if The Yard 6/6 stalls are full on delivery)'}
                                </span>
                              ) : (
                                <span className="text-emerald-300 font-semibold">
                                  Auto-Auction ({isImmediate ? fmtMoney(estSalvage) : `~${fmtShortMoney(estSalvage)}`})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* MODE B: ADD TO FLEET (NEW BAY) */
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-8">
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Destination Station / The Yard
                        </label>
                        <select
                          value={slot.stationId}
                          onChange={(e) => handleUpdateSlot(idx, { stationId: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                        >
                          {stations.map((st) => (
                            <option key={st.id} value={st.id}>
                              {formatStationOption(st)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Unit Callsign
                        </label>
                        <input
                          type="text"
                          value={slot.callsign}
                          onChange={(e) => handleUpdateSlot(idx, { callsign: e.target.value })}
                          placeholder="e.g. Engine 5"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  )}

                  {slotErr && (
                    <div className="bg-rose-950/60 border border-rose-500/50 rounded-lg px-2.5 py-2 text-[11px] text-rose-200 flex items-start gap-2">
                      <Icons.Alert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span>{slotErr}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!canAfford && (
            <div className="bg-rose-950/70 border border-rose-500/60 rounded-xl p-3 text-xs text-rose-100 flex items-center gap-2">
              <Icons.Alert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                Insufficient Capital Fund! Need <strong>{fmtMoney(upfrontCost)}</strong> upfront (currently{' '}
                <strong>{fmtMoney(capitalFund)}</strong>).
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-slate-800/80 border-t border-slate-700 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!validation.ok || !canAfford}
            onClick={() => onConfirm(assignments)}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-extrabold shadow-lg cursor-pointer transition"
          >
            {isMarket
              ? isImmediate
                ? `Confirm Purchase (${fmtMoney(upfrontCost)})`
                : `Confirm Stock Demo Order (${fmtMoney(upfrontCost)})`
              : quantity > 1
              ? `Sign Factory Contract — ${quantity} Units (${fmtMoney(upfrontCost)} Today)`
              : `Sign Factory Contract (${fmtMoney(upfrontCost)} Today)`}
          </button>
        </div>
      </div>
    </div>
  );
}

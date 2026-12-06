import { BODY_OPTIONS, CAB_OPTIONS, PUMP_OPTIONS, TANK_OPTIONS } from '../data/apparatus.js';
import { isAerial, isEngine, isHeavyRescue } from './format.js';
import { computeOemStandardization, isFireApparatus } from './standardization.js';

export const getUsableBays = (st) => Math.max(0, st.bays - (st.construction?.disruptedBays || 0));

export function getApparatusTypeGroup(category) {
  if (category === 'ambulance') return 'ambulance';
  if (isAerial(category)) return 'aerial';
  if (isHeavyRescue(category)) return 'heavy-rescue';
  return 'engine';
}

export function getStationOccupancy({ st, fleet, buildQueue = [], excludeUnitId = null, includeQueue = true }) {
  if (!st) {
    return {
      usable: 0,
      fleetHere: [],
      queuedNetHere: [],
      usedBays: 0,
      openBays: 0,
      usedAerialBays: 0,
      openAerialBays: 0
    };
  }
  const usable = getUsableBays(st);
  const fleetHere = fleet.filter((u) => u.stationId === st.id && u.id !== excludeUnitId);
  const fleetHereById = new Map(fleetHere.map((u) => [u.id, u]));

  const queuedAtSt = includeQueue ? buildQueue.filter((b) => b.stationId === st.id) : [];
  // An incoming order that replaces a unit currently parked at this station reuses that unit's bay.
  const queuedNetHere = queuedAtSt.filter(
    (b) => !(b.replacesUnitId && fleetHereById.has(b.replacesUnitId))
  );
  const queuedReplacingHere = queuedAtSt.filter(
    (b) => b.replacesUnitId && fleetHereById.has(b.replacesUnitId)
  );

  const usedBays = fleetHere.length + queuedNetHere.length;
  const openBays = Math.max(0, usable - usedBays);

  let usedAerialBays = 0;
  let openAerialBays = 0;
  if (st.isReserveLot) {
    usedAerialBays = 0;
    openAerialBays = openBays;
  } else {
    const parkedAerials = fleetHere.filter((u) => isAerial(u.category)).length;
    const netQueuedAerials = queuedNetHere.filter((b) => isAerial(b.category)).length;
    // If a queued replacement is an Aerial replacing a non-Aerial at this station, it reserves 1 extra aerial bay.
    const upgradeToAerialCount = queuedReplacingHere.filter((b) => {
      const target = fleetHereById.get(b.replacesUnitId);
      return isAerial(b.category) && target && !isAerial(target.category);
    }).length;
    usedAerialBays = parkedAerials + netQueuedAerials + upgradeToAerialCount;
    openAerialBays = Math.max(0, st.aerialBays - usedAerialBays);
  }

  return {
    usable,
    fleetHere,
    queuedNetHere,
    usedBays,
    openBays,
    usedAerialBays,
    openAerialBays
  };
}

export function checkStationCapacity({ st, category, fleet, buildQueue, excludeUnitId = null, includeQueue = true }) {
  if (!st) return { ok: false, reason: 'Invalid station.' };
  const occ = getStationOccupancy({ st, fleet, buildQueue, excludeUnitId, includeQueue });

  if (occ.usedBays >= occ.usable) {
    return {
      ok: false,
      reason: st.construction?.disruptedBays
        ? `${st.name} has a bay closed for construction (${occ.usedBays}/${occ.usable} open).`
        : occ.queuedNetHere.length > 0
        ? `${st.name} has no open bays (${occ.fleetHere.length} parked + ${occ.queuedNetHere.length} on order / ${occ.usable} bays).`
        : `${st.name} has no open bays (${occ.usedBays}/${occ.usable}).`
    };
  }

  if (isAerial(category) && !st.isReserveLot) {
    if (occ.usedAerialBays >= st.aerialBays) {
      return {
        ok: false,
        reason: `${st.name} needs an open Aerial-Sized Bay to house a Ladder/Tower (currently ${st.aerialBays} aerial bay${st.aerialBays === 1 ? '' : 's'}). Use Manage Station or park in the Reserve Lot.`
      };
    }
  }
  return { ok: true };
}

export function checkReplacementTargetCompatibility({ targetUnit, newCategory, stations, fleet, buildQueue = [] }) {
  if (!targetUnit) return { ok: false, code: 'missing', reason: 'Select an existing apparatus to replace.' };
  if (targetUnit.status === 'On Loan') {
    return {
      ok: false,
      code: 'on-loan',
      reason: `${targetUnit.callsign} is currently On Loan (${targetUnit.loanMonths}m left) and cannot be scheduled for replacement.`
    };
  }
  const existingReplacement = buildQueue.find((b) => b.replacesUnitId === targetUnit.id);
  if (existingReplacement) {
    return {
      ok: false,
      code: 'already-replacing',
      reason: `${targetUnit.callsign} is already being replaced by ${existingReplacement.callsign} (${existingReplacement.monthsRemaining}m left).`
    };
  }
  const st = stations.find((s) => s.id === targetUnit.stationId);
  if (!st) return { ok: false, code: 'invalid-station', reason: 'Target apparatus has an invalid station.' };

  if (isAerial(newCategory) && !st.isReserveLot && !isAerial(targetUnit.category)) {
    const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
    if (occ.openAerialBays <= 0) {
      return {
        ok: false,
        code: 'needs-aerial-bay',
        reason: `${st.name.split('—')[0].trim()} needs an open Aerial-Sized Bay to replace ${targetUnit.callsign} with a Ladder/Tower.`
      };
    }
  }
  return { ok: true, station: st };
}

export function validatePurchaseAssignments({
  assignments,
  category,
  stations,
  fleet,
  buildQueue = [],
  isImmediate = false
}) {
  const unitErrors = assignments.map(() => null);
  const addBaysByStation = {};
  const addAerialByStation = {};
  const seenTargets = new Set();
  let immediateReserveDemotions = 0;

  assignments.forEach((slot, idx) => {
    const cs = String(slot.callsign || '').trim();
    if (!cs) {
      unitErrors[idx] = 'Enter a unit callsign.';
      return;
    }

    if (slot.mode === 'replace') {
      if (!slot.targetUnitId) {
        unitErrors[idx] = 'Select an existing apparatus to replace.';
        return;
      }
      if (seenTargets.has(slot.targetUnitId)) {
        unitErrors[idx] = 'This apparatus is already selected by another unit in this order.';
        return;
      }
      seenTargets.add(slot.targetUnitId);

      const targetUnit = fleet.find((u) => u.id === slot.targetUnitId);
      const compat = checkReplacementTargetCompatibility({
        targetUnit,
        newCategory: category,
        stations,
        fleet,
        buildQueue
      });
      if (!compat.ok) {
        unitErrors[idx] = compat.reason;
        return;
      }

      const st = compat.station;
      if (isAerial(category) && !st.isReserveLot && !isAerial(targetUnit.category)) {
        addAerialByStation[st.id] = (addAerialByStation[st.id] || 0) + 1;
      }

      if (slot.oldDisposition === 'reserve') {
        if (st.isReserveLot) {
          // Replacing a unit already in Reserve Lot and keeping it in Reserve Lot needs +1 Reserve Lot space
          if (isImmediate) immediateReserveDemotions += 1;
        } else if (isImmediate) {
          immediateReserveDemotions += 1;
        }
      }
    } else {
      const st = stations.find((s) => s.id === slot.stationId);
      if (!st) {
        unitErrors[idx] = 'Select a destination station.';
        return;
      }
      addBaysByStation[st.id] = (addBaysByStation[st.id] || 0) + 1;
      if (isAerial(category) && !st.isReserveLot) {
        addAerialByStation[st.id] = (addAerialByStation[st.id] || 0) + 1;
      }
    }
  });

  // Account for immediate demotions into Reserve Lot
  const reserveLot = stations.find((s) => s.isReserveLot);
  if (isImmediate && immediateReserveDemotions > 0 && reserveLot) {
    addBaysByStation[reserveLot.id] = (addBaysByStation[reserveLot.id] || 0) + immediateReserveDemotions;
  }

  const stationIssues = [];
  Object.entries(addBaysByStation).forEach(([stId, addCount]) => {
    const st = stations.find((s) => s.id === stId);
    if (!st) return;
    const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
    if (addCount > occ.openBays) {
      const shortName = st.isReserveLot ? 'Reserve Lot' : st.name.split('—')[0].trim();
      const msg = st.isReserveLot
        ? `Reserve Lot only has ${occ.openBays} open space${occ.openBays === 1 ? '' : 's'} (need ${addCount}). Choose Auto-Auction or free a Reserve Lot space.`
        : `${shortName} only has ${occ.openBays} open bay${occ.openBays === 1 ? '' : 's'} (need ${addCount}). Switch to Replace Existing Rig or pick another station.`;
      stationIssues.push({ stationId: stId, reason: msg });
      assignments.forEach((slot, idx) => {
        if (unitErrors[idx]) return;
        if (slot.mode === 'add' && slot.stationId === stId) {
          unitErrors[idx] = msg;
        } else if (isImmediate && slot.mode === 'replace' && slot.oldDisposition === 'reserve' && st.isReserveLot) {
          unitErrors[idx] = msg;
        }
      });
    }
  });

  Object.entries(addAerialByStation).forEach(([stId, addAerial]) => {
    const st = stations.find((s) => s.id === stId);
    if (!st || st.isReserveLot) return;
    const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
    if (addAerial > occ.openAerialBays) {
      const shortName = st.name.split('—')[0].trim();
      const msg = `${shortName} only has ${occ.openAerialBays} open Aerial-Sized bay${occ.openAerialBays === 1 ? '' : 's'} (need ${addAerial}).`;
      stationIssues.push({ stationId: stId, reason: msg });
      assignments.forEach((slot, idx) => {
        if (unitErrors[idx]) return;
        if (slot.mode === 'add' && slot.stationId === stId) {
          unitErrors[idx] = msg;
        } else if (slot.mode === 'replace') {
          const target = fleet.find((u) => u.id === slot.targetUnitId);
          if (target && target.stationId === stId && !isAerial(target.category)) {
            unitErrors[idx] = msg;
          }
        }
      });
    }
  });

  const firstUnitErr = unitErrors.find(Boolean);
  const reason = firstUnitErr || stationIssues[0]?.reason || '';
  return {
    ok: !reason,
    reason,
    unitErrors
  };
}

export function validateMultiUnitStationAssignments({ stationIds, category, stations, fleet, buildQueue }) {
  const countsByStation = {};
  stationIds.forEach((stId) => {
    countsByStation[stId] = (countsByStation[stId] || 0) + 1;
  });

  const issues = [];
  Object.entries(countsByStation).forEach(([stId, addCount]) => {
    const st = stations.find((s) => s.id === stId);
    if (!st) {
      issues.push({ stationId: stId, reason: 'Invalid station selected.' });
      return;
    }
    const usable = getUsableBays(st);
    const usedTotal =
      fleet.filter((u) => u.stationId === st.id).length +
      buildQueue.filter((b) => b.stationId === st.id).length;
    const openTotal = Math.max(0, usable - usedTotal);

    if (addCount > openTotal) {
      issues.push({
        stationId: stId,
        reason: `${st.name.split('—')[0].trim()} only has ${openTotal} open ${st.isReserveLot ? 'space' : 'bay'}${openTotal === 1 ? '' : 's'} (assigning ${addCount}).`
      });
      return;
    }

    if (isAerial(category) && !st.isReserveLot) {
      const usedAerial =
        fleet.filter((u) => u.stationId === st.id && isAerial(u.category)).length +
        buildQueue.filter((b) => b.stationId === st.id && isAerial(b.category)).length;
      const openAerial = Math.max(0, st.aerialBays - usedAerial);
      if (addCount > openAerial) {
        issues.push({
          stationId: stId,
          reason: `${st.name.split('—')[0].trim()} only has ${openAerial} open Aerial-Sized bay${openAerial === 1 ? '' : 's'} (assigning ${addCount}).`
        });
      }
    }
  });

  if (issues.length > 0) {
    return {
      ok: false,
      reason: issues.map((i) => i.reason).join(' '),
      issues
    };
  }

  return { ok: true, issues: [] };
}

export function getAuthorizedProjectsForStation({ st, directives, approvedPermits, monthIndex }) {
  if (!st) return {};
  const authMap = {};

  directives.forEach((d) => {
    if (d.claimed || d.unlockMonth > monthIndex || d.stationId !== st.id) return;
    const bayGoalMet = st.bays >= d.targetBays && st.aerialBays >= d.targetAerialBays;
    if (!bayGoalMet) {
      d.allowedProjects.forEach((projId) => {
        authMap[projId] = { source: 'directive', label: `Town Directive: ${d.title}` };
      });
    }
  });

  approvedPermits.forEach((p) => {
    if (p.stationId === st.id && !authMap[p.projectType]) {
      authMap[p.projectType] = { source: 'permit', permitId: p.id, label: 'Town Council Expansion Permit' };
    }
  });

  return authMap;
}

export function getDirectiveProgress({ directive, stations, fleet }) {
  const st = stations.find((s) => s.id === directive.stationId);
  if (!st) return { bayReady: false, unitReady: false, canClaim: false };
  const bayReady = st.bays >= directive.targetBays && st.aerialBays >= directive.targetAerialBays && !st.construction;
  const activeUnitsHere = fleet.filter((u) => u.stationId === st.id && u.status === 'Active');

  let unitReady = true;
  if (directive.reqUnitType === 'aerial') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && isAerial(u.category));
  } else if (directive.reqUnitType === 'heavy-rescue') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && isHeavyRescue(u.category));
  } else if (directive.reqUnitType === 'ambulance') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && u.category === 'ambulance');
  } else if (directive.reqUnitType === 'any4') {
    unitReady = activeUnitsHere.length >= 4;
  }

  return { bayReady, unitReady, canClaim: !directive.claimed && bayReady && unitReady };
}

export function getNextAvailableCallsign(category, fleet = [], buildQueue = [], extraUsedCallsigns = []) {
  const prefix =
    category === 'ambulance'
      ? 'Medic'
      : category === 'tower-ladder'
      ? 'Tower'
      : isAerial(category)
      ? 'Ladder'
      : isHeavyRescue(category)
      ? 'Rescue'
      : 'Engine';

  const existingCallsigns = [
    ...fleet.map((item) => item.callsign),
    ...buildQueue.map((item) => item.callsign),
    ...extraUsedCallsigns
  ];
  const pattern = new RegExp(`^${prefix}\\s+(\\d+)\\b`, 'i');
  const usedNumbers = new Set();
  existingCallsigns.forEach((cs) => {
    const m = String(cs || '').trim().match(pattern);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > 0) usedNumbers.add(n);
    }
  });
  let nextNum = 1;
  while (usedNumbers.has(nextNum)) {
    nextNum += 1;
  }
  return `${prefix} ${nextNum}`;
}

export function getSalvageValue(u, currentYear) {
  const age = Math.max(1, currentYear - u.year);
  const base =
    u.category === 'ambulance'
      ? 55000
      : isAerial(u.category)
      ? 185000
      : isHeavyRescue(u.category)
      ? 150000
      : 120000;
  return Math.max(12000, Math.round(base * (u.condition / 100) * Math.max(0.24, 1 - age * 0.032)));
}

export function getRefurbCost(u) {
  return u.category === 'ambulance'
    ? 110000
    : isAerial(u.category)
    ? 330000
    : isHeavyRescue(u.category)
    ? 265000
    : 225000;
}

export function getOverhaulCost(u) {
  return u.category === 'ambulance'
    ? 14000
    : isAerial(u.category)
    ? 32000
    : isHeavyRescue(u.category)
    ? 26000
    : 22000;
}

export function computeBuilderQuote({
  selectedModel,
  builderCab,
  builderPump,
  builderTank,
  builderBody,
  quantity = 1,
  loyaltyDiscountPct = 0,
  bundleDiscountPct = 0,
  supplyCrunchActive = false
}) {
  const isAmb = selectedModel.category === 'ambulance';
  const isHR = isHeavyRescue(selectedModel.category);
  const effectiveQty = isFireApparatus(selectedModel.category)
    ? Math.max(1, Math.min(4, Number(quantity) || 1))
    : 1;
  const effectiveLoyaltyPct = isFireApparatus(selectedModel.category) ? loyaltyDiscountPct : 0;
  const effectiveBundlePct = isFireApparatus(selectedModel.category) ? bundleDiscountPct : 0;

  const cabObj = CAB_OPTIONS.find((c) => c.id === builderCab) || CAB_OPTIONS[0];
  const pumpObj = PUMP_OPTIONS.find((p) => p.gpm === builderPump) || PUMP_OPTIONS[1];
  const tankObj = TANK_OPTIONS.find((t) => t.gal === builderTank) || TANK_OPTIONS[1];
  const bodyObj = BODY_OPTIONS.find((b) => b.id === builderBody) || BODY_OPTIONS[0];

  const extraCost = isAmb
    ? 0
    : cabObj.cost +
      (isHR ? 0 : pumpObj.cost) +
      (isEngine(selectedModel.category) ? tankObj.cost : 0) +
      bodyObj.cost;
  const basePerUnit = selectedModel.baseCost + extraCost;
  const supplyCrunchSurchargePerUnit = supplyCrunchActive ? Math.round(basePerUnit * 0.08) : 0;
  const perUnitSubtotal = basePerUnit + supplyCrunchSurchargePerUnit;
  const subtotalAllUnits = perUnitSubtotal * effectiveQty;
  const supplyCrunchSurchargeTotal = supplyCrunchSurchargePerUnit * effectiveQty;

  const loyaltyDiscountAmount = Math.round(subtotalAllUnits * (effectiveLoyaltyPct / 100));
  const bundleDiscountAmount = Math.round(subtotalAllUnits * (effectiveBundlePct / 100));
  const totalDiscountPct = effectiveLoyaltyPct + effectiveBundlePct;
  const totalDiscountAmount = loyaltyDiscountAmount + bundleDiscountAmount;
  const totalCost = Math.max(0, subtotalAllUnits - totalDiscountAmount);
  const perUnitFinalCost = Math.round(totalCost / effectiveQty);

  const totalBuildMonths =
    selectedModel.buildMonths + (isAmb ? 0 : cabObj.buildMod) + (supplyCrunchActive ? 4 : 0);
  const downPayment = Math.round((totalCost * 0.15) / 1000) * 1000;
  const financed = Math.max(0, totalCost - downPayment);
  const annualLeasePayment = Math.round((financed * 1.18) / 7 / 500) * 500;

  return {
    quantity: effectiveQty,
    basePerUnit,
    supplyCrunchActive,
    supplyCrunchSurchargeTotal,
    perUnitSubtotal,
    subtotalAllUnits,
    loyaltyDiscountPct: effectiveLoyaltyPct,
    loyaltyDiscountAmount,
    bundleDiscountPct: effectiveBundlePct,
    bundleDiscountAmount,
    totalDiscountPct,
    totalDiscountAmount,
    perUnitFinalCost,
    totalCost,
    totalBuildMonths,
    downPayment,
    annualLeasePayment,
    cabLabel: isAmb ? selectedModel.chassis : cabObj.label,
    bodyLabel: isAmb ? 'Extruded Aluminum' : bodyObj.label,
    durability: selectedModel.durability + (isAmb ? 0 : bodyObj.durMod)
  };
}

export function computeFleetAnalytics({ fleet, stations, currentYear, leases, activeEffects = [] }) {
  const activeEngineReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isEngine(u.category)).length;
  const activeEmsReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && u.category === 'ambulance').length;
  const activeAerialReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isAerial(u.category)).length;

  let availEngRes = activeEngineReserves;
  let availEmsRes = activeEmsReserves;
  let availAerRes = activeAerialReserves;

  const coverageGaps = [];
  const stationStatus = {};

  stations.forEach((st) => {
    const unitsHere = fleet.filter((u) => u.stationId === st.id);
    if (st.isReserveLot) {
      stationStatus[st.id] = { pct: 100, gapsHere: [], backfilled: false, bayCount: unitsHere.length, isReserveLot: true };
      return;
    }

    const activeFrontEngines = unitsHere.filter((u) => u.role === 'Frontline' && u.status === 'Active' && isEngine(u.category)).length;
    const activeFrontAerials = unitsHere.filter((u) => u.role === 'Frontline' && u.status === 'Active' && isAerial(u.category)).length;
    const activeFrontEms = unitsHere.filter((u) => u.role === 'Frontline' && u.status === 'Active' && u.category === 'ambulance').length;

    let engMet = activeFrontEngines >= st.needs.engine;
    let aerMet = activeFrontAerials >= st.needs.aerial;
    let emsMet = activeFrontEms >= st.needs.ems;
    let backfilled = false;

    if (!engMet && availEngRes > 0) {
      availEngRes--;
      engMet = true;
      backfilled = true;
    }
    if (!aerMet && availAerRes > 0) {
      availAerRes--;
      aerMet = true;
      backfilled = true;
    }
    if (!emsMet && availEmsRes > 0) {
      availEmsRes--;
      emsMet = true;
      backfilled = true;
    }

    const gapsHere = [];
    if (!engMet) gapsHere.push('Engine');
    if (!aerMet) gapsHere.push('Aerial');
    if (!emsMet) gapsHere.push('Medic');
    gapsHere.forEach((g) => coverageGaps.push(`${st.name.split('—')[0].trim()} missing ${g}`));

    const totalReq = st.needs.engine + st.needs.aerial + st.needs.ems;
    const metCount = totalReq - gapsHere.length;
    const pct = totalReq === 0 ? 100 : Math.round((metCount / totalReq) * 100);

    stationStatus[st.id] = { pct, gapsHere, backfilled, bayCount: unitsHere.length, isReserveLot: false };
  });

  const frontline = fleet.filter((u) => u.role === 'Frontline');
  const avgAge =
    frontline.length > 0
      ? (frontline.reduce((acc, u) => acc + Math.max(0, currentYear - u.year), 0) / frontline.length).toFixed(1)
      : '0.0';
  const avgCond =
    frontline.length > 0
      ? Math.round(frontline.reduce((acc, u) => acc + u.condition, 0) / frontline.length)
      : 0;

  const standardization = computeOemStandardization(fleet);
  const isoCoopBonus = activeEffects.some((e) => e.type === 'coop-iso') ? 3 : 0;
  let pts = 74;
  pts -= Math.max(0, Math.round((Number(avgAge) - 8) * 1.8));
  pts += Math.round((avgCond - 65) * 0.35);
  if (!frontline.some((u) => isAerial(u.category) && u.status === 'Active')) pts -= 15;
  if (frontline.some((u) => isHeavyRescue(u.category) && u.status === 'Active')) pts += 4;
  if (activeEngineReserves === 0) pts -= 8;
  pts -= coverageGaps.length * 8;
  pts += standardization.isoBonus;
  pts += isoCoopBonus;
  const isoPoints = Math.max(20, Math.min(98, pts));
  const isoClass =
    isoPoints >= 85 ? 1 : isoPoints >= 75 ? 2 : isoPoints >= 65 ? 3 : isoPoints >= 55 ? 4 : isoPoints >= 45 ? 5 : 6;

  const annualLeaseTotal = leases.reduce((acc, l) => acc + l.annualPayment, 0);

  return {
    stationStatus,
    coverageGaps,
    avgAge,
    avgCond,
    isoPoints,
    isoClass,
    isoStandardizationBonus: standardization.isoBonus,
    isoCoopBonus,
    annualLeaseTotal,
    activeEngineReserves,
    inShopCount: fleet.filter((u) => u.status === 'In Shop').length,
    onLoanCount: fleet.filter((u) => u.status === 'On Loan').length
  };
}

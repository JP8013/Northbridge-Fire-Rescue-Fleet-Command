import {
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
import { getEffectiveStationNeeds } from '../data/stations.js';
import {
  isAerial,
  isBrush,
  isCommandSuv,
  isEngine,
  isHazMat,
  isHeavyRescue,
  isTanker
} from './format.js';
import { computeOemStandardization, isOemStandardizable } from './standardization.js';

export const getUsableBays = (st) => Math.max(0, st.bays - (st.construction?.disruptedBays || 0));

export function getApparatusTypeGroup(category) {
  if (category === 'ambulance') return 'ambulance';
  if (isAerial(category)) return 'aerial';
  if (isHeavyRescue(category)) return 'heavy-rescue';
  if (isBrush(category)) return 'brush';
  if (isTanker(category)) return 'tanker';
  if (isHazMat(category)) return 'hazmat';
  if (isCommandSuv(category)) return 'command-suv';
  return 'engine';
}

export function getEffectiveOrderStationId(order, fleet = []) {
  if (!order) return null;
  if (order.replacesUnitId) {
    const target = fleet.find((u) => u.id === order.replacesUnitId);
    if (target) return target.stationId;
  }
  return order.stationId;
}

export function getStationOccupancy({ st, fleet, buildQueue = [], excludeUnitId = null, includeQueue = true }) {
  if (!st) {
    return {
      usable: 0,
      fleetHere: [],
      bayFleetHere: [],
      commandSuvsHere: [],
      queuedNetHere: [],
      usedBays: 0,
      openBays: 0,
      usedAerialBays: 0,
      openAerialBays: 0
    };
  }
  const usable = getUsableBays(st);
  const fleetById = new Map(fleet.map((u) => [u.id, u]));
  const fleetHere = fleet.filter((u) => u.stationId === st.id && u.id !== excludeUnitId);
  // At Stations 1-3, Battalion / Command SUVs park anywhere without consuming an apparatus bay.
  // At The Yard (6-stall Reserve Facility), every parked rig counts toward the 6-stall hard cap.
  const bayFleetHere = st.isReserveLot
    ? fleetHere
    : fleetHere.filter((u) => !isCommandSuv(u.category));
  const commandSuvsHere = st.isReserveLot
    ? []
    : fleetHere.filter((u) => isCommandSuv(u.category));
  const bayFleetHereById = new Map(bayFleetHere.map((u) => [u.id, u]));

  // Replacement orders follow their target truck rather than pinning a ghost bay at an old station.
  const queuedBayAtSt = includeQueue
    ? buildQueue.filter((b) => {
        if (excludeUnitId && b.replacesUnitId === excludeUnitId) return false;
        const effStId = getEffectiveOrderStationId(b, fleet);
        return effStId === st.id && (st.isReserveLot || !isCommandSuv(b.category));
      })
    : [];
  const queuedNetHere = queuedBayAtSt.filter((b) => {
    if (!b.replacesUnitId) return true;
    const target = fleetById.get(b.replacesUnitId);
    if (!target) return true;
    // Reuses target's bay unless replacing a 0-bay Command SUV at Stations 1-3 with a full-size truck.
    if (!st.isReserveLot && isCommandSuv(target.category) && !isCommandSuv(b.category)) {
      return true;
    }
    return false;
  });
  const queuedReplacingHere = queuedBayAtSt.filter(
    (b) => b.replacesUnitId && bayFleetHereById.has(b.replacesUnitId)
  );

  const usedBays = bayFleetHere.length + queuedNetHere.length;
  const openBays = Math.max(0, usable - usedBays);

  let usedAerialBays = 0;
  let openAerialBays = 0;
  if (st.isReserveLot) {
    usedAerialBays = 0;
    openAerialBays = openBays;
  } else {
    const parkedAerials = bayFleetHere.filter((u) => isAerial(u.category)).length;
    const netQueuedAerials = queuedNetHere.filter((b) => isAerial(b.category)).length;
    const upgradeToAerialCount = queuedReplacingHere.filter((b) => {
      const target = bayFleetHereById.get(b.replacesUnitId);
      return isAerial(b.category) && target && !isAerial(target.category);
    }).length;
    usedAerialBays = parkedAerials + netQueuedAerials + upgradeToAerialCount;
    openAerialBays = Math.max(0, st.aerialBays - usedAerialBays);
  }

  return {
    usable,
    fleetHere,
    bayFleetHere,
    commandSuvsHere,
    queuedNetHere,
    usedBays,
    openBays,
    usedAerialBays,
    openAerialBays
  };
}

export function checkStationCapacity({ st, category, fleet, buildQueue, excludeUnitId = null, includeQueue = true }) {
  if (!st) return { ok: false, reason: 'Invalid station.' };
  // Battalion Chief / Command SUVs can park at Stations 1-3 even when all bays are full,
  // but The Yard enforces a strict 6-stall hard cap across all rigs parked there.
  if (isCommandSuv(category) && !st.isReserveLot) return { ok: true };
  const occ = getStationOccupancy({ st, fleet, buildQueue, excludeUnitId, includeQueue });

  if (occ.usedBays >= occ.usable) {
    if (st.isReserveLot) {
      return {
        ok: false,
        reason: `The Yard is at its ${occ.usable}-stall Reserve cap (${occ.usedBays}/${occ.usable}). Auction, sell, or strip an older reserve rig to free up stall space.`
      };
    }
    return {
      ok: false,
      reason: st.construction?.disruptedBays
        ? `${st.name} has a bay closed for construction (${occ.usedBays}/${occ.usable} open).`
        : occ.queuedNetHere.length > 0
        ? `${st.name} has no open bays (${occ.bayFleetHere.length} parked + ${occ.queuedNetHere.length} on order / ${occ.usable} bays).`
        : `${st.name} has no open bays (${occ.usedBays}/${occ.usable}).`
    };
  }

  if (isAerial(category) && !st.isReserveLot) {
    if (occ.usedAerialBays >= st.aerialBays) {
      return {
        ok: false,
        reason: `${st.name} needs an open Aerial-Sized Bay to house a Ladder/Tower (currently ${st.aerialBays} aerial bay${st.aerialBays === 1 ? '' : 's'}). Use Manage Station or park at The Yard.`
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
  if (targetUnit.status === 'Parts Donor') {
    return {
      ok: false,
      code: 'parts-donor',
      reason: `${targetUnit.callsign} is being stripped as a Parts Donor (${targetUnit.donorMonths || 1}m left) and cannot be replaced.`
    };
  }
  if (targetUnit.status === 'Recommissioning') {
    return {
      ok: false,
      code: 'recommissioning',
      reason: `${targetUnit.callsign} is currently recommissioning from Cold Storage (${targetUnit.recommissionMonths || 1}m left).`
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

  // At Stations 1-3, Command SUVs take 0 bays — replacing a Command SUV with a full-size truck requires an open bay
  if (!st.isReserveLot && !isCommandSuv(newCategory) && isCommandSuv(targetUnit.category)) {
    const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
    if (occ.openBays <= 0) {
      return {
        ok: false,
        code: 'no-open-bay',
        reason: `${targetUnit.callsign} uses driveway command parking; ${st.name.split('—')[0].trim()} needs an open apparatus bay for a full-size truck.`
      };
    }
  }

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
      if (!st.isReserveLot && !isCommandSuv(category) && isCommandSuv(targetUnit.category)) {
        addBaysByStation[st.id] = (addBaysByStation[st.id] || 0) + 1;
      }
      if (isAerial(category) && !st.isReserveLot && !isAerial(targetUnit.category)) {
        addAerialByStation[st.id] = (addAerialByStation[st.id] || 0) + 1;
      }

      if (slot.oldDisposition === 'reserve' && isImmediate) {
        immediateReserveDemotions += 1;
      }
    } else {
      const st = stations.find((s) => s.id === slot.stationId);
      if (!st) {
        unitErrors[idx] = 'Select a destination station.';
        return;
      }
      if (st.isReserveLot || !isCommandSuv(category)) {
        addBaysByStation[st.id] = (addBaysByStation[st.id] || 0) + 1;
        if (isAerial(category) && !st.isReserveLot) {
          addAerialByStation[st.id] = (addAerialByStation[st.id] || 0) + 1;
        }
      }
    }
  });

  // Account for immediate demotions into The Yard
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
      const shortName = st.isReserveLot ? 'The Yard' : st.name.split('—')[0].trim();
      const msg = st.isReserveLot
        ? `The Yard only has ${occ.openBays} open Reserve Stall${occ.openBays === 1 ? '' : 's'} (need ${addCount}). Choose Auto-Auction or free a stall at The Yard.`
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

export function isDirectiveUnlocked({ directive, monthIndex = 0, fleet = [], stations = [] }) {
  if (!directive) return false;
  if (directive.claimed) return true;
  const yard = stations.find((s) => s.id === 'st4' || s.isReserveLot);
  if (directive.triggerType === 'yard-aerial-lift') {
    if (yard?.hasAerialLift || yard?.construction?.projectType === 'yard-aerial-lift') return true;
    const aerialCount = fleet.filter((u) => isAerial(u.category)).length;
    return aerialCount >= 2;
  }
  if (directive.triggerType === 'yard-bay3') {
    if ((yard?.maintenanceBays || 2) >= 3 || yard?.construction?.projectType === 'yard-bay3') return true;
    return monthIndex >= 48 && fleet.length >= 12;
  }
  return (directive.unlockMonth || 0) <= monthIndex;
}

export function getAuthorizedProjectsForStation({ st, directives, approvedPermits, monthIndex, fleet = [], stations = [] }) {
  if (!st) return {};
  const authMap = {};

  directives.forEach((d) => {
    if (d.claimed || d.stationId !== st.id) return;
    if (!isDirectiveUnlocked({ directive: d, monthIndex, fleet, stations })) return;
    let goalMet = false;
    if (d.reqAerialLift) {
      goalMet = Boolean(st.hasAerialLift);
    } else if (d.targetMaintenanceBays) {
      goalMet = (st.maintenanceBays || 2) >= d.targetMaintenanceBays;
    } else {
      goalMet = st.bays >= d.targetBays && st.aerialBays >= d.targetAerialBays;
    }
    if (!goalMet) {
      d.allowedProjects.forEach((projId) => {
        authMap[projId] = { source: 'directive', label: `Town Directive: ${d.title}` };
      });
    }
  });

  if (!st.isReserveLot) {
    approvedPermits.forEach((p) => {
      if (p.stationId === st.id && !authMap[p.projectType]) {
        authMap[p.projectType] = { source: 'permit', permitId: p.id, label: 'Town Council Expansion Permit' };
      }
    });
  }

  return authMap;
}

export function getDirectiveProgress({ directive, stations, fleet }) {
  const st = stations.find((s) => s.id === directive.stationId);
  if (!st) return { bayReady: false, unitReady: false, canClaim: false };
  let bayReady = false;
  if (directive.reqAerialLift) {
    bayReady = Boolean(st.hasAerialLift) && !st.construction;
  } else if (directive.targetMaintenanceBays) {
    bayReady = (st.maintenanceBays || 2) >= directive.targetMaintenanceBays && !st.construction;
  } else {
    bayReady = st.bays >= directive.targetBays && st.aerialBays >= directive.targetAerialBays && !st.construction;
  }
  const activeUnitsHere = fleet.filter((u) => u.stationId === st.id && u.status === 'Active');

  let unitReady = true;
  if (directive.reqUnitType === 'aerial') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && isAerial(u.category));
  } else if (directive.reqUnitType === 'heavy-rescue') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && isHeavyRescue(u.category));
  } else if (directive.reqUnitType === 'ambulance') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && u.category === 'ambulance');
  } else if (directive.reqUnitType === 'brush-or-ems') {
    unitReady = activeUnitsHere.some(
      (u) => u.role === 'Frontline' && (isBrush(u.category) || u.category === 'ambulance')
    );
  } else if (directive.reqUnitType === 'tanker') {
    unitReady = activeUnitsHere.some((u) => u.role === 'Frontline' && isTanker(u.category));
  } else if (directive.reqUnitType === 'any4') {
    unitReady = activeUnitsHere.filter((u) => !isCommandSuv(u.category)).length >= 4;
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
      : isBrush(category)
      ? 'Brush'
      : isTanker(category)
      ? 'Tanker'
      : isHazMat(category)
      ? 'HazMat'
      : isCommandSuv(category)
      ? 'Battalion'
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
      : isCommandSuv(u.category)
      ? 26000
      : isBrush(u.category)
      ? 68000
      : isTanker(u.category)
      ? 125000
      : isHazMat(u.category)
      ? 160000
      : isAerial(u.category)
      ? 185000
      : isHeavyRescue(u.category)
      ? 150000
      : 120000;
  return Math.max(8000, Math.round(base * (u.condition / 100) * Math.max(0.24, 1 - age * 0.032)));
}

export function getRefurbCost(u) {
  return u.category === 'ambulance'
    ? 110000
    : isCommandSuv(u.category)
    ? 38000
    : isBrush(u.category)
    ? 85000
    : isTanker(u.category)
    ? 210000
    : isHazMat(u.category)
    ? 285000
    : isAerial(u.category)
    ? 330000
    : isHeavyRescue(u.category)
    ? 265000
    : 225000;
}

export function getOverhaulCost(u) {
  return u.category === 'ambulance'
    ? 14000
    : isCommandSuv(u.category)
    ? 8500
    : isBrush(u.category)
    ? 12500
    : isTanker(u.category)
    ? 22000
    : isHazMat(u.category)
    ? 27500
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
  builderUpfit = 'standard',
  quantity = 1,
  loyaltyDiscountPct = 0,
  bundleDiscountPct = 0,
  supplyCrunchActive = false
}) {
  const cat = selectedModel.category;
  const isAmb = cat === 'ambulance';
  const isHR = isHeavyRescue(cat);
  const isBr = isBrush(cat);
  const isTnk = isTanker(cat);
  const isHm = isHazMat(cat);
  const isSuv = isCommandSuv(cat);
  const isCustomCab = String(selectedModel.chassis || '').toLowerCase().includes('custom');
  const standardizable = isOemStandardizable(cat);

  const effectiveQty = standardizable ? Math.max(1, Math.min(4, Number(quantity) || 1)) : 1;
  const effectiveLoyaltyPct = standardizable ? loyaltyDiscountPct : 0;
  const effectiveBundlePct = standardizable ? bundleDiscountPct : 0;

  const cabObj = CAB_OPTIONS.find((c) => c.id === builderCab) || CAB_OPTIONS[0];
  const pumpObj = PUMP_OPTIONS.find((p) => p.gpm === builderPump) || PUMP_OPTIONS[1];
  const tankObj = TANK_OPTIONS.find((t) => t.gal === builderTank) || TANK_OPTIONS[1];
  const bodyObj = BODY_OPTIONS.find((b) => b.id === builderBody) || BODY_OPTIONS[0];
  const brushTankObj = BRUSH_TANK_OPTIONS.find((t) => t.gal === builderTank) || BRUSH_TANK_OPTIONS[1];
  const brushUpfitObj = BRUSH_UPFIT_OPTIONS.find((o) => o.id === builderUpfit) || BRUSH_UPFIT_OPTIONS[0];
  const tankerTankObj = TANKER_TANK_OPTIONS.find((t) => t.gal === builderTank) || TANKER_TANK_OPTIONS[2];
  const tankerPumpObj = TANKER_PUMP_OPTIONS.find((p) => p.gpm === builderPump) || TANKER_PUMP_OPTIONS[1];
  const hazmatTechObj = HAZMAT_TECH_OPTIONS.find((o) => o.id === builderUpfit) || HAZMAT_TECH_OPTIONS[0];
  const suvUpfitObj = SUV_UPFIT_OPTIONS.find((o) => o.id === builderUpfit) || SUV_UPFIT_OPTIONS[0];

  let extraCost = 0;
  let buildMod = 0;
  let durMod = 0;
  let cabLabel = selectedModel.chassis || 'Standard';
  let bodyLabel = 'Extruded Aluminum';
  let upfitLabel = null;

  if (isAmb) {
    extraCost = 0;
  } else if (isSuv) {
    extraCost = suvUpfitObj.cost;
    buildMod = suvUpfitObj.buildMod;
    durMod = suvUpfitObj.durMod;
    bodyLabel = 'Pursuit Command Upfit';
    upfitLabel = suvUpfitObj.label;
  } else if (isBr) {
    extraCost = brushTankObj.cost + brushUpfitObj.cost;
    buildMod = brushUpfitObj.buildMod;
    durMod = brushUpfitObj.durMod;
    bodyLabel = 'Heavy Wildland Aluminum';
    upfitLabel = brushUpfitObj.label;
  } else if (isTnk) {
    extraCost =
      (isCustomCab ? cabObj.cost : 0) +
      tankerTankObj.cost +
      tankerPumpObj.cost +
      bodyObj.cost;
    buildMod = isCustomCab ? cabObj.buildMod : 0;
    durMod = bodyObj.durMod;
    cabLabel = isCustomCab ? cabObj.label : selectedModel.chassis;
    bodyLabel = bodyObj.label;
  } else if (isHm) {
    extraCost = (isCustomCab ? cabObj.cost : 0) + bodyObj.cost + hazmatTechObj.cost;
    buildMod = (isCustomCab ? cabObj.buildMod : 0) + hazmatTechObj.buildMod;
    durMod = bodyObj.durMod + hazmatTechObj.durMod;
    cabLabel = isCustomCab ? cabObj.label : selectedModel.chassis;
    bodyLabel = bodyObj.label;
    upfitLabel = hazmatTechObj.label;
  } else {
    extraCost =
      cabObj.cost +
      (isHR ? 0 : pumpObj.cost) +
      (isEngine(cat) ? tankObj.cost : 0) +
      bodyObj.cost;
    buildMod = cabObj.buildMod;
    durMod = bodyObj.durMod;
    cabLabel = cabObj.label;
    bodyLabel = bodyObj.label;
  }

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
    selectedModel.buildMonths + buildMod + (supplyCrunchActive ? 4 : 0);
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
    cabLabel,
    bodyLabel,
    upfitLabel,
    durability: selectedModel.durability + durMod
  };
}

export function computeFleetAnalytics({ fleet, stations, currentYear, monthIndex = 0, leases, activeEffects = [] }) {
  const activeEngineReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isEngine(u.category)).length;
  const activeEmsReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && u.category === 'ambulance').length;
  const activeAerialReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isAerial(u.category)).length;
  const activeHrReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isHeavyRescue(u.category)).length;
  const activeBrushReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isBrush(u.category)).length;
  const activeTankerReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isTanker(u.category)).length;
  const activeHazmatReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isHazMat(u.category)).length;
  const activeSuvReserves = fleet.filter((u) => u.role === 'Reserve' && u.status === 'Active' && isCommandSuv(u.category)).length;

  const availReserves = {
    engine: activeEngineReserves,
    aerial: activeAerialReserves,
    ems: activeEmsReserves,
    heavyRescue: activeHrReserves,
    brush: activeBrushReserves,
    tanker: activeTankerReserves,
    hazmat: activeHazmatReserves,
    commandSuv: activeSuvReserves
  };

  const coverageGaps = [];
  const stationStatus = {};

  stations.forEach((st) => {
    const unitsHere = fleet.filter((u) => u.stationId === st.id);
    if (st.isReserveLot) {
      stationStatus[st.id] = { pct: 100, gapsHere: [], backfilled: false, bayCount: unitsHere.length, isReserveLot: true };
      return;
    }

    const needs = getEffectiveStationNeeds(st, monthIndex);
    const activeFront = unitsHere.filter((u) => u.role === 'Frontline' && u.status === 'Active');
    const checks = [
      { key: 'engine', label: 'Engine', have: activeFront.filter((u) => isEngine(u.category)).length },
      { key: 'aerial', label: 'Aerial', have: activeFront.filter((u) => isAerial(u.category)).length },
      { key: 'ems', label: 'Medic', have: activeFront.filter((u) => u.category === 'ambulance').length },
      { key: 'heavyRescue', label: 'Heavy Rescue', have: activeFront.filter((u) => isHeavyRescue(u.category)).length },
      { key: 'brush', label: 'Brush Truck', have: activeFront.filter((u) => isBrush(u.category)).length },
      { key: 'tanker', label: 'Tanker', have: activeFront.filter((u) => isTanker(u.category)).length },
      { key: 'hazmat', label: 'HazMat / Cmd', have: activeFront.filter((u) => isHazMat(u.category)).length },
      { key: 'commandSuv', label: 'Battalion SUV', have: activeFront.filter((u) => isCommandSuv(u.category)).length }
    ];

    let backfilled = false;
    const gapsHere = [];
    let totalReq = 0;

    checks.forEach((chk) => {
      const req = needs[chk.key] || 0;
      if (req <= 0) return;
      totalReq += req;
      let deficit = Math.max(0, req - chk.have);
      while (deficit > 0 && (availReserves[chk.key] || 0) > 0) {
        availReserves[chk.key] -= 1;
        deficit -= 1;
        backfilled = true;
      }
      if (deficit > 0) {
        gapsHere.push(chk.label);
      }
    });

    gapsHere.forEach((g) => coverageGaps.push(`${st.name.split('—')[0].trim()} missing ${g}`));

    const metCount = Math.max(0, totalReq - gapsHere.length);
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
  let pts = 72;
  pts -= Math.max(0, Math.round((Number(avgAge) - 8) * 1.8));
  pts += Math.round((avgCond - 65) * 0.35);
  if (!frontline.some((u) => isAerial(u.category) && u.status === 'Active')) pts -= 15;
  if (frontline.some((u) => isHeavyRescue(u.category) && u.status === 'Active')) pts += 3;
  if (frontline.some((u) => isBrush(u.category) && u.status === 'Active')) pts += 2;
  if (frontline.some((u) => isTanker(u.category) && u.status === 'Active')) pts += 2;
  if (frontline.some((u) => isHazMat(u.category) && u.status === 'Active')) pts += 2;
  if (frontline.some((u) => isCommandSuv(u.category) && u.status === 'Active')) pts += 2;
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
    pendingRepairCount: fleet.filter((u) => u.status === 'Pending Repair').length,
    onLoanCount: fleet.filter((u) => u.status === 'On Loan').length,
    coldStorageCount: fleet.filter((u) => u.status === 'Cold Storage' || u.status === 'Recommissioning').length,
    partsDonorCount: fleet.filter((u) => u.status === 'Parts Donor').length
  };
}

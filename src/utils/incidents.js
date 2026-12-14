import {
  isAerial,
  isBrush,
  isCommandSuv,
  isEngine,
  isHazMat,
  isHeavyRescue,
  isTanker
} from './format.js';
import { isFireApparatus } from './standardization.js';

export const STATION_FALLBACK_PROFILES = {
  st1: { wearFactor: 1.18, fireMin: 42, fireMax: 56, emsMin: 130, emsMax: 160 },
  st2: { wearFactor: 1.0, fireMin: 30, fireMax: 42, emsMin: 95, emsMax: 120 },
  st3: { wearFactor: 0.83, fireMin: 16, fireMax: 26, emsMin: 50, emsMax: 72 },
  st4: { wearFactor: 0.75, fireMin: 0, fireMax: 0, emsMin: 0, emsMax: 0 }
};

export const INITIAL_STATION_CALL_STATS = {
  st1: { fire: 49, ems: 146, total: 195 },
  st2: { fire: 36, ems: 108, total: 144 },
  st3: { fire: 21, ems: 61, total: 82 },
  st4: { fire: 0, ems: 0, total: 0 }
};

export function getStationWearFactor(station) {
  if (!station) return 1.0;
  if (typeof station.wearFactor === 'number') return station.wearFactor;
  return STATION_FALLBACK_PROFILES[station.id]?.wearFactor ?? (station.isReserveLot ? 0.75 : 1.0);
}

export function getStationCallProfile(station) {
  if (!station || station.isReserveLot) {
    return { fireMin: 0, fireMax: 0, emsMin: 0, emsMax: 0 };
  }
  if (station.callProfile) return station.callProfile;
  return (
    STATION_FALLBACK_PROFILES[station.id] || {
      fireMin: 24,
      fireMax: 36,
      emsMin: 75,
      emsMax: 100
    }
  );
}

export function estimateUnitRunsFallback(unit, currentYear) {
  if (typeof unit.runs === 'number' && !Number.isNaN(unit.runs)) {
    return unit.runs;
  }
  const age = Math.max(0, currentYear - (unit.year || currentYear));
  if (age === 0 && (unit.mileage || 0) < 1000) return 0;
  const miles = unit.mileage || age * 6500;
  if (unit.category === 'ambulance') return Math.round(miles * 0.082);
  if (isAerial(unit.category)) return Math.round(miles * 0.09);
  return Math.round(miles * 0.105);
}

export function rollInitialIncidentCooldown() {
  return 2 + Math.floor(Math.random() * 2); // 2 or 3 months
}

export function rollNextIncidentCooldown() {
  return 2 + Math.floor(Math.random() * 4); // 2 to 5 months
}

function randBetween(min, max) {
  return min + Math.random() * (max - min);
}

function getSeasonMultiplier(monthOfYear) {
  // Winter peak (Dec, Jan, Feb) & Summer peak (Jun, Jul, Aug)
  if (monthOfYear === 11 || monthOfYear === 0 || monthOfYear === 1) return 1.07;
  if (monthOfYear === 5 || monthOfYear === 6 || monthOfYear === 7) return 1.05;
  return 0.96;
}

export function generateMonthlyStationCalls(stations, monthOfYear) {
  const seasonMult = getSeasonMultiplier(monthOfYear);
  const stats = {};

  stations.forEach((st) => {
    if (st.isReserveLot) {
      stats[st.id] = { fire: 0, ems: 0, total: 0 };
      return;
    }
    const prof = getStationCallProfile(st);
    const fire = Math.max(
      prof.fireMin,
      Math.min(
        Math.round(prof.fireMax * 1.12),
        Math.round(randBetween(prof.fireMin, prof.fireMax) * seasonMult)
      )
    );
    const ems = Math.max(
      prof.emsMin,
      Math.min(
        Math.round(prof.emsMax * 1.12),
        Math.round(randBetween(prof.emsMin, prof.emsMax) * seasonMult)
      )
    );
    stats[st.id] = { fire, ems, total: fire + ems };
  });

  return stats;
}

export function computeUnitMonthlyRuns({ unit, stationCallStats, fleet }) {
  if (unit.status !== 'Active') return 0;

  const stCalls = stationCallStats[unit.stationId] || { fire: 0, ems: 0, total: 0 };
  const totalDeptFire = Object.values(stationCallStats).reduce((s, c) => s + (c.fire || 0), 0);

  if (unit.role === 'Reserve') {
    const shopFrontlineSameType = fleet.filter(
      (u) =>
        u.role === 'Frontline' &&
        (u.status === 'In Shop' || u.status === 'Pending Repair') &&
        ((isEngine(unit.category) && isEngine(u.category)) ||
          (isAerial(unit.category) && isAerial(u.category)) ||
          (unit.category === 'ambulance' && u.category === 'ambulance') ||
          (isHeavyRescue(unit.category) && isHeavyRescue(u.category)))
    ).length;

    const baseReserve = unit.category === 'ambulance' ? randBetween(9, 18) : randBetween(5, 13);
    const backfillBoost = shopFrontlineSameType > 0 ? randBetween(14, 28) * shopFrontlineSameType : 0;
    return Math.round(baseReserve + backfillBoost);
  }

  // Frontline multi-unit co-response logic
  const activeFrontSameStation = fleet.filter(
    (u) => u.stationId === unit.stationId && u.role === 'Frontline' && u.status === 'Active'
  );

  if (unit.category === 'ambulance') {
    const medicsHere = Math.max(
      1,
      activeFrontSameStation.filter((u) => u.category === 'ambulance').length
    );
    const shareFactor = medicsHere === 1 ? 0.96 : 0.62 / Math.pow(medicsHere - 1, 0.25);
    const districtEmsRuns = stCalls.ems * shareFactor;
    const fireStandbyAndMutual = stCalls.fire * randBetween(0.2, 0.34) + randBetween(6, 14);
    return Math.max(12, Math.round(districtEmsRuns + fireStandbyAndMutual));
  }

  if (isAerial(unit.category)) {
    const aerialsHere = Math.max(
      1,
      activeFrontSameStation.filter((u) => isAerial(u.category)).length
    );
    const districtFireRuns = (stCalls.fire * randBetween(0.74, 0.9)) / Math.sqrt(aerialsHere);
    const citywideBoxAlarms = totalDeptFire * randBetween(0.14, 0.24);
    return Math.max(8, Math.round(districtFireRuns + citywideBoxAlarms));
  }

  if (isHeavyRescue(unit.category)) {
    const districtRuns = stCalls.fire * randBetween(0.62, 0.8);
    const citywideTechRuns = totalDeptFire * randBetween(0.16, 0.26) + randBetween(5, 10);
    return Math.max(10, Math.round(districtRuns + citywideTechRuns));
  }

  if (isBrush(unit.category)) {
    const brushRuns = stCalls.fire * randBetween(0.35, 0.55) + randBetween(4, 12);
    return Math.max(6, Math.round(brushRuns));
  }

  if (isTanker(unit.category)) {
    const districtFire = stCalls.fire * randBetween(0.55, 0.75);
    const shuttleCalls = totalDeptFire * randBetween(0.12, 0.22);
    return Math.max(8, Math.round(districtFire + shuttleCalls));
  }

  if (isHazMat(unit.category)) {
    const techCalls = totalDeptFire * randBetween(0.18, 0.3) + randBetween(4, 9);
    return Math.max(8, Math.round(techCalls));
  }

  if (isCommandSuv(unit.category)) {
    const commandRuns = totalDeptFire * randBetween(0.45, 0.65) + randBetween(12, 22);
    return Math.max(18, Math.round(commandRuns));
  }

  // Engines & Rescue-Pumpers (co-respond on Fire + high-acuity EMS ALS first response + mutual support)
  const enginesHere = Math.max(
    1,
    activeFrontSameStation.filter((u) => isEngine(u.category)).length
  );
  const fireShare = enginesHere === 1 ? randBetween(0.88, 1.0) : randBetween(0.62, 0.78);
  const emsFirstResponse = stCalls.ems * randBetween(0.28, 0.42) / Math.sqrt(enginesHere);
  const mutualSupport = randBetween(4, 11);
  return Math.max(12, Math.round(stCalls.fire * fireShare + emsFirstResponse + mutualSupport));
}

// ============================================================================
// MAJOR INCIDENTS (5 TO 8+ TRUCKS • STRICT SPECIALTY SLOTS • 2-ALARM TO 4-ALARM)
// ============================================================================
function slotMatcher(slotType, unit) {
  if (slotType === 'engine') return isEngine(unit.category);
  if (slotType === 'aerial') return isAerial(unit.category);
  if (slotType === 'ambulance') return unit.category === 'ambulance';
  if (slotType === 'heavy-rescue') return isHeavyRescue(unit.category);
  if (slotType === 'brush') return isBrush(unit.category);
  if (slotType === 'tanker') return isTanker(unit.category);
  if (slotType === 'hazmat') return isHazMat(unit.category);
  if (slotType === 'command-suv') return isCommandSuv(unit.category);
  if (slotType === 'any-fire') return isFireApparatus(unit.category) && !isCommandSuv(unit.category);
  return false;
}

function getMajorIncidentScenarios(monthOfYear, monthIndex = 0) {
  const isWinter = monthOfYear === 10 || monthOfYear === 11 || monthOfYear <= 2; // Nov - Mar
  const isDrySeason = monthOfYear >= 3 && monthOfYear <= 9; // Apr - Oct

  const scenarios = [
    // --- 2-ALARM (5 TRUCKS) ---
    {
      id: 'commercial-fire',
      alarmTier: '2-Alarm',
      minMonth: 0,
      title: '2-Alarm Downtown Commercial Structure Fire',
      location: 'Downtown Commercial Core',
      slots: [
        { type: 'aerial', label: 'Aerial / Tower', preferCategory: 'tower-ladder' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const tower = responders.find((u) => u.category === 'tower-ladder');
        return tower ? `${tower.callsign} Master Stream Bonus` : null;
      }
    },
    {
      id: 'i91-pileup',
      alarmTier: '2-Alarm',
      minMonth: 0,
      title: 'I-91 Multi-Vehicle Tractor-Trailer Extrication',
      location: 'I-91 Highway Corridor',
      slots: [
        { type: 'heavy-rescue', label: 'Heavy Rescue' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'ambulance', label: 'Medic' }
      ],
      specialtyCheck: (responders) => {
        const hr = responders.find((u) => isHeavyRescue(u.category));
        return hr ? `${hr.callsign} Heavy Extrication Bonus` : null;
      }
    },
    {
      id: 'ems-surge',
      alarmTier: '2-Alarm',
      minMonth: 0,
      title: isWinter ? 'Citywide Winter Storm EMS Surge' : 'Citywide Severe Weather EMS Surge',
      location: 'Citywide Dispatch',
      slots: [
        { type: 'ambulance', label: 'Medic' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'engine', label: 'Engine (ALS)' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const suv = responders.find((u) => isCommandSuv(u.category) && u.upfitOption === 'tactical-command');
        return suv ? `${suv.callsign} Tactical Triage Command Bonus` : null;
      }
    },
    {
      id: 'north-hills-brush',
      alarmTier: '2-Alarm',
      minMonth: 0,
      title: isDrySeason ? 'North Hills Wind-Driven Brush & Structure Threat' : 'Reservoir Ridge Grass & Barn Fire',
      location: 'North Hills & Reservoir',
      slots: [
        { type: 'brush', label: 'Brush / Wildland' },
        { type: 'tanker', label: 'Tanker / Tender' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' }
      ],
      specialtyCheck: (responders) => {
        const offroad = responders.find((u) => isBrush(u.category) && u.upfitOption === 'offroad-turret');
        return offroad ? `${offroad.callsign} Off-Road Bumper Turret Bonus` : null;
      }
    },

    // --- 3-ALARM (6–7 TRUCKS) ---
    {
      id: 'westside-warehouse',
      alarmTier: '3-Alarm',
      minMonth: 0,
      title: '3-Alarm Westside Industrial Warehouse Fire',
      location: 'Westside Industrial Park',
      slots: [
        { type: 'aerial', label: 'Aerial / Tower', preferCategory: 'tower-ladder' },
        { type: 'heavy-rescue', label: 'Heavy Rescue' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' }
      ],
      specialtyCheck: (responders) => {
        const hr = responders.find((u) => isHeavyRescue(u.category));
        const tower = responders.find((u) => u.category === 'tower-ladder');
        if (hr && tower) return `${tower.callsign} & ${hr.callsign} Specialty Strike Bonus`;
        if (tower) return `${tower.callsign} Master Stream Bonus`;
        return null;
      }
    },
    {
      id: 'i91-hazmat-spill',
      alarmTier: '3-Alarm',
      minMonth: 0,
      title: '3-Alarm I-91 Chemical Tanker Rollover & HazMat',
      location: 'I-91 Exit 14 Interchange',
      slots: [
        { type: 'hazmat', label: 'HazMat / Command' },
        { type: 'heavy-rescue', label: 'Heavy Rescue' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const hm = responders.find((u) => isHazMat(u.category) && u.upfitOption === 'command-mast');
        return hm ? `${hm.callsign} Mobile Command Mast Bonus` : null;
      }
    },
    {
      id: 'reservoir-estate-fire',
      alarmTier: '3-Alarm',
      minMonth: 0,
      title: '3-Alarm Non-Hydrant Reservoir Estate Fire',
      location: 'Upper Reservoir District',
      slots: [
        { type: 'tanker', label: 'Tanker / Tender' },
        { type: 'brush', label: 'Brush / Wildland' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' }
      ],
      specialtyCheck: (responders) => {
        const bigTanker = responders.find((u) => isTanker(u.category) && (u.tankGal || 0) >= 3000);
        return bigTanker ? `${bigTanker.callsign} 3,000-Gal Shuttle Bonus` : null;
      }
    },
    {
      id: 'mill-district-box',
      alarmTier: '3-Alarm',
      minMonth: 6,
      title: '3-Alarm Mill District Multi-Structure Box',
      location: 'Historic Mill District',
      slots: [
        { type: 'aerial', label: 'Aerial / Tower', preferCategory: 'tower-ladder' },
        { type: 'aerial', label: '2nd Aerial / Ladder' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const tower = responders.find((u) => u.category === 'tower-ladder');
        return tower ? `${tower.callsign} Elevated Master Stream Bonus` : null;
      }
    },
    {
      id: 'wui-wildfire',
      alarmTier: '3-Alarm',
      minMonth: 6,
      title: '3-Alarm North Hills Wildland-Urban Interface Fire',
      location: 'North Hills Ridge & Pines',
      slots: [
        { type: 'brush', label: 'Brush / Wildland' },
        { type: 'tanker', label: 'Tanker / Tender' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const offroad = responders.find((u) => isBrush(u.category) && u.upfitOption === 'offroad-turret');
        return offroad ? `${offroad.callsign} Wildland Pump-and-Roll Bonus` : null;
      }
    },

    // --- 4-ALARM REGIONAL EMERGENCIES (8 TRUCKS • Year 2+) ---
    {
      id: 'rail-derailment',
      alarmTier: '4-Alarm',
      minMonth: 12,
      title: '4-Alarm Commuter Rail Derailment & Mass Casualty',
      location: 'Westside Rail Junction',
      slots: [
        { type: 'hazmat', label: 'HazMat / Command' },
        { type: 'heavy-rescue', label: 'Heavy Rescue' },
        { type: 'aerial', label: 'Aerial / Tower' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const hm = responders.find((u) => isHazMat(u.category) && u.upfitOption === 'command-mast');
        return hm ? `${hm.callsign} Unified Command Post Bonus` : null;
      }
    },
    {
      id: 'downtown-conflagration',
      alarmTier: '4-Alarm',
      minMonth: 12,
      title: '4-Alarm Downtown Block Conflagration',
      location: 'Main Street & Downtown Core',
      slots: [
        { type: 'aerial', label: 'Aerial / Tower', preferCategory: 'tower-ladder' },
        { type: 'aerial', label: '2nd Aerial / Ladder' },
        { type: 'heavy-rescue', label: 'Heavy Rescue' },
        { type: 'tanker', label: 'Tanker / Tender' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'command-suv', label: 'Battalion SUV' }
      ],
      specialtyCheck: (responders) => {
        const tower = responders.find((u) => u.category === 'tower-ladder');
        const bigTanker = responders.find((u) => isTanker(u.category) && (u.tankGal || 0) >= 3000);
        if (tower && bigTanker) return `${tower.callsign} & ${bigTanker.callsign} Water-Supply Master Stream Bonus`;
        if (tower) return `${tower.callsign} Master Stream Bonus`;
        return null;
      }
    }
  ];

  return scenarios.filter((s) => monthIndex >= (s.minMonth || 0));
}

export function resolveMajorIncident({ fleet, monthOfYear, monthLabel, monthIndex = 0 }) {
  const scenarios = getMajorIncidentScenarios(monthOfYear, monthIndex);
  const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];

  const availablePool = fleet
    .filter((u) => u.status === 'Active')
    .sort((a, b) => {
      // Prioritize Frontline over Reserve, then higher condition
      if (a.role !== b.role) return a.role === 'Frontline' ? -1 : 1;
      return (b.condition || 0) - (a.condition || 0);
    });

  const usedIds = new Set();
  const assignments = [];
  const respondingUnits = [];

  scenario.slots.forEach((slot) => {
    const candidates = availablePool.filter((u) => !usedIds.has(u.id) && slotMatcher(slot.type, u));
    let chosen = null;
    if (candidates.length > 0) {
      if (slot.preferCategory) {
        chosen =
          candidates.find((u) => u.role === 'Frontline' && u.category === slot.preferCategory) ||
          candidates.find((u) => u.category === slot.preferCategory) ||
          candidates[0];
      } else {
        chosen = candidates[0];
      }
    }

    if (chosen) {
      usedIds.add(chosen.id);
      respondingUnits.push(chosen);
      assignments.push({
        filled: true,
        requiredLabel: slot.label,
        unitId: chosen.id,
        callsign: chosen.callsign,
        role: chosen.role,
        category: chosen.category
      });
    } else {
      assignments.push({
        filled: false,
        requiredLabel: slot.label,
        mutualAid: true
      });
    }
  });

  const totalSlots = scenario.slots.length;
  const missingCount = assignments.filter((a) => !a.filled).length;
  const fullResponse = missingCount === 0;

  let approvalDelta = 0;
  let operatingDelta = 0;
  let specialtyBonusLabel = null;

  if (fullResponse) {
    // Toned-down Approval (+2 to +3) so climbing into the 85–100% elite tier takes sustained excellence
    approvalDelta = scenario.alarmTier === '4-Alarm' ? 3 : 2;
    const baseOp = scenario.alarmTier === '4-Alarm' ? 28000 : scenario.alarmTier === '3-Alarm' ? 22000 : 16000;
    operatingDelta = baseOp + Math.floor(Math.random() * 7) * 1000;

    const specBonus = scenario.specialtyCheck(respondingUnits);
    if (specBonus) {
      specialtyBonusLabel = specBonus;
      approvalDelta += 1;
      operatingDelta += 8000;
    }
  } else {
    // Scaled Mutual Aid penalty per missing slot (capped cleanly so an early 3-Alarm shortfall stings without bankrupting)
    approvalDelta = -Math.min(7, missingCount * 2);
    operatingDelta = -Math.min(45000, missingCount * 10000);
  }

  return {
    report: {
      id: `inc-${Date.now()}`,
      alarmTier: scenario.alarmTier,
      totalSlots,
      title: scenario.title,
      location: scenario.location,
      monthLabel,
      fullResponse,
      missingCount,
      assignments,
      specialtyBonusLabel,
      approvalDelta,
      operatingDelta
    },
    respondingUnitIds: usedIds
  };
}

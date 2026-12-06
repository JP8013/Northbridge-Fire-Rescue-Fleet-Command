import { isAerial, isEngine, isHeavyRescue } from './format.js';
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
  if (unit.status === 'In Shop') return 0;

  const stCalls = stationCallStats[unit.stationId] || { fire: 0, ems: 0, total: 0 };
  const totalDeptFire = Object.values(stationCallStats).reduce((s, c) => s + (c.fire || 0), 0);

  if (unit.role === 'Reserve') {
    const shopFrontlineSameType = fleet.filter(
      (u) =>
        u.role === 'Frontline' &&
        u.status === 'In Shop' &&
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
// 5-TRUCK MAJOR INCIDENTS (DEPARTMENT-WIDE POOL)
// ============================================================================
function slotMatcher(slotType, unit) {
  if (slotType === 'engine') return isEngine(unit.category);
  if (slotType === 'aerial') return isAerial(unit.category);
  if (slotType === 'ambulance') return unit.category === 'ambulance';
  if (slotType === 'rescue-or-engine') return isHeavyRescue(unit.category) || isEngine(unit.category);
  if (slotType === 'aerial-rescue-or-engine') {
    return isAerial(unit.category) || isHeavyRescue(unit.category) || isEngine(unit.category);
  }
  if (slotType === 'any-fire') return isFireApparatus(unit.category);
  return false;
}

function getMajorIncidentScenarios(monthOfYear) {
  const isWinter = monthOfYear === 10 || monthOfYear === 11 || monthOfYear <= 2; // Nov - Mar
  return [
    {
      id: 'commercial-fire',
      title: '3-Alarm Downtown Commercial Fire',
      location: 'Downtown Commercial Core',
      slots: [
        { type: 'aerial', label: 'Aerial / Tower', preferCategory: 'tower-ladder' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'any-fire', label: 'Fire Apparatus', preferCategory: 'tower-ladder' }
      ],
      specialtyCheck: (responders) => {
        const tower = responders.find((u) => u.category === 'tower-ladder');
        return tower ? `${tower.callsign} Master Stream Bonus` : null;
      }
    },
    {
      id: 'i91-pileup',
      title: 'I-91 Multi-Vehicle Tractor-Trailer Pileup',
      location: 'I-91 Highway Corridor',
      slots: [
        { type: 'rescue-or-engine', label: 'Rescue / Engine', preferCategory: 'heavy-rescue' },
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
      id: 'westside-warehouse',
      title: '2-Alarm Westside Industrial Warehouse Fire',
      location: 'Westside Industrial Park',
      slots: [
        { type: 'aerial', label: 'Aerial / Tower', preferCategory: 'tower-ladder' },
        { type: 'rescue-or-engine', label: 'Rescue / Engine', preferCategory: 'heavy-rescue' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' }
      ],
      specialtyCheck: (responders) => {
        const hr = responders.find((u) => isHeavyRescue(u.category));
        const tower = responders.find((u) => u.category === 'tower-ladder');
        if (hr && tower) return `${tower.callsign} & ${hr.callsign} Specialty Strike Bonus`;
        if (hr) return `${hr.callsign} Technical Rescue Bonus`;
        if (tower) return `${tower.callsign} Master Stream Bonus`;
        return null;
      }
    },
    {
      id: 'ems-surge',
      title: isWinter ? 'Citywide Winter Storm EMS Surge' : 'Citywide Severe Weather EMS Surge',
      location: 'Citywide Dispatch',
      slots: [
        { type: 'ambulance', label: 'Medic' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'engine', label: 'Engine (ALS)' },
        { type: 'engine', label: 'Engine (ALS)' }
      ],
      specialtyCheck: () => null
    },
    {
      id: 'north-hills-brush',
      title: 'North Hills Wind-Driven Brush & Structure Threat',
      location: 'North Hills & Reservoir',
      slots: [
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'engine', label: 'Engine' },
        { type: 'ambulance', label: 'Medic' },
        { type: 'aerial-rescue-or-engine', label: 'Aerial / Rescue / Engine' }
      ],
      specialtyCheck: () => null
    }
  ];
}

export function resolveMajorIncident({ fleet, monthOfYear, monthLabel }) {
  const scenarios = getMajorIncidentScenarios(monthOfYear);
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

  const missingCount = assignments.filter((a) => !a.filled).length;
  const fullResponse = missingCount === 0;

  let approvalDelta = 0;
  let operatingDelta = 0;
  let specialtyBonusLabel = null;

  if (fullResponse) {
    approvalDelta = 3 + Math.floor(Math.random() * 3); // +3 to +5
    operatingDelta = (15 + Math.floor(Math.random() * 16)) * 1000; // +$15k to +$30k

    const specBonus = scenario.specialtyCheck(respondingUnits);
    if (specBonus) {
      specialtyBonusLabel = specBonus;
      approvalDelta += 2;
      operatingDelta += 10000;
    }
  } else {
    // Linear Mutual Aid penalty scaling per missing slot
    if (missingCount === 1) {
      approvalDelta = -4;
      operatingDelta = -20000;
    } else if (missingCount === 2) {
      approvalDelta = -7;
      operatingDelta = -40000;
    } else {
      approvalDelta = -10;
      operatingDelta = -60000;
    }
  }

  return {
    report: {
      id: `inc-${Date.now()}`,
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

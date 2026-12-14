export const INITIAL_STATIONS = [
  {
    id: 'st1',
    name: 'Station 1 — Downtown HQ',
    district: 'Commercial Core & High-Rise',
    bays: 3,
    aerialBays: 1,
    maxBays: 6,
    isReserveLot: false,
    wearFactor: 1.18,
    callProfile: { fireMin: 42, fireMax: 56, emsMin: 130, emsMax: 160 },
    needs: { engine: 1, aerial: 1, ems: 1 },
    construction: null
  },
  {
    id: 'st2',
    name: 'Station 2 — Westside',
    district: 'Industrial Park & I-91 Corridor',
    bays: 3,
    aerialBays: 0,
    maxBays: 6,
    isReserveLot: false,
    wearFactor: 1.0,
    callProfile: { fireMin: 30, fireMax: 42, emsMin: 95, emsMax: 120 },
    needs: { engine: 1, aerial: 0, ems: 1 },
    construction: null
  },
  {
    id: 'st3',
    name: 'Station 3 — North Hills',
    district: 'Suburban Residential & Reservoir',
    bays: 2,
    aerialBays: 0,
    maxBays: 5,
    isReserveLot: false,
    wearFactor: 0.83,
    callProfile: { fireMin: 16, fireMax: 26, emsMin: 50, emsMax: 72 },
    needs: { engine: 1, aerial: 0, ems: 0 },
    construction: null
  },
  {
    id: 'st4',
    name: 'The Yard — Fleet Maintenance & Reserve Facility',
    district: 'Heavy Apparatus Shop & 6-Stall Reserve Facility',
    bays: 6,
    aerialBays: 6,
    maxBays: 6,
    isReserveLot: true,
    isYard: true,
    maintenanceBays: 2,
    maxMaintenanceBays: 3,
    hasAerialLift: false,
    wearFactor: 0.75,
    callProfile: { fireMin: 0, fireMax: 0, emsMin: 0, emsMax: 0 },
    needs: { engine: 0, aerial: 0, ems: 0 },
    construction: null
  }
];

export const STATION_PROJECTS = {
  'upgrade-aerial': {
    id: 'upgrade-aerial',
    label: 'Upgrade Bay to Aerial-Sized',
    cost: 240000,
    months: 10,
    disruptedBays: 1,
    desc: 'Raises door clearance & deepens 1 existing stall to house Ladders/Towers. Closes 1 bay during work (10m).'
  },
  'add-standard': {
    id: 'add-standard',
    label: 'Build New Standard Bay',
    cost: 440000,
    months: 14,
    disruptedBays: 0,
    desc: 'Constructs +1 standard stall for Engines, Rescues, Brush, Tankers, HazMat, or Medics (14m).'
  },
  'add-aerial': {
    id: 'add-aerial',
    label: 'Build New Aerial-Sized Bay',
    cost: 650000,
    months: 18,
    disruptedBays: 0,
    desc: 'Constructs +1 oversized stall with high doors & reinforced slab for Aerial Ladders or Towers (18m).'
  },
  'yard-aerial-lift': {
    id: 'yard-aerial-lift',
    label: 'Install Heavy Aerial Lift & Pit',
    cost: 320000,
    months: 8,
    disruptedBays: 0,
    desc: 'Installs heavy-duty recessed aerial lift columns & hydraulic service pit at The Yard so Ladders & Towers can be repaired and refurbished in-house (8m).'
  },
  'yard-bay3': {
    id: 'yard-bay3',
    label: 'Build Maintenance Bay 3 Expansion',
    cost: 480000,
    months: 14,
    disruptedBays: 0,
    desc: 'Expands The Yard heavy maintenance shop from 2 bays to 3 bays to handle a 12+ truck municipal fleet simultaneously (14m).'
  }
};

// Staged Town Apparatus Mandates (12m advance notice before taking effect)
export const TOWN_APPARATUS_MANDATES = [
  {
    id: 'mandate-y2-brush',
    stationId: 'st3',
    needKey: 'brush',
    label: 'Brush / Wildland Truck',
    noticeMonth: 12, // Jan 2027 notice
    effectiveMonth: 24, // Jan 2028 active (Year 2)
    summary: 'Expanding North Hills wildland-urban interface requires 1 Frontline Brush / Wildland Truck at Station 3.'
  },
  {
    id: 'mandate-y2-hr',
    stationId: 'st2',
    needKey: 'heavyRescue',
    label: 'Heavy Rescue',
    noticeMonth: 12, // Jan 2027 notice
    effectiveMonth: 24, // Jan 2028 active (Year 2)
    summary: 'I-91 industrial & highway corridor growth mandates 1 Frontline Heavy Rescue at Station 2.'
  },
  {
    id: 'mandate-y3-suv',
    stationId: 'st1',
    needKey: 'commandSuv',
    label: 'Battalion Chief SUV',
    noticeMonth: 24, // Jan 2028 notice
    effectiveMonth: 36, // Jan 2029 active (Year 3)
    summary: 'Multi-station shift operations mandate 1 Frontline Battalion Chief / Command SUV at Station 1 HQ (uses 0 bays).'
  },
  {
    id: 'mandate-y4-tanker',
    stationId: 'st3',
    needKey: 'tanker',
    label: 'Tanker / Water Tender',
    noticeMonth: 36, // Jan 2029 notice
    effectiveMonth: 48, // Jan 2030 active (Year 4)
    summary: 'Non-hydrant Reservoir & outer North Hills subdivisions mandate 1 Frontline Tanker / Water Tender at Station 3.'
  },
  {
    id: 'mandate-y4-hazmat',
    stationId: 'st2',
    needKey: 'hazmat',
    label: 'HazMat / Mobile Command',
    noticeMonth: 36, // Jan 2029 notice
    effectiveMonth: 48, // Jan 2030 active (Year 4)
    summary: 'Regional chemical freight along I-91 mandates 1 Frontline HazMat / Mobile Command unit at Station 2.'
  }
];

export function getEffectiveStationNeeds(station, monthIndex = 0) {
  const base = {
    engine: station?.needs?.engine || 0,
    aerial: station?.needs?.aerial || 0,
    ems: station?.needs?.ems || 0,
    heavyRescue: station?.needs?.heavyRescue || 0,
    brush: station?.needs?.brush || 0,
    tanker: station?.needs?.tanker || 0,
    hazmat: station?.needs?.hazmat || 0,
    commandSuv: station?.needs?.commandSuv || 0
  };
  if (!station || station.isReserveLot) return base;
  TOWN_APPARATUS_MANDATES.forEach((m) => {
    if (m.stationId === station.id && monthIndex >= m.effectiveMonth) {
      base[m.needKey] = Math.max(base[m.needKey] || 0, 1);
    }
  });
  return base;
}

export function getUpcomingMandatesForStation(stationId, monthIndex = 0) {
  return TOWN_APPARATUS_MANDATES.filter(
    (m) => m.stationId === stationId && monthIndex >= m.noticeMonth && monthIndex < m.effectiveMonth
  );
}

// Town Council Directives spaced every 18 months across a multi-year career
export const INITIAL_DIRECTIVES = [
  {
    id: 'dir-st2-aerial',
    title: 'Westside Industrial & Mid-Rise Aerial Coverage',
    stationId: 'st2',
    unlockMonth: 0, // Jan 2026
    summary:
      'Town Planning approved a 5-story warehouse & apartment complex on Westside. Council authorizes an Aerial-Sized Bay at Station 2 and requests a Frontline Aerial or Tower stationed there.',
    allowedProjects: ['upgrade-aerial', 'add-aerial'],
    targetBays: 3,
    targetAerialBays: 1,
    reqUnitType: 'aerial',
    rewardCapital: 250000,
    rewardOpAnnual: 40000,
    rewardApproval: 6,
    claimed: false
  },
  {
    id: 'dir-st3-ems',
    title: 'North Hills 3rd Bay — Wildland & EMS Growth',
    stationId: 'st3',
    unlockMonth: 18, // Jul 2027 (1.5 yrs)
    summary:
      'Suburban growth & brush-fire risk in North Hills require expanding Station 3 to 3 bays. Council authorizes a new bay and wants a Frontline Brush Truck or Ambulance stationed there.',
    allowedProjects: ['add-standard'],
    targetBays: 3,
    targetAerialBays: 0,
    reqUnitType: 'brush-or-ems',
    rewardCapital: 195000,
    rewardOpAnnual: 35000,
    rewardApproval: 5,
    claimed: false
  },
  {
    id: 'dir-st2-rescue',
    title: 'I-91 Corridor Technical & Heavy Rescue Bay',
    stationId: 'st2',
    unlockMonth: 36, // Jan 2029 (3.0 yrs)
    summary:
      'To house Northbridge’s growing I-91 technical rescue & hazmat fleet, Council authorizes a 4th bay at Station 2 and requests a Frontline Heavy Rescue stationed there.',
    allowedProjects: ['add-standard'],
    targetBays: 4,
    targetAerialBays: 0,
    reqUnitType: 'heavy-rescue',
    rewardCapital: 280000,
    rewardOpAnnual: 45000,
    rewardApproval: 6,
    claimed: false
  },
  {
    id: 'dir-st1-surge',
    title: 'Downtown HQ 4th Bay Expansion',
    stationId: 'st1',
    unlockMonth: 54, // Jul 2030 (4.5 yrs)
    summary:
      'Downtown call volume continues climbing. Town Council authorizes expanding Station 1 to 4 bays to house an additional frontline or specialty apparatus.',
    allowedProjects: ['add-standard', 'add-aerial'],
    targetBays: 4,
    targetAerialBays: 1,
    reqUnitType: 'any4',
    rewardCapital: 240000,
    rewardOpAnnual: 45000,
    rewardApproval: 6,
    claimed: false
  },
  {
    id: 'dir-st3-tanker',
    title: 'North Hills 4th Bay — Reservoir Water Supply',
    stationId: 'st3',
    unlockMonth: 72, // Jan 2032 (6.0 yrs)
    summary:
      'Non-hydrant Reservoir estates require dedicated water-shuttle housing. Council authorizes a 4th bay at Station 3 for a Frontline Tanker / Water Tender.',
    allowedProjects: ['add-standard'],
    targetBays: 4,
    targetAerialBays: 0,
    reqUnitType: 'tanker',
    rewardCapital: 220000,
    rewardOpAnnual: 40000,
    rewardApproval: 5,
    claimed: false
  },
  {
    id: 'dir-yard-aerial-lift',
    title: 'The Yard: Heavy Aerial Lift & Pit',
    stationId: 'st4',
    unlockMonth: 0,
    triggerType: 'yard-aerial-lift',
    summary:
      'With 2 or more Aerial Ladders/Towers in the fleet, Town Council authorizes installing a Heavy Aerial Lift & Pit at The Yard so ladders can be repaired and refurbished in-house without paying dealer rates.',
    allowedProjects: ['yard-aerial-lift'],
    targetBays: 6,
    targetAerialBays: 6,
    reqAerialLift: true,
    reqUnitType: 'none',
    rewardCapital: 150000,
    rewardOpAnnual: 20000,
    rewardApproval: 4,
    claimed: false
  },
  {
    id: 'dir-yard-bay3',
    title: 'The Yard: Maintenance Bay 3 Expansion',
    stationId: 'st4',
    unlockMonth: 48, // Year 5 (2030+) + 12+ rigs
    triggerType: 'yard-bay3',
    summary:
      'Northbridge has grown past 12 apparatus in Year 5+. Town Council authorizes expanding The Yard from 2 to 3 Heavy Maintenance Bays to reduce repair queues.',
    allowedProjects: ['yard-bay3'],
    targetBays: 6,
    targetAerialBays: 6,
    targetMaintenanceBays: 3,
    reqUnitType: 'none',
    rewardCapital: 220000,
    rewardOpAnnual: 30000,
    rewardApproval: 5,
    claimed: false
  }
];

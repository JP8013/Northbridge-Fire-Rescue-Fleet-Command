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
    name: 'Station 4 — Municipal Reserve Lot',
    district: 'Outdoor Motor Pool • Open Clearance • No Coverage Needs',
    bays: 8,
    aerialBays: 8,
    maxBays: 16,
    isReserveLot: true,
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
    cost: 225000,
    months: 4,
    disruptedBays: 1,
    desc: 'Raises door clearance & deepens 1 existing stall to house Ladders/Towers. Closes 1 bay during work.'
  },
  'add-standard': {
    id: 'add-standard',
    label: 'Build New Standard Bay',
    cost: 420000,
    months: 8,
    disruptedBays: 0,
    desc: 'Constructs +1 standard stall for Engines, Rescue-Pumpers, or Ambulances.'
  },
  'add-aerial': {
    id: 'add-aerial',
    label: 'Build New Aerial-Sized Bay',
    cost: 620000,
    months: 10,
    disruptedBays: 0,
    desc: 'Constructs +1 oversized stall with high doors & reinforced slab for Aerial Ladders or Towers.'
  },
  'expand-lot': {
    id: 'expand-lot',
    label: 'Pave Reserve Lot Expansion (+4 Spaces)',
    cost: 120000,
    months: 3,
    disruptedBays: 0,
    desc: 'Grades and paves 4 additional open-clearance outdoor reserve stalls.'
  }
};

export const INITIAL_DIRECTIVES = [
  {
    id: 'dir-st2-aerial',
    title: 'Westside Industrial & Mid-Rise Aerial Coverage',
    stationId: 'st2',
    unlockMonth: 0,
    summary:
      'Town Planning approved a 5-story warehouse & apartment complex on Westside. Council authorizes an Aerial-Sized Bay at Station 2 and requests a Frontline Aerial or Tower stationed there.',
    allowedProjects: ['upgrade-aerial', 'add-aerial'],
    targetBays: 3,
    targetAerialBays: 1,
    reqUnitType: 'aerial',
    rewardCapital: 250000,
    rewardOpAnnual: 40000,
    rewardApproval: 10,
    claimed: false
  },
  {
    id: 'dir-st3-ems',
    title: 'North Hills Retirement Community EMS Unit',
    stationId: 'st3',
    unlockMonth: 6,
    summary:
      'A new senior living complex in North Hills is driving EMS call volume. Council authorizes adding a 3rd bay at Station 3 and wants a dedicated Frontline Ambulance stationed there.',
    allowedProjects: ['add-standard'],
    targetBays: 3,
    targetAerialBays: 0,
    reqUnitType: 'ambulance',
    rewardCapital: 185000,
    rewardOpAnnual: 35000,
    rewardApproval: 8,
    claimed: false
  },
  {
    id: 'dir-st2-rescue',
    title: 'I-91 Corridor Technical & Heavy Rescue',
    stationId: 'st2',
    unlockMonth: 10,
    summary:
      'Northbridge currently lacks a dedicated Heavy Rescue for I-91 highway extrication and industrial collapse calls. Council authorizes a 4th bay at Station 2 and requests a Frontline Heavy Rescue stationed there.',
    allowedProjects: ['add-standard'],
    targetBays: 4,
    targetAerialBays: 0,
    reqUnitType: 'heavy-rescue',
    rewardCapital: 280000,
    rewardOpAnnual: 45000,
    rewardApproval: 10,
    claimed: false
  },
  {
    id: 'dir-st1-surge',
    title: 'Downtown HQ 4th Bay Expansion',
    stationId: 'st1',
    unlockMonth: 14,
    summary:
      'Downtown call volume continues climbing. Town Council authorizes expanding Station 1 to 4 bays to house an additional frontline or reserve apparatus.',
    allowedProjects: ['add-standard', 'add-aerial'],
    targetBays: 4,
    targetAerialBays: 1,
    reqUnitType: 'any4',
    rewardCapital: 225000,
    rewardOpAnnual: 45000,
    rewardApproval: 10,
    claimed: false
  },
  {
    id: 'dir-st4-lot',
    title: 'Municipal Reserve Lot Paving Expansion',
    stationId: 'st4',
    unlockMonth: 20,
    summary:
      'To support a larger spare fleet during apparatus refurbishments, Town Hall authorizes paving 4 extra spaces at the Reserve Lot.',
    allowedProjects: ['expand-lot'],
    targetBays: 12,
    targetAerialBays: 0,
    reqUnitType: 'none',
    rewardCapital: 65000,
    rewardOpAnnual: 15000,
    rewardApproval: 6,
    claimed: false
  }
];

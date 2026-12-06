export const APPARATUS_MODELS = [
  // PUMPERS & RESCUE-PUMPERS
  {
    id: 'pierce-velocity',
    brand: 'Pierce',
    model: 'Velocity Rescue-Pumper',
    category: 'rescue-pumper',
    categoryLabel: 'Rescue-Pumper',
    baseCost: 920000,
    buildMonths: 28,
    durability: 1.24,
    maintFactor: 0.92,
    defaultPump: 1500,
    defaultTank: 750,
    chassis: 'Custom',
    desc: 'Flagship forward-raked Velocity cab with heavy-duty rescue compartments and TAK-4 suspension.'
  },
  {
    id: 'pierce-enforcer',
    brand: 'Pierce',
    model: 'Enforcer Pumper',
    category: 'pumper',
    categoryLabel: 'Engine / Pumper',
    baseCost: 795000,
    buildMonths: 24,
    durability: 1.15,
    maintFactor: 0.96,
    defaultPump: 1500,
    defaultTank: 750,
    chassis: 'Custom',
    desc: 'Workhorse municipal custom pumper balancing reliability, payload, and lifecycle value.'
  },
  {
    id: 'seagrave-marauder',
    brand: 'Seagrave',
    model: 'Marauder Stainless Pumper',
    category: 'pumper',
    categoryLabel: 'Engine / Pumper',
    baseCost: 965000,
    buildMonths: 32,
    durability: 1.35,
    maintFactor: 0.88,
    defaultPump: 1500,
    defaultTank: 500,
    chassis: 'Custom',
    desc: 'Heavy-gauge 304L stainless cab & body engineered for 20+ years of harsh New England winters.'
  },
  {
    id: 'eone-typhoon',
    brand: 'E-ONE',
    model: 'Typhoon Pumper',
    category: 'pumper',
    categoryLabel: 'Engine / Pumper',
    baseCost: 760000,
    buildMonths: 22,
    durability: 1.1,
    maintFactor: 0.98,
    defaultPump: 1500,
    defaultTank: 750,
    chassis: 'Custom',
    desc: 'All-aluminum extruded body with fast delivery timelines and corrosion resistance.'
  },
  {
    id: 'rosenbauer-commander',
    brand: 'Rosenbauer',
    model: 'Commander Rescue-Pumper',
    category: 'rescue-pumper',
    categoryLabel: 'Rescue-Pumper',
    baseCost: 845000,
    buildMonths: 24,
    durability: 1.14,
    maintFactor: 0.96,
    defaultPump: 1500,
    defaultTank: 750,
    chassis: 'Custom',
    desc: 'Modern sloped-windshield Commander cab with deep roll-up rescue compartments.'
  },
  {
    id: 'freightliner-m2',
    brand: 'Freightliner',
    model: 'M2-106 Commercial Pumper',
    category: 'pumper',
    categoryLabel: 'Engine / Pumper',
    baseCost: 590000,
    buildMonths: 15,
    durability: 0.94,
    maintFactor: 1.05,
    defaultPump: 1250,
    defaultTank: 1000,
    chassis: 'Commercial',
    desc: 'Budget-friendly commercial chassis pumper with quick build times and accessible diesel service.'
  },

  // AERIAL LADDERS & TOWERS
  {
    id: 'sutphen-sph100',
    brand: 'Sutphen',
    model: "SPH 100' Mid-Mount Tower",
    category: 'tower-ladder',
    categoryLabel: 'Tower Ladder',
    baseCost: 1620000,
    buildMonths: 36,
    durability: 1.32,
    maintFactor: 0.9,
    defaultPump: 1500,
    aerialHeight: 100,
    chassis: 'Custom',
    desc: 'Iconic Monarch flat-front cab with Huck-bolted extruded aluminum telescoping box-boom.'
  },
  {
    id: 'pierce-ascendant-107',
    brand: 'Pierce',
    model: "Ascendant 107' Single-Axle Stick",
    category: 'aerial-stick',
    categoryLabel: 'Aerial Ladder',
    baseCost: 1390000,
    buildMonths: 30,
    durability: 1.2,
    maintFactor: 0.95,
    defaultPump: 1500,
    aerialHeight: 107,
    chassis: 'Custom',
    desc: 'Maneuverable single-rear-axle 107-foot straight-stick ladder ideal for tight downtown streets.'
  },
  {
    id: 'eone-hp100',
    brand: 'E-ONE',
    model: "HP 100' Cyclone Aerial",
    category: 'aerial-stick',
    categoryLabel: 'Aerial Ladder',
    baseCost: 1340000,
    buildMonths: 28,
    durability: 1.16,
    maintFactor: 0.97,
    defaultPump: 1500,
    aerialHeight: 100,
    chassis: 'Custom',
    desc: 'Criss-cross welded aluminum aerial ladder with low travel height and rapid setup.'
  },
  {
    id: 'seagrave-aerialscope',
    brand: 'Seagrave',
    model: "95' Aerialscope Tower",
    category: 'tower-ladder',
    categoryLabel: 'Tower Ladder',
    baseCost: 1710000,
    buildMonths: 38,
    durability: 1.38,
    maintFactor: 0.88,
    defaultPump: 1500,
    aerialHeight: 95,
    chassis: 'Custom',
    desc: 'Heavy-duty stainless steel chassis with legendary cantilevered Aerialscope boom.'
  },

  // HEAVY RESCUES
  {
    id: 'pierce-velocity-hr',
    brand: 'Pierce',
    model: 'Velocity Heavy Rescue',
    category: 'heavy-rescue',
    categoryLabel: 'Heavy Rescue',
    baseCost: 1120000,
    buildMonths: 30,
    durability: 1.28,
    maintFactor: 0.92,
    chassis: 'Custom Tandem',
    desc: 'Flagship forward-raked Velocity cab with walk-around heavy rescue box, coffin lockers, and Will-Burt light tower.'
  },
  {
    id: 'spartan-svi-hr',
    brand: 'Spartan / SVI',
    model: 'Gladiator Heavy Rescue',
    category: 'heavy-rescue',
    categoryLabel: 'Heavy Rescue',
    baseCost: 1060000,
    buildMonths: 28,
    durability: 1.24,
    maintFactor: 0.94,
    chassis: 'Custom Tandem',
    desc: 'Purpose-built technical rescue powerhouse engineered for highway extrication, USAR, and onboard SCBA cascade.'
  },
  {
    id: 'seagrave-marauder-hr',
    brand: 'Seagrave',
    model: 'Marauder Heavy Rescue',
    category: 'heavy-rescue',
    categoryLabel: 'Heavy Rescue',
    baseCost: 1185000,
    buildMonths: 34,
    durability: 1.38,
    maintFactor: 0.88,
    chassis: 'Custom Tandem',
    desc: 'Heavy-gauge 304L stainless steel rescue body and cab built for extreme multi-decade municipal service.'
  },
  {
    id: 'eone-cyclone-hr',
    brand: 'E-ONE',
    model: 'Cyclone Heavy Rescue',
    category: 'heavy-rescue',
    categoryLabel: 'Heavy Rescue',
    baseCost: 995000,
    buildMonths: 24,
    durability: 1.16,
    maintFactor: 0.97,
    chassis: 'Custom Tandem',
    desc: 'All-aluminum extruded rescue box offering fast factory turnaround and generous payload capacity.'
  },

  // AMBULANCES / MEDIC UNITS
  {
    id: 'horton-f550',
    brand: 'Horton / Ford F-550',
    model: '623 Type I Medic',
    category: 'ambulance',
    categoryLabel: 'Ambulance',
    baseCost: 345000,
    buildMonths: 14,
    durability: 1.15,
    maintFactor: 0.95,
    chassis: 'Type I 4x4 Truck',
    desc: 'Heavy-duty Ford F-550 chassis with square aluminum Horton ALS patient module.'
  },
  {
    id: 'braun-ram4500',
    brand: 'Braun / Ram 4500',
    model: 'Chief XL Type I Medic',
    category: 'ambulance',
    categoryLabel: 'Ambulance',
    baseCost: 355000,
    buildMonths: 15,
    durability: 1.18,
    maintFactor: 0.94,
    chassis: 'Type I 4x4 Truck',
    desc: 'SolidBody welded aluminum beveled module with EZ-Glide sliding side door.'
  },
  {
    id: 'sprinter-type2',
    brand: 'Mercedes-Benz',
    model: 'Sprinter 3500 Type II Van',
    category: 'ambulance',
    categoryLabel: 'Ambulance',
    baseCost: 235000,
    buildMonths: 9,
    durability: 0.96,
    maintFactor: 1.04,
    chassis: 'Type II High-Roof Van',
    desc: 'Agile, fuel-efficient high-roof van ambulance ideal for dense urban EMS volume.'
  }
];

export const CAB_OPTIONS = [
  { id: 'flat', label: 'Flat Roof Cab', cost: 0, buildMod: 0 },
  { id: 'raised', label: '10" Raised Roof', cost: 18000, buildMod: 1 },
  { id: 'vista', label: '16" Full Vista Roof', cost: 32000, buildMod: 2 }
];

export const PUMP_OPTIONS = [
  { gpm: 1250, label: '1,250 GPM Hale/Waterous', cost: 0 },
  { gpm: 1500, label: '1,500 GPM Midship', cost: 15000 },
  { gpm: 2000, label: '2,000 GPM High-Flow', cost: 34000 }
];

export const TANK_OPTIONS = [
  { gal: 500, label: '500 Gal Poly Tank', cost: 0 },
  { gal: 750, label: '750 Gal Poly Tank', cost: 8000 },
  { gal: 1000, label: '1,000 Gal Poly Tank', cost: 18000 }
];

export const BODY_OPTIONS = [
  { id: 'alum', label: 'Extruded Aluminum', cost: 0, durMod: 0 },
  { id: 'ss', label: '304L Stainless Steel', cost: 58000, durMod: 0.14 }
];

export const BREAKDOWN_CATALOG = {
  pumper: {
    Minor: [
      { title: 'Pump Primer Valve & Relief Governor Leak', cost: 2600, months: 1 },
      { title: 'Alternator & Multiplex Battery Solenoid Fault', cost: 2200, months: 1 },
      { title: 'Air Brake Chamber & Slack Adjuster Replacement', cost: 2900, months: 1 }
    ],
    Moderate: [
      { title: 'Midship Pump Mechanical Seal & Impeller Rebuild', cost: 11800, months: 2 },
      { title: 'DPF / DEF Emissions Aftertreatment System Failure', cost: 9600, months: 2 },
      { title: 'Radiator Core Rupture & Cooling Fan Clutch', cost: 8900, months: 1 }
    ],
    Major: [
      { title: 'Allison 3000EVS Transmission Overhaul', cost: 26500, months: 3 },
      { title: 'Cummins Diesel Cylinder Head & Turbocharger Failure', cost: 31000, months: 3 }
    ],
    Catastrophic: [
      { title: 'Severe Frame Rail Rot — Condemned by State Inspector', cost: 0, months: 0 }
    ]
  },
  aerial: {
    Minor: [
      { title: 'Outrigger Stabilizer Limit Switch & Sensor Fault', cost: 3400, months: 1 },
      { title: 'Aerial Waterway Swivel Packing Leak', cost: 4200, months: 1 }
    ],
    Moderate: [
      { title: 'Hydraulic Elevation Cylinder Repack & Valve Bank', cost: 16500, months: 2 },
      { title: 'Turntable Rotation Gearbox Bearing Replacement', cost: 19000, months: 2 }
    ],
    Major: [
      { title: 'Failed UL Aerial Non-Destructive Structural Weld Test', cost: 44000, months: 4 },
      { title: 'Main Extension Cable & Hydraulic Swivel Rebuild', cost: 36000, months: 3 }
    ],
    Catastrophic: [
      { title: 'Irreparable Main Boom Structural Crack — Condemned', cost: 0, months: 0 }
    ]
  },
  ambulance: {
    Minor: [
      { title: 'Patient Module HVAC Condenser & Inverter Fault', cost: 1900, months: 1 },
      { title: 'Front Brake Rotors & Heavy-Duty Suspension Bushings', cost: 2100, months: 1 }
    ],
    Moderate: [
      { title: 'Diesel Turbocharger & EGR Cooler Replacement', cost: 8200, months: 2 },
      { title: 'Electrical Multiplex Load Manager Failure', cost: 6800, months: 1 }
    ],
    Major: [
      { title: 'Complete 6.7L Powerstroke / Cummins Engine Failure', cost: 18500, months: 3 },
      { title: 'Heavy-Duty Transmission & Rear Differential Rebuild', cost: 14200, months: 2 }
    ],
    Catastrophic: [
      { title: 'Cracked Engine Block & Chassis Subframe Failure — Totaled', cost: 0, months: 0 }
    ]
  },
  'heavy-rescue': {
    Minor: [
      { title: 'Onan PTO Generator Voltage Regulator Fault', cost: 3100, months: 1 },
      { title: 'Will-Burt Rooftop Light Tower Actuator Jam', cost: 2800, months: 1 },
      { title: 'Hydraulic Rescue Tool Hose Reel Swivel Leak', cost: 2400, months: 1 }
    ],
    Moderate: [
      { title: 'Onboard SCBA Air Cascade Compressor Rebuild', cost: 13400, months: 2 },
      { title: 'Multiplex Electrical Load Manager & Shore Power Fault', cost: 9800, months: 2 }
    ],
    Major: [
      { title: 'Allison 4000EVS Heavy Transmission Overhaul', cost: 29500, months: 3 },
      { title: 'Cummins X12 Diesel Cylinder Head & Turbo Failure', cost: 34000, months: 3 }
    ],
    Catastrophic: [
      { title: 'Severe Tandem Frame Rail Crack & Rescue Box Separation — Condemned', cost: 0, months: 0 }
    ]
  }
};

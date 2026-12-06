export const LIVERY_PRESETS = {
  bodyColors: [
    { name: 'Fire Red', hex: '#dc2626' },
    { name: 'Candy Apple', hex: '#991b1b' },
    { name: 'Lime Yellow', hex: '#a3e635' },
    { name: 'Midnight Navy', hex: '#1e3a8a' },
    { name: 'Tactical Black', hex: '#18181b' },
    { name: 'Forest Green', hex: '#166534' },
    { name: 'Safety Orange', hex: '#ea580c' },
    { name: 'Rescue White', hex: '#e2e8f0' }
  ],
  roofColors: [
    { name: 'Classic White', hex: '#ffffff' },
    { name: 'Tactical Black', hex: '#0f172a' },
    { name: 'Match Red', hex: '#dc2626' },
    { name: 'Metallic Silver', hex: '#cbd5e1' },
    { name: 'Gold Trim', hex: '#facc15' }
  ],
  twoToneStyles: [
    { id: 'roof-cap', name: 'Roof Cap (Classic)' },
    { id: 'upper-half', name: 'Upper-Half Split' },
    { id: 'lower-skirt', name: 'Lower Skirt Accent' },
    { id: 'solid', name: 'Solid (No Two-Tone)' }
  ],
  stripeColors: [
    { name: 'White Scotchlite', hex: '#ffffff' },
    { name: 'Gold Leaf', hex: '#facc15' },
    { name: 'Black Tactical', hex: '#0f172a' },
    { name: 'Lime Reflective', hex: '#bef264' },
    { name: 'Sky Blue', hex: '#38bdf8' },
    { name: 'Fire Red', hex: '#dc2626' }
  ],
  stripeOutlineColors: [
    { name: 'None', hex: 'none' },
    { name: 'Gold Leaf', hex: '#facc15' },
    { name: 'Black', hex: '#0f172a' },
    { name: 'White', hex: '#ffffff' },
    { name: 'Silver', hex: '#cbd5e1' },
    { name: 'Fire Red', hex: '#dc2626' }
  ],
  patterns: [
    { id: 'straight', name: 'Straight NFPA Band' },
    { id: 'double', name: 'Double Pinstripe' },
    { id: 'z-stripe', name: 'Hockey-Stick / Z-Stripe' },
    { id: 'swept', name: 'Swept Diagonal Band' },
    { id: 'lightning', name: 'Lightning / Heartbeat' },
    { id: 'battenburg', name: 'Checkered Battenburg' },
    { id: 'arrow', name: 'Tapered Forward Arrow' },
    { id: 'none', name: 'Clean (No Stripe)' }
  ],
  chevronStyles: [
    { id: 'auto', name: 'OEM / Era Default' },
    { id: 'none', name: 'None' },
    { id: 'red-yellow', name: 'NFPA Red & Yellow' },
    { id: 'red-white', name: 'Classic Red & White' },
    { id: 'lime-black', name: 'High-Vis Lime & Black' },
    { id: 'match', name: 'Match Livery Colors' }
  ],
  letteringStyles: [
    { id: 'sans', name: 'Clean Sans' },
    { id: 'gold-leaf', name: 'Gold-Leaf Shadow' },
    { id: 'block', name: 'Bold Block' },
    { id: 'stencil', name: 'Tactical Stencil' }
  ],
  fireBadgePlacements: [
    { id: 'front-door', name: 'Front Cab Door (Above Wheel)' },
    { id: 'rear-door', name: 'Rear Crew Cab Door' },
    { id: 'body', name: 'Upper Body / Rear Quarter' }
  ],
  emsBadgePlacements: [
    { id: 'rear-box', name: 'Rear Box Corner' },
    { id: 'front-box', name: 'Front Box Side' },
    { id: 'cab-door', name: 'Cab Door' }
  ],
  unitBadgeStyles: [
    { id: 'boxed', name: 'Boxed Badge' },
    { id: 'painted', name: 'Direct Painted Lettering' }
  ],
  doorStyles: [
    { id: 'auto', name: 'OEM / Era Default' },
    { id: 'rollup', name: 'Satin Roll-Up Shutters' },
    { id: 'hinged', name: 'Painted Hinged Doors' }
  ],
  wheelStyles: [
    { id: 'chrome', name: 'Polished Alcoa' },
    { id: 'blackout', name: 'Tactical Blackout' },
    { id: 'painted', name: 'Classic Painted Hub' }
  ],
  lightbarStyles: [
    { id: 'auto', name: 'OEM / Era Default' },
    { id: 'vintage', name: 'Vintage Halogen Beacon' },
    { id: 'classic', name: 'Red/White Whelen LED' },
    { id: 'low', name: 'Low-Profile Clear Dome' },
    { id: 'blue', name: 'Red/Blue Split Bar' }
  ]
};

export const FLEET_REPAINT_COST_PER_RIG = 4000;

export const DEFAULT_LIVERY = {
  primary: '#dc2626',
  roof: '#ffffff',
  twoToneStyle: 'roof-cap',
  stripe: '#ffffff',
  stripeOutline: 'none',
  pattern: 'straight',
  chevronStyle: 'auto',
  cabHashMarks: false,
  initials: 'NFD',
  showUnitNumber: true,
  unitBadgePlacement: 'front-door',
  unitBadgeStyle: 'boxed',
  letteringStyle: 'sans',
  doorStyle: 'auto',
  wheelStyle: 'chrome',
  lightbarStyle: 'auto',
  cadGrid: false
};

export const SELLER_LIVERIES = [
  // Original 5 Regional Towns
  { dept: 'Oakridge FD', primary: '#991b1b', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#facc15', stripeOutline: 'none', pattern: 'straight', initials: 'OFD' },
  { dept: 'Pine Valley FD', primary: '#a3e635', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#0f172a', stripeOutline: 'none', pattern: 'double', initials: 'PVFD' },
  { dept: 'Harborview Fire', primary: '#1e3a8a', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#ffffff', stripeOutline: 'none', pattern: 'z-stripe', initials: 'HFD' },
  { dept: 'Riverbend EMS/Fire', primary: '#ea580c', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#ffffff', stripeOutline: 'none', pattern: 'straight', initials: 'RFD' },
  { dept: 'Cedar Creek FD', primary: '#166534', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#facc15', stripeOutline: 'none', pattern: 'double', initials: 'CCFD' },
  // 5 New Regional Towns
  { dept: 'Millbrook Fire-Rescue', primary: '#7f1d1d', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#facc15', stripeOutline: 'none', pattern: 'straight', initials: 'MFR' },
  { dept: 'Stonybrook VFD', primary: '#eab308', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#0f172a', stripeOutline: 'none', pattern: 'swept', initials: 'SVFD' },
  { dept: 'Westport Municipal Fire', primary: '#1d4ed8', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#38bdf8', stripeOutline: 'none', pattern: 'double', initials: 'WMF' },
  { dept: 'Granite Falls FD', primary: '#18181b', roof: '#cbd5e1', twoToneStyle: 'upper-half', stripe: '#dc2626', stripeOutline: '#facc15', pattern: 'straight', initials: 'GFFD' },
  { dept: 'Ashford County EMS/Fire', primary: '#dc2626', roof: '#ffffff', twoToneStyle: 'roof-cap', stripe: '#ffffff', stripeOutline: 'none', pattern: 'double', initials: 'ACFD' }
];

export const REGIONAL_DEPARTMENTS = SELLER_LIVERIES;

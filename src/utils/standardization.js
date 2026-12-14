export const FIRE_OEM_BRANDS = [
  'Pierce',
  'E-ONE',
  'Seagrave',
  'Sutphen',
  'Rosenbauer',
  'Spartan / SVI',
  'Freightliner'
];

const TIER1_PM_REDUCTION_MAP = {
  Pierce: 12,
  'E-ONE': 12,
  Freightliner: 12,
  Rosenbauer: 11,
  'Spartan / SVI': 11,
  Seagrave: 10,
  Sutphen: 10
};

export const isFireApparatus = (category) => Boolean(category) && category !== 'ambulance';

// Heavy Fire OEM apparatus eligible for OEM Brand Loyalty & Multi-Unit Fire Standardization
// (Excludes Ambulances, light Brush trucks & Battalion SUVs to prevent cheap loyalty farming)
export const isOemStandardizable = (category) =>
  Boolean(category) &&
  category !== 'ambulance' &&
  category !== 'brush' &&
  category !== 'command-suv';

export function normalizeFireBrand(brand = '') {
  const raw = String(brand).trim();
  const low = raw.toLowerCase();
  if (low.includes('pierce')) return 'Pierce';
  if (low.includes('e-one') || low.includes('eone')) return 'E-ONE';
  if (low.includes('seagrave')) return 'Seagrave';
  if (low.includes('sutphen')) return 'Sutphen';
  if (low.includes('rosenbauer')) return 'Rosenbauer';
  if (low.includes('spartan') || low.includes('svi')) return 'Spartan / SVI';
  if (low.includes('freightliner')) return 'Freightliner';
  return raw;
}

export function getTier1PmReductionPct(brand) {
  const norm = normalizeFireBrand(brand);
  return TIER1_PM_REDUCTION_MAP[norm] || 10;
}

export function buildBrandLoyaltyInfo(brand, count) {
  const normalized = normalizeFireBrand(brand);
  const tier1Pm = getTier1PmReductionPct(normalized);

  if (count >= 4) {
    return {
      brand: normalized,
      count,
      tier: 2,
      tierLabel: 'Tier 2',
      orderDiscountPct: 10,
      pmReductionPct: 20,
      isoBonus: 3,
      repairSpeedupMonths: 1,
      nextTierAt: null,
      rigsToNextTier: 0
    };
  }

  if (count === 3) {
    return {
      brand: normalized,
      count,
      tier: 1,
      tierLabel: 'Tier 1',
      orderDiscountPct: 5,
      pmReductionPct: tier1Pm,
      isoBonus: 0,
      repairSpeedupMonths: 0,
      nextTierAt: 4,
      rigsToNextTier: 1
    };
  }

  return {
    brand: normalized,
    count,
    tier: 0,
    tierLabel: 'None',
    orderDiscountPct: 0,
    pmReductionPct: 0,
    isoBonus: 0,
    repairSpeedupMonths: 0,
    nextTierAt: 3,
    rigsToNextTier: Math.max(0, 3 - count)
  };
}

export function computeOemStandardization(fleet = []) {
  const counts = {};
  fleet.forEach((u) => {
    if (!isOemStandardizable(u.category)) return;
    const norm = normalizeFireBrand(u.brand);
    if (!norm) return;
    counts[norm] = (counts[norm] || 0) + 1;
  });

  const byBrand = {};
  Object.keys(counts).forEach((b) => {
    byBrand[b] = buildBrandLoyaltyInfo(b, counts[b]);
  });

  const brandList = Object.values(byBrand).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.brand.localeCompare(b.brand);
  });

  const hasAnyTier2 = brandList.some((b) => b.tier === 2);
  const isoBonus = hasAnyTier2 ? 3 : 0;

  return {
    byBrand,
    brandList,
    totalFireRigs: brandList.reduce((acc, b) => acc + b.count, 0),
    hasAnyTier2,
    isoBonus,
    getBrandInfo(brand) {
      const norm = normalizeFireBrand(brand);
      return byBrand[norm] || buildBrandLoyaltyInfo(norm, 0);
    }
  };
}

export function generateIncrementedCallsigns(baseCallsign, qty = 1, fallbackBase = 'Engine 1') {
  const trimmed = (baseCallsign || '').trim() || fallbackBase;
  const count = Math.max(1, Math.min(4, Number(qty) || 1));
  if (count === 1) return [trimmed];

  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (match) {
    const prefix = match[1];
    const startNum = parseInt(match[2], 10);
    return Array.from({ length: count }, (_, idx) => `${prefix}${startNum + idx}`);
  }

  return Array.from({ length: count }, (_, idx) => `${trimmed} ${idx + 1}`);
}

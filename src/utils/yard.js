import { isAerial } from './format.js';
import { getSalvageValue } from './fleet.js';
import { isOemStandardizable } from './standardization.js';

export const YARD_STATION_ID = 'st4';
export const YARD_RESERVE_STALL_CAP = 6;
export const COLD_STORAGE_PREP_FEE = 10000;
export const DEALER_OUTSOURCE_MULT = 1.85;
export const DONOR_STRIP_MONTHS = 2;
export const RECOMMISSION_MONTHS = 1;

export function getYardStation(stations = []) {
  return stations.find((s) => s.id === YARD_STATION_ID || s.isReserveLot || s.isYard) || null;
}

export function getYardMaintenanceBayCapacity(stations = []) {
  const yard = getYardStation(stations);
  if (!yard) return 2;
  const base = typeof yard.maintenanceBays === 'number' ? yard.maintenanceBays : 2;
  const disrupted = yard.construction?.disruptedBays || 0;
  return Math.max(1, base - disrupted);
}

export function yardHasAerialLift(stations = []) {
  const yard = getYardStation(stations);
  return Boolean(yard?.hasAerialLift);
}

export function getYardBayUnits(fleet = []) {
  return fleet
    .filter((u) => u.status === 'In Shop' && u.shopLocation === 'yard-bay')
    .sort((a, b) => (a.shopBayIndex || 99) - (b.shopBayIndex || 99));
}

export function getExternalShopUnits(fleet = []) {
  return fleet.filter(
    (u) => u.status === 'In Shop' && u.shopLocation !== 'yard-bay'
  );
}

export function getPendingRepairUnits(fleet = []) {
  return fleet.filter((u) => u.status === 'Pending Repair');
}

export function getOpenYardBayIndex(fleet = [], stations = []) {
  const cap = getYardMaintenanceBayCapacity(stations);
  const used = new Set(
    getYardBayUnits(fleet)
      .map((u) => u.shopBayIndex)
      .filter((idx) => typeof idx === 'number' && idx >= 1)
  );
  for (let i = 1; i <= cap; i++) {
    if (!used.has(i)) return i;
  }
  return null;
}

export function isUnitBlockedByAerialLift(unit, stations = []) {
  if (!unit) return false;
  return isAerial(unit.category) && !yardHasAerialLift(stations);
}

export function getDealerOutsourceCost(baseCost, alreadyPaidBase = false) {
  const safeBase = Math.max(0, Number(baseCost) || 0);
  const fullDealer = Math.round((safeBase * DEALER_OUTSOURCE_MULT) / 500) * 500;
  if (alreadyPaidBase) {
    return Math.max(0, fullDealer - safeBase);
  }
  return fullDealer;
}

export function getPartsDonorScrapValue(unit, currentYear) {
  const fullAuction = getSalvageValue(unit, currentYear);
  return Math.max(4000, Math.round((fullAuction * 0.35) / 500) * 500);
}

export function getBrokenAuctionValue(unit, currentYear) {
  const fullAuction = getSalvageValue(unit, currentYear);
  return Math.max(6000, Math.round((fullAuction * 0.85) / 500) * 500);
}

export function getDonorKitCount(donorPartsKits = {}, brand = '') {
  if (!brand || !donorPartsKits) return 0;
  return Math.max(0, Number(donorPartsKits[brand]) || 0);
}

export function computeInHouseBayQuote({
  unit,
  baseCost,
  baseMonths,
  donorPartsKits = {},
  standardization = null,
  alreadyPaid = false,
  alreadyAppliedDonorKit = false,
  alreadyAppliedTier2 = false
}) {
  const safeCost = Math.max(0, Number(baseCost) || 0);
  const safeMonths = Math.max(1, Number(baseMonths) || 1);

  if (alreadyPaid) {
    return {
      finalCost: 0,
      finalMonths: safeMonths,
      usesDonorKit: false,
      donorSavedDollars: 0,
      donorSavedMonths: 0,
      tier2SavedMonths: 0
    };
  }

  const hasKit = !alreadyAppliedDonorKit && safeCost > 0 && getDonorKitCount(donorPartsKits, unit?.brand) > 0;
  const brandInfo =
    !alreadyAppliedTier2 && standardization && unit && isOemStandardizable(unit.category)
      ? standardization.getBrandInfo(unit.brand)
      : null;
  const tier2Speedup = brandInfo && brandInfo.repairSpeedupMonths > 0 ? brandInfo.repairSpeedupMonths : 0;

  let finalCost = safeCost;
  let donorSavedDollars = 0;
  if (hasKit) {
    finalCost = Math.round((safeCost * 0.75) / 500) * 500;
    donorSavedDollars = Math.max(0, safeCost - finalCost);
  }

  const totalMonthReduction = (hasKit ? 1 : 0) + tier2Speedup;
  const finalMonths = Math.max(1, safeMonths - totalMonthReduction);
  const actualSavedMonths = Math.max(0, safeMonths - finalMonths);
  const donorSavedMonths = hasKit && actualSavedMonths > 0 ? 1 : 0;
  const tier2SavedMonths = Math.max(0, actualSavedMonths - donorSavedMonths);

  return {
    finalCost,
    finalMonths,
    usesDonorKit: hasKit,
    donorSavedDollars,
    donorSavedMonths,
    tier2SavedMonths
  };
}

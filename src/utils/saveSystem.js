import { INITIAL_DIRECTIVES, INITIAL_STATIONS } from '../data/stations.js';
import { DEFAULT_LIVERY } from '../data/liveries.js';
import { INITIAL_FLEET } from '../data/initialFleet.js';
import { isAerial } from './format.js';
import { generateMarketListings } from './market.js';
import {
  INITIAL_STATION_CALL_STATS,
  estimateUnitRunsFallback,
  rollInitialIncidentCooldown
} from './incidents.js';
import { rollInitialDecisionCooldown } from './decisions.js';
import { INITIAL_YEARLY_METRICS } from './budgetHearing.js';
import { HALL_OF_FAME_CAP, backfillCareerStats } from './career.js';
import { YARD_STATION_ID } from './yard.js';

export function encodeSaveCode(payload) {
  const jsonStr = JSON.stringify(payload);
  return btoa(unescape(encodeURIComponent(jsonStr)));
}

export function decodeSaveCode(rawInput) {
  const trimmed = rawInput.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }
  const decoded = decodeURIComponent(escape(atob(trimmed)));
  return JSON.parse(decoded);
}

// Validates, migrates older saves (Reserve Lot -> The Yard, legacy directives/shop units),
// and fills safe defaults for every top-level state field.
export function hydrateSavePayload(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.fleet)) {
    throw new Error('Invalid save data format.');
  }

  const monthIndex = typeof data.monthIndex === 'number' ? data.monthIndex : 0;
  const hydratedYear = 2026 + Math.floor(monthIndex / 12);
  const councilApproval = typeof data.councilApproval === 'number' ? data.councilApproval : 70;

  // Migrate stations (upgrading legacy st4 Reserve Lot -> The Yard)
  const stations =
    Array.isArray(data.stations) && data.stations.length > 0
      ? data.stations.map((s) => {
          const def = INITIAL_STATIONS.find((x) => x.id === s.id);
          if (!def) return s;
          if (def.isYard || s.id === YARD_STATION_ID) {
            const validYardConstruction =
              s.construction &&
              (s.construction.projectType === 'yard-aerial-lift' || s.construction.projectType === 'yard-bay3')
                ? s.construction
                : null;
            return {
              ...def,
              ...s,
              name: def.name,
              district: def.district,
              bays: 6,
              aerialBays: 6,
              maxBays: 6,
              isReserveLot: true,
              isYard: true,
              maintenanceBays:
                typeof s.maintenanceBays === 'number' ? Math.max(2, Math.min(3, s.maintenanceBays)) : 2,
              maxMaintenanceBays: 3,
              hasAerialLift: Boolean(s.hasAerialLift),
              construction: validYardConstruction,
              wearFactor: typeof s.wearFactor === 'number' ? s.wearFactor : def.wearFactor,
              callProfile: s.callProfile || def.callProfile
            };
          }
          return {
            ...def,
            ...s,
            wearFactor: typeof s.wearFactor === 'number' ? s.wearFactor : def.wearFactor,
            callProfile: s.callProfile || def.callProfile
          };
        })
      : INITIAL_STATIONS;

  // Migrate directives (removing obsolete dir-st4-lot, merging new directives)
  const directives =
    Array.isArray(data.directives) && data.directives.length > 0
      ? (() => {
          const filteredSaved = data.directives.filter((d) => d.id !== 'dir-st4-lot');
          const existingIds = new Set(filteredSaved.map((d) => d.id));
          return [
            ...filteredSaved,
            ...INITIAL_DIRECTIVES.filter((d) => !existingIds.has(d.id))
          ].sort((a, b) => (a.unlockMonth || 0) - (b.unlockMonth || 0));
        })()
      : INITIAL_DIRECTIVES;

  const approvedPermits = Array.isArray(data.approvedPermits)
    ? data.approvedPermits.filter((p) => p.projectType !== 'expand-lot' && p.stationId !== YARD_STATION_ID)
    : [];

  const lastPermitYear =
    typeof data.lastPermitYear === 'number'
      ? data.lastPermitYear
      : data.permitPitchedThisYear
      ? hydratedYear
      : null;

  // Migrate fleet runs and legacy In Shop metadata
  let legacyYardBayCursor = 1;
  const fleet = data.fleet.map((u) => {
    const initMatch = INITIAL_FLEET.find((x) => x.id === u.id);
    const hasRuns = typeof u.runs === 'number' && !Number.isNaN(u.runs);
    const hasLastRuns = typeof u.lastMonthRuns === 'number' && !Number.isNaN(u.lastMonthRuns);
    const baseUnit = {
      ...u,
      runs: hasRuns
        ? u.runs
        : initMatch && hydratedYear === 2026
        ? initMatch.runs
        : estimateUnitRunsFallback(u, hydratedYear),
      lastMonthRuns: hasLastRuns
        ? u.lastMonthRuns
        : initMatch && monthIndex === 0
        ? initMatch.lastMonthRuns
        : 0
    };
    if (baseUnit.status === 'In Shop' && !baseUnit.shopLocation) {
      const canUseLegacyBay = !isAerial(baseUnit.category) && legacyYardBayCursor <= 2;
      const bayIdx = canUseLegacyBay ? legacyYardBayCursor++ : null;
      return {
        ...baseUnit,
        shopLocation: canUseLegacyBay ? 'yard-bay' : 'dealer',
        shopBayIndex: bayIdx,
        repairTotalMonths: baseUnit.repairTotalMonths || baseUnit.repairMonths || 1,
        shopPaid: true
      };
    }
    return baseUnit;
  });

  const retiredFleet = Array.isArray(data.retiredFleet) ? data.retiredFleet : [];
  const donorPartsKits =
    data.donorPartsKits && typeof data.donorPartsKits === 'object' ? data.donorPartsKits : {};
  const grants = Array.isArray(data.grants) ? data.grants : [];
  const budgetHearingHistory = Array.isArray(data.budgetHearingHistory) ? data.budgetHearingHistory : [];
  const decisionHistory = Array.isArray(data.decisionHistory) ? data.decisionHistory : [];

  const careerStats = backfillCareerStats({
    savedStats: data.careerStats,
    fleet,
    retiredFleet,
    grants,
    budgetHearingHistory,
    decisionHistory,
    donorPartsKits,
    councilApproval
  });

  const livery = data.livery ? { ...DEFAULT_LIVERY, ...data.livery } : DEFAULT_LIVERY;
  const emsLivery = data.emsLivery
    ? { ...DEFAULT_LIVERY, ...data.emsLivery, cadGrid: livery.cadGrid }
    : livery;

  return {
    monthIndex,
    capitalFund: typeof data.capitalFund === 'number' ? data.capitalFund : 1150000,
    operatingFund: typeof data.operatingFund === 'number' ? data.operatingFund : 340000,
    annualCapitalBudget: typeof data.annualCapitalBudget === 'number' ? data.annualCapitalBudget : 650000,
    annualOperatingBudget: typeof data.annualOperatingBudget === 'number' ? data.annualOperatingBudget : 420000,
    pmLevel: data.pmLevel || 'standard',
    councilApproval,
    bondPitchedThisYear: Boolean(data.bondPitchedThisYear),
    stations,
    directives,
    approvedPermits,
    lastPermitYear,
    fleet,
    buildQueue: Array.isArray(data.buildQueue) ? data.buildQueue : [],
    retiredFleet,
    donorPartsKits,
    leases: Array.isArray(data.leases) ? data.leases : [],
    grants,
    monthlyOrderedBrands: Array.isArray(data.monthlyOrderedBrands) ? data.monthlyOrderedBrands : [],
    stationCallStats:
      data.stationCallStats && typeof data.stationCallStats === 'object'
        ? { ...INITIAL_STATION_CALL_STATS, ...data.stationCallStats }
        : INITIAL_STATION_CALL_STATS,
    nextIncidentCooldown:
      typeof data.nextIncidentCooldown === 'number' ? data.nextIncidentCooldown : rollInitialIncidentCooldown(),
    lastMajorIncident: data.lastMajorIncident || null,
    activeDecision: data.activeDecision || null,
    nextDecisionCooldown:
      typeof data.nextDecisionCooldown === 'number' ? data.nextDecisionCooldown : rollInitialDecisionCooldown(),
    lastDecisionId: data.lastDecisionId || null,
    decisionHistory,
    activeEffects: Array.isArray(data.activeEffects) ? data.activeEffects : [],
    activeBudgetHearing: data.activeBudgetHearing || null,
    budgetHearingHistory,
    yearlyMetrics:
      data.yearlyMetrics && typeof data.yearlyMetrics === 'object'
        ? { ...INITIAL_YEARLY_METRICS, ...data.yearlyMetrics }
        : INITIAL_YEARLY_METRICS,
    careerStats,
    unlockedTrophies:
      data.unlockedTrophies && typeof data.unlockedTrophies === 'object' ? data.unlockedTrophies : {},
    hallOfFameLegends: Array.isArray(data.hallOfFameLegends)
      ? data.hallOfFameLegends.slice(0, HALL_OF_FAME_CAP)
      : [],
    marketListings:
      Array.isArray(data.marketListings) && data.marketListings.length > 0
        ? data.marketListings
        : generateMarketListings(hydratedYear),
    livery,
    emsLivery,
    logs: Array.isArray(data.logs) && data.logs.length > 0 ? data.logs : ['Loaded saved Northbridge career.'],
    savedAt: data.savedAt || new Date().toISOString()
  };
}

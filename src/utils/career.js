import {
  isAerial,
  isBrush,
  isCommandSuv,
  isEngine,
  isHazMat,
  isHeavyRescue,
  isTanker,
  getNfpaLimits
} from './format.js';
import { estimateUnitRunsFallback } from './incidents.js';
import { getYardStation } from './yard.js';

export const INITIAL_CAREER_STATS = {
  totalCalls: 0,
  totalFireCalls: 0,
  totalEmsCalls: 0,
  majorIncidentsFought: 0,
  majorIncidentsFull: 0,
  majorIncidentsShortfall: 0,
  majorIncidentStreak: 0,
  bestMajorIncidentStreak: 0,
  fullFourAlarmWins: 0,
  bestIsoClass: 6,
  bestIsoDate: null,
  peakApproval: 70,
  peakFleetSize: 8,
  unitsPurchasedCustom: 0,
  unitsPurchasedUsed: 0,
  totalCapitalSpent: 0,
  totalRefurbsCompleted: 0,
  totalGrantsWon: 0,
  totalGrantDollars: 0,
  inHouseRepairsCompleted: 0,
  dealerRepairsCompleted: 0,
  donorKitsHarvested: 0,
  donorKitsUsed: 0,
  totalBreakdowns: 0,
  zeroBreakdownStreak: 0,
  bestZeroBreakdownStreak: 0,
  mutualAidActionsCompleted: 0,
  budgetHearingsTotal: 0,
  budgetHearingsPassed: 0,
  budgetHearingsUnanimous: 0,
  budgetPassStreak: 0,
  bestBudgetPassStreak: 0,
  operatingDeficitMonths: 0
};

export const HALL_OF_FAME_CAP = 6;

export function backfillCareerStats({
  savedStats,
  fleet = [],
  retiredFleet = [],
  grants = [],
  budgetHearingHistory = [],
  decisionHistory = [],
  donorPartsKits = {},
  analytics = null,
  councilApproval = 70
}) {
  const base = { ...INITIAL_CAREER_STATS, ...(savedStats && typeof savedStats === 'object' ? savedStats : {}) };

  // Infer sensible floors from persisted histories for older saves
  const awardedGrants = (grants || []).filter((g) => g.status === 'Awarded');
  const grantDollars = awardedGrants.reduce((s, g) => s + (g.federalShare || 0), 0);
  const passedHearings = (budgetHearingHistory || []).filter((h) => (h.yesCount || 0) >= 3);
  const unanimousHearings = (budgetHearingHistory || []).filter((h) => (h.yesCount || 0) === 5);
  const donorRetiredCount = (retiredFleet || []).filter((r) => r.disposition === 'Parts Donor').length;
  const stockedKits = Object.values(donorPartsKits || {}).reduce((s, v) => s + (Number(v) || 0), 0);
  const refurbedCount =
    fleet.filter((u) => u.refurbished).length + retiredFleet.filter((r) => r.refurbished).length;
  const mutualDecisions = (decisionHistory || []).filter(
    (d) =>
      (d.decisionId === 'mutual-aid-loan' && !String(d.choiceLabel || '').toLowerCase().includes('decline')) ||
      (d.decisionId === 'bulk-equipment-coop' && !String(d.choiceLabel || '').toLowerCase().includes('pass')) ||
      (d.decisionId === 'joint-training-drill' && !String(d.choiceLabel || '').toLowerCase().includes('decline'))
  ).length;

  const curIso = analytics?.isoClass || 6;

  return {
    ...base,
    bestIsoClass: Math.min(base.bestIsoClass || 6, curIso),
    peakApproval: Math.max(base.peakApproval || 70, councilApproval || 70),
    peakFleetSize: Math.max(base.peakFleetSize || 8, fleet.length),
    totalGrantsWon: Math.max(base.totalGrantsWon || 0, awardedGrants.length),
    totalGrantDollars: Math.max(base.totalGrantDollars || 0, grantDollars),
    budgetHearingsTotal: Math.max(base.budgetHearingsTotal || 0, (budgetHearingHistory || []).length),
    budgetHearingsPassed: Math.max(base.budgetHearingsPassed || 0, passedHearings.length),
    budgetHearingsUnanimous: Math.max(base.budgetHearingsUnanimous || 0, unanimousHearings.length),
    bestBudgetPassStreak: Math.max(base.bestBudgetPassStreak || 0, passedHearings.length > 0 ? 1 : 0),
    donorKitsHarvested: Math.max(base.donorKitsHarvested || 0, donorRetiredCount, stockedKits),
    totalRefurbsCompleted: Math.max(base.totalRefurbsCompleted || 0, refurbedCount),
    mutualAidActionsCompleted: Math.max(base.mutualAidActionsCompleted || 0, mutualDecisions)
  };
}

function countFullSpectrumCategories(fleet = []) {
  const activeFront = fleet.filter((u) => u.role === 'Frontline' && u.status === 'Active');
  let count = 0;
  if (activeFront.some((u) => isEngine(u.category))) count += 1;
  if (activeFront.some((u) => isAerial(u.category))) count += 1;
  if (activeFront.some((u) => u.category === 'ambulance')) count += 1;
  if (activeFront.some((u) => isHeavyRescue(u.category))) count += 1;
  if (activeFront.some((u) => isBrush(u.category))) count += 1;
  if (activeFront.some((u) => isTanker(u.category))) count += 1;
  if (activeFront.some((u) => isHazMat(u.category))) count += 1;
  if (activeFront.some((u) => isCommandSuv(u.category))) count += 1;
  return count;
}

export const TROPHY_CATEGORIES = [
  { id: 'all', label: 'All Plaques' },
  { id: 'operations', label: 'Operations' },
  { id: 'fleet', label: 'Fleet & OEM' },
  { id: 'yard', label: 'The Yard' },
  { id: 'town-hall', label: 'Town Hall' }
];

export const TROPHY_CATALOG = [
  // --- OPERATIONS (4) ---
  {
    id: 'all-hands-working',
    category: 'operations',
    tier: 'bronze',
    title: 'All Hands Working',
    desc: 'Answer 3 Major Incidents with 100% Northbridge apparatus (zero mutual-aid gaps).',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.majorIncidentsFull || 0;
      return { current: cur, target: 3, label: `${Math.min(cur, 3)} / 3 Full Responses`, met: cur >= 3 };
    }
  },
  {
    id: 'four-alarm-commander',
    category: 'operations',
    tier: 'gold',
    title: 'No Mutual Aid Needed',
    desc: 'Answer a 4-Alarm (8-Truck) Regional Emergency with 100% Northbridge apparatus.',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.fullFourAlarmWins || 0;
      return { current: cur, target: 1, label: `${Math.min(cur, 1)} / 1 4-Alarm Sweep`, met: cur >= 1 };
    }
  },
  {
    id: 'iso-class-2',
    category: 'operations',
    tier: 'silver',
    title: 'Premier Fire Protection',
    desc: 'Elevate Northbridge Fire-Rescue to ISO PPC Class 2 or better (75+ ISO points).',
    evaluate: ({ careerStats, analytics }) => {
      const best = Math.min(careerStats.bestIsoClass || 6, analytics?.isoClass || 6);
      const pts = analytics?.isoPoints || 0;
      return {
        current: best <= 2 ? 75 : Math.min(74, pts),
        target: 75,
        label: best <= 2 ? `Achieved Class ${best}` : `Class ${best} (${pts}/75 pts)`,
        met: best <= 2
      };
    }
  },
  {
    id: 'iso-class-1',
    category: 'operations',
    tier: 'gold',
    title: 'ISO Class 1 Elite',
    desc: 'Achieve the highest municipal fire rating in the nation: ISO PPC Class 1 (85+ ISO pts).',
    evaluate: ({ careerStats, analytics }) => {
      const best = Math.min(careerStats.bestIsoClass || 6, analytics?.isoClass || 6);
      const pts = analytics?.isoPoints || 0;
      return {
        current: best <= 1 ? 85 : Math.min(84, pts),
        target: 85,
        label: best <= 1 ? 'Achieved Class 1' : `Class ${best} (${pts}/85 pts)`,
        met: best <= 1
      };
    }
  },

  // --- FLEET & OEM (4) ---
  {
    id: 'custom-iron',
    category: 'fleet',
    tier: 'bronze',
    title: 'Custom Iron',
    desc: 'Place a brand-new Custom OEM factory apparatus into active Northbridge service.',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.unitsPurchasedCustom || 0;
      return { current: cur, target: 1, label: `${Math.min(cur, 1)} / 1 Custom Delivery`, met: cur >= 1 };
    }
  },
  {
    id: 'brand-loyal',
    category: 'fleet',
    tier: 'silver',
    title: 'Brand Loyal',
    desc: 'Reach Tier 2 OEM Fleet Standardization (4+ heavy fire rigs from a single OEM).',
    evaluate: ({ standardization }) => {
      const list = standardization?.brandList || [];
      const maxCount = Math.max(0, ...list.map((b) => b.count || 0));
      const met = Boolean(standardization?.hasAnyTier2);
      return {
        current: met ? 4 : Math.min(3, maxCount),
        target: 4,
        label: met ? 'Tier 2 Achieved' : `${maxCount} / 4 Same-OEM Rigs`,
        met
      };
    }
  },
  {
    id: 'ironclad-fleet',
    category: 'fleet',
    tier: 'silver',
    title: 'Ironclad Fleet',
    desc: 'Maintain 85%+ average frontline condition with zero active coverage gaps.',
    evaluate: ({ analytics }) => {
      const cond = analytics?.avgCond || 0;
      const gaps = analytics?.coverageGaps?.length || 0;
      const met = cond >= 85 && gaps === 0;
      return {
        current: met ? 85 : Math.min(84, cond),
        target: 85,
        label: gaps > 0 ? `${cond}% Cond (${gaps} gap${gaps === 1 ? '' : 's'})` : `${cond}% / 85% Cond`,
        met
      };
    }
  },
  {
    id: 'full-spectrum',
    category: 'fleet',
    tier: 'gold',
    title: 'Full-Spectrum Department',
    desc: 'Simultaneously field all 8 frontline types: Engine, Aerial, Medic, Heavy Rescue, Brush, Tanker, HazMat & SUV.',
    evaluate: ({ fleet }) => {
      const cur = countFullSpectrumCategories(fleet);
      return { current: cur, target: 8, label: `${cur} / 8 Frontline Types`, met: cur >= 8 };
    }
  },

  // --- THE YARD (4) ---
  {
    id: 'wrench-turners',
    category: 'yard',
    tier: 'bronze',
    title: 'Wrench Turners',
    desc: 'Complete 3 in-house repairs, overhauls, or refurbishments inside The Yard’s Maintenance Bays.',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.inHouseRepairsCompleted || 0;
      return { current: cur, target: 3, label: `${Math.min(cur, 3)} / 3 Yard Jobs`, met: cur >= 3 };
    }
  },
  {
    id: 'parts-scavenger',
    category: 'yard',
    tier: 'silver',
    title: 'Parts Scavenger',
    desc: 'Strip a rig as a Parts Donor at The Yard and apply a Donor Parts Kit to an in-house repair.',
    evaluate: ({ careerStats }) => {
      const harv = careerStats.donorKitsHarvested || 0;
      const used = careerStats.donorKitsUsed || 0;
      const steps = (harv >= 1 ? 1 : 0) + (used >= 1 ? 1 : 0);
      return {
        current: steps,
        target: 2,
        label: steps === 2 ? 'Harvested & Applied' : harv >= 1 ? '1/2 — Apply Kit in Yard' : '0/2 — Strip a Donor Rig',
        met: harv >= 1 && used >= 1
      };
    }
  },
  {
    id: 'zero-breakdown-run',
    category: 'yard',
    tier: 'silver',
    title: 'Preventive Pride',
    desc: 'Operate Northbridge for 6 consecutive months with zero fleet breakdowns.',
    evaluate: ({ careerStats }) => {
      const best = Math.max(careerStats.bestZeroBreakdownStreak || 0, careerStats.zeroBreakdownStreak || 0);
      return { current: Math.min(best, 6), target: 6, label: `${Math.min(best, 6)} / 6 Clean Months`, met: best >= 6 };
    }
  },
  {
    id: 'master-mechanic',
    category: 'yard',
    tier: 'gold',
    title: 'Master Mechanic',
    desc: 'Fully upgrade The Yard with both the Heavy Aerial Lift & Pit and Maintenance Bay 3.',
    evaluate: ({ stations }) => {
      const yard = getYardStation(stations);
      const hasLift = Boolean(yard?.hasAerialLift);
      const hasBay3 = (yard?.maintenanceBays || 2) >= 3;
      const steps = (hasLift ? 1 : 0) + (hasBay3 ? 1 : 0);
      return {
        current: steps,
        target: 2,
        label: steps === 2 ? 'Aerial Lift + 3 Bays Built' : `${steps} / 2 Yard Upgrades`,
        met: hasLift && hasBay3
      };
    }
  },

  // --- TOWN HALL (4) ---
  {
    id: 'good-neighbor',
    category: 'town-hall',
    tier: 'bronze',
    title: 'Good Neighbor',
    desc: 'Complete 3 regional mutual-aid loans, joint training drills, or equipment co-ops with neighboring towns.',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.mutualAidActionsCompleted || 0;
      return { current: cur, target: 3, label: `${Math.min(cur, 3)} / 3 Regional Actions`, met: cur >= 3 };
    }
  },
  {
    id: 'unanimous-confidence',
    category: 'town-hall',
    tier: 'silver',
    title: 'Unanimous Confidence',
    desc: 'Earn a 5–0 unanimous vote at an Annual Town Council Budget Hearing.',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.budgetHearingsUnanimous || 0;
      return { current: cur, target: 1, label: `${Math.min(cur, 1)} / 1 Unanimous Vote`, met: cur >= 1 };
    }
  },
  {
    id: 'grant-magnet',
    category: 'town-hall',
    tier: 'silver',
    title: 'Federal Grant Magnet',
    desc: 'Win 2 or more FEMA AFG Federal Apparatus Grants for Northbridge.',
    evaluate: ({ careerStats }) => {
      const cur = careerStats.totalGrantsWon || 0;
      return { current: cur, target: 2, label: `${Math.min(cur, 2)} / 2 FEMA Grants Won`, met: cur >= 2 };
    }
  },
  {
    id: 'three-peat-budget',
    category: 'town-hall',
    tier: 'gold',
    title: 'Three-Peat Mandate',
    desc: 'Pass 3 consecutive Annual Town Council Budget Hearings.',
    evaluate: ({ careerStats }) => {
      const best = Math.max(careerStats.bestBudgetPassStreak || 0, careerStats.budgetPassStreak || 0);
      return { current: Math.min(best, 3), target: 3, label: `${Math.min(best, 3)} / 3 Passed in a Row`, met: best >= 3 };
    }
  }
];

export function evaluateTrophies({
  unlockedTrophies = {},
  monthLabel = 'Jan 2026',
  careerStats,
  fleet,
  stations,
  analytics,
  standardization
}) {
  const nextUnlocked = { ...(unlockedTrophies || {}) };
  const newlyUnlocked = [];

  const trophyItems = TROPHY_CATALOG.map((t) => {
    const res = t.evaluate({ careerStats, fleet, stations, analytics, standardization });
    const alreadyUnlocked = Boolean(nextUnlocked[t.id]);
    if (!alreadyUnlocked && res.met) {
      nextUnlocked[t.id] = { unlockedDate: monthLabel };
      newlyUnlocked.push(t);
    }
    const unlockedInfo = nextUnlocked[t.id] || null;
    const pct = unlockedInfo
      ? 100
      : Math.max(0, Math.min(99, Math.round(((res.current || 0) / Math.max(1, res.target || 1)) * 100)));
    return {
      ...t,
      unlocked: Boolean(unlockedInfo),
      unlockedDate: unlockedInfo?.unlockedDate || null,
      progressPct: pct,
      progressLabel: unlockedInfo ? `Earned • ${unlockedInfo.unlockedDate}` : res.label
    };
  });

  return { nextUnlocked, newlyUnlocked, trophyItems };
}

function scoreToGrade(score) {
  if (score >= 93) return { letter: 'A+', color: 'text-emerald-300', bg: 'bg-emerald-500/20 border-emerald-400/50' };
  if (score >= 88) return { letter: 'A', color: 'text-emerald-300', bg: 'bg-emerald-500/20 border-emerald-500/45' };
  if (score >= 83) return { letter: 'A-', color: 'text-emerald-400', bg: 'bg-emerald-500/15 border-emerald-500/40' };
  if (score >= 78) return { letter: 'B+', color: 'text-sky-300', bg: 'bg-sky-500/20 border-sky-400/45' };
  if (score >= 72) return { letter: 'B', color: 'text-sky-300', bg: 'bg-sky-500/15 border-sky-500/40' };
  if (score >= 66) return { letter: 'B-', color: 'text-amber-300', bg: 'bg-amber-500/15 border-amber-500/40' };
  if (score >= 60) return { letter: 'C+', color: 'text-amber-300', bg: 'bg-amber-500/15 border-amber-500/40' };
  if (score >= 53) return { letter: 'C', color: 'text-orange-300', bg: 'bg-orange-500/15 border-orange-500/40' };
  if (score >= 46) return { letter: 'C-', color: 'text-rose-300', bg: 'bg-rose-500/15 border-rose-500/40' };
  return { letter: 'D', color: 'text-rose-400', bg: 'bg-rose-500/20 border-rose-500/50' };
}

export function computeChiefTenureRank({ monthIndex = 0, unlockedCount = 0 }) {
  const yearsServed = Math.floor(monthIndex / 12);
  const score = yearsServed * 2 + unlockedCount * 1.5;
  if (score >= 28 && unlockedCount >= 12) {
    return { level: 5, title: 'Northbridge Fire Legend', nextHint: 'Highest Executive Honor Achieved' };
  }
  if (score >= 20 && unlockedCount >= 8) {
    return { level: 4, title: 'Regional Fire Executive', nextHint: 'Reach 12+ Trophies & 5+ yrs for Fire Legend' };
  }
  if (score >= 13 && unlockedCount >= 5) {
    return { level: 3, title: 'Municipal Fleet Commander', nextHint: 'Earn 8+ Trophies for Regional Fire Executive' };
  }
  if (score >= 7 && unlockedCount >= 2) {
    return { level: 2, title: 'Senior Fire Chief', nextHint: 'Earn 5+ Trophies for Municipal Fleet Commander' };
  }
  if (monthIndex >= 6 || unlockedCount >= 1) {
    return { level: 1, title: 'Fire Chief', nextHint: 'Serve 1+ yr & earn 2 Trophies for Senior Fire Chief' };
  }
  return { level: 0, title: 'Probationary Fire Chief', nextHint: 'Complete 6 months or earn 1 Trophy to advance' };
}

export function computeChiefReportCard({
  analytics,
  fleet = [],
  stations = [],
  directives = [],
  monthIndex = 0,
  currentYear = 2026,
  operatingFund = 0,
  councilApproval = 70,
  careerStats = INITIAL_CAREER_STATS,
  standardization = null,
  unlockedCount = 0
}) {
  // 1. Readiness & Coverage (30%)
  const isoPts = analytics?.isoPoints || 45;
  const avgCond = analytics?.avgCond || 45;
  const gapCount = analytics?.coverageGaps?.length || 0;
  const readinessScore = Math.max(
    25,
    Math.min(100, Math.round(isoPts * 0.58 + avgCond * 0.45 - gapCount * 11))
  );

  // 2. Incident Command (25%)
  const fought = careerStats.majorIncidentsFought || 0;
  const fullRate = fought > 0 ? (careerStats.majorIncidentsFull || 0) / fought : null;
  const spectrumCount = countFullSpectrumCategories(fleet);
  const incidentBase = fullRate !== null ? Math.round(45 + fullRate * 48) : 72;
  const incidentScore = Math.max(
    25,
    Math.min(100, incidentBase + Math.min(10, (careerStats.fullFourAlarmWins || 0) * 5 + Math.max(0, spectrumCount - 3) * 2))
  );

  // 3. Fiscal Stewardship (25%)
  const hearingsTotal = Math.max(
    careerStats.budgetHearingsTotal || 0,
    careerStats.budgetHearingsPassed || 0
  );
  const passRate = hearingsTotal > 0 ? (careerStats.budgetHearingsPassed || 0) / hearingsTotal : null;
  let fiscalScore = Math.round(councilApproval * 0.65 + (passRate !== null ? passRate * 32 : 24));
  fiscalScore += Math.min(8, (careerStats.budgetHearingsUnanimous || 0) * 4);
  fiscalScore -= Math.min(20, (careerStats.operatingDeficitMonths || 0) * 5);
  if (operatingFund < 0) fiscalScore -= 12;
  fiscalScore = Math.max(25, Math.min(100, fiscalScore));

  // 4. Fleet Modernization (20%)
  const frontline = fleet.filter((u) => u.role === 'Frontline');
  const compliantFront = frontline.filter((u) => {
    const age = Math.max(0, currentYear - u.year);
    return age < getNfpaLimits(u.category).frontline;
  }).length;
  const nfpaPct = frontline.length > 0 ? compliantFront / frontline.length : 0.5;
  const claimedDirs = directives.filter((d) => d.claimed).length;
  const yard = getYardStation(stations);
  const yardBonus = (yard?.hasAerialLift ? 8 : 0) + ((yard?.maintenanceBays || 2) >= 3 ? 8 : 0);
  const oemBonus = standardization?.hasAnyTier2
    ? 12
    : (standardization?.brandList || []).some((b) => b.tier >= 1)
    ? 6
    : 0;
  const modScore = Math.max(
    25,
    Math.min(100, Math.round(42 + nfpaPct * 34 + claimedDirs * 5 + yardBonus + oemBonus))
  );

  const weightedTotal = Math.round(
    readinessScore * 0.3 + incidentScore * 0.25 + fiscalScore * 0.25 + modScore * 0.2
  );
  const overallGrade = scoreToGrade(weightedTotal);
  const tenure = computeChiefTenureRank({ monthIndex, unlockedCount });

  return {
    weightedTotal,
    overallGrade,
    tenure,
    pillars: [
      {
        id: 'readiness',
        label: 'Readiness & Coverage',
        weight: '30%',
        score: readinessScore,
        grade: scoreToGrade(readinessScore),
        detail: `ISO Class ${analytics?.isoClass || 6} (${isoPts} pts) • ${avgCond}% avg cond • ${gapCount} gap${gapCount === 1 ? '' : 's'}`
      },
      {
        id: 'incidents',
        label: 'Incident Command',
        weight: '25%',
        score: incidentScore,
        grade: scoreToGrade(incidentScore),
        detail:
          fought > 0
            ? `${careerStats.majorIncidentsFull}/${fought} full responses (${Math.round(fullRate * 100)}%) • ${spectrumCount}/8 frontline types`
            : `No major incidents yet • ${spectrumCount}/8 frontline specialty types`
      },
      {
        id: 'fiscal',
        label: 'Fiscal Stewardship',
        weight: '25%',
        score: fiscalScore,
        grade: scoreToGrade(fiscalScore),
        detail: `${councilApproval}% approval • ${careerStats.budgetHearingsPassed || 0} budgets passed (${careerStats.budgetHearingsUnanimous || 0} unanimous)`
      },
      {
        id: 'modernization',
        label: 'Fleet Modernization',
        weight: '20%',
        score: modScore,
        grade: scoreToGrade(modScore),
        detail: `${compliantFront}/${frontline.length} NFPA-current • ${claimedDirs} directive${claimedDirs === 1 ? '' : 's'} certified`
      }
    ]
  };
}

export function computeHallOfFameSpotlights({ fleet = [], retiredFleet = [], currentYear = 2026 }) {
  const combined = [
    ...fleet.map((u) => ({
      ...u,
      isRetired: false,
      statRuns: estimateUnitRunsFallback(u, currentYear),
      statMileage: u.mileage || 0,
      statAge: Math.max(0, currentYear - (u.year || currentYear)),
      statCondition: Math.round(u.condition || 0),
      statusLabel: u.role === 'Frontline' ? 'Active Frontline' : 'Active Reserve'
    })),
    ...retiredFleet.map((r) => {
      const retYr = 2026 + Math.floor((r.retiredMonthIndex || 0) / 12);
      return {
        ...r,
        isRetired: true,
        statRuns: r.finalRuns || 0,
        statMileage: r.finalMileage || 0,
        statAge: Math.max(0, retYr - (r.year || retYr)),
        statCondition: Math.round(r.finalCondition || 0),
        statusLabel: `${r.disposition} • ${r.retiredDate}`
      };
    })
  ];

  const workhorse =
    combined.length > 0
      ? [...combined].sort((a, b) => b.statRuns - a.statRuns || a.year - b.year)[0]
      : null;

  const oldestIron =
    combined.length > 0
      ? [...combined].sort((a, b) => b.statAge - a.statAge || a.year - b.year)[0]
      : null;

  const roadWarrior =
    combined.length > 0
      ? [...combined].sort((a, b) => b.statMileage - a.statMileage || b.statRuns - a.statRuns)[0]
      : null;

  const topProceeds =
    retiredFleet.length > 0
      ? [...retiredFleet]
          .sort((a, b) => (b.proceeds || 0) - (a.proceeds || 0))
          .map((r) => ({
            ...r,
            isRetired: true,
            statRuns: r.finalRuns || 0,
            statMileage: r.finalMileage || 0,
            statCondition: Math.round(r.finalCondition || 0),
            statusLabel: `${r.disposition} • ${r.retiredDate}`
          }))[0]
      : null;

  return { workhorse, oldestIron, roadWarrior, topProceeds };
}

export function buildRetiredSnapshot(unit, extras = {}) {
  return {
    id: unit.id,
    callsign: unit.callsign,
    year: unit.year,
    brand: unit.brand,
    model: unit.model,
    category: unit.category,
    cabStyle: unit.cabStyle || null,
    upfitOption: unit.upfitOption || 'standard',
    tankGal: unit.tankGal || null,
    pumpGpm: unit.pumpGpm || null,
    bodyMaterial: unit.bodyMaterial || null,
    customLivery: unit.customLivery || null,
    isUsedPaint: Boolean(unit.isUsedPaint),
    refurbished: Boolean(unit.refurbished),
    ...extras
  };
}

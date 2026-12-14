import { REGIONAL_DEPARTMENTS } from '../data/liveries.js';
import { fmtMoney, fmtShortMoney, isAerial } from './format.js';
import { computeOemStandardization } from './standardization.js';

export const INITIAL_YEARLY_METRICS = {
  totalCalls: 0,
  majorIncidentsFought: 0,
  majorIncidentsFull: 0,
  majorIncidentsShortfall: 0,
  breakdownsCount: 0,
  deliveriesCount: 0,
  startingIsoClass: 5
};

export const COUNCIL_MEMBERS = [
  {
    id: 'finance',
    name: 'Arthur Pendelton',
    title: 'Finance Chair',
    seat: 'Seat 1 • Fiscal Hawk',
    focus: 'Operating reserves, lease debt & tax discipline',
    tierPenalty: { baseline: 0, growth: -1, modernization: -2 }
  },
  {
    id: 'safety',
    name: 'Elena Ramirez',
    title: 'Public Safety Chair',
    seat: 'Seat 2 • Emergency Services',
    focus: 'ISO Class, major incident response & fleet readiness',
    tierPenalty: { baseline: 0, growth: 0, modernization: 0 }
  },
  {
    id: 'neighborhood',
    name: 'Marcus Vance',
    title: 'Selectboard Rep',
    seat: 'Seat 3 • Neighborhoods',
    focus: 'Public approval, station coverage & community trust',
    tierPenalty: { baseline: 0, growth: 0, modernization: -1 }
  },
  {
    id: 'labor',
    name: 'Diane Kowalski',
    title: 'Labor & Safety Liaison',
    seat: 'Seat 4 • Crew Welfare',
    focus: 'Preventive maintenance, rig condition & crew safety',
    tierPenalty: { baseline: 0, growth: 0, modernization: 0 }
  },
  {
    id: 'moderator',
    name: 'Thomas Gallagher',
    title: 'Town Moderator',
    seat: 'Seat 5 • Swing Vote',
    focus: 'Balanced leadership & persuasive testimony',
    tierPenalty: { baseline: 0, growth: -1, modernization: -2 }
  }
];

export const REQUEST_TIERS = [
  {
    id: 'baseline',
    label: 'Baseline Renewal',
    shortLabel: '100% Baseline',
    multiplier: 1.0,
    permanentCapRaise: 0,
    desc: 'Standard renewal of your existing municipal Capital & Operating funding. Easiest to pass.'
  },
  {
    id: 'growth',
    label: 'Targeted Growth (+15%)',
    shortLabel: '+15% Growth',
    multiplier: 1.15,
    permanentCapRaise: 0,
    desc: '+15% total funding this year. Finance Chair & Moderator are 1 notch tougher.'
  },
  {
    id: 'modernization',
    label: 'Fleet Modernization (+30%)',
    shortLabel: '+30% + Perm Raise',
    multiplier: 1.3,
    permanentCapRaise: 25000,
    desc: '+30% funding this year PLUS a permanent +$25k/yr Capital Grant increase. Tough sell unless Q&A went well!'
  }
];

export const ALLOCATION_SPLITS = [
  {
    id: 'capital',
    label: 'Capital-Heavy',
    desc: 'Shift $120k toward Capital Fund for new trucks, demos & bay construction.',
    capitalShift: 120000
  },
  {
    id: 'balanced',
    label: 'Balanced Split',
    desc: 'Keep Northbridge’s standard Capital / Operating funding ratio.',
    capitalShift: 0
  },
  {
    id: 'operating',
    label: 'Operating & Shop Focus',
    desc: 'Shift $120k toward Operating Fund for Premium PM, repairs & overhauls.',
    capitalShift: -120000
  }
];

export function clampStance(score) {
  return Math.max(-2, Math.min(2, Math.round(score)));
}

export function getStanceMeta(score) {
  const s = clampStance(score);
  if (s >= 2) return { label: 'Firm Yes', short: 'Yes', color: 'text-emerald-300', bg: 'bg-emerald-500/20 border-emerald-500/50', prob: 96 };
  if (s === 1) return { label: 'Lean Yes', short: 'Lean Yes', color: 'text-sky-300', bg: 'bg-sky-500/20 border-sky-500/45', prob: 76 };
  if (s === 0) return { label: 'Undecided', short: 'Swing', color: 'text-amber-300', bg: 'bg-amber-500/20 border-amber-500/45', prob: 50 };
  if (s === -1) return { label: 'Lean No', short: 'Lean No', color: 'text-orange-300', bg: 'bg-orange-500/20 border-orange-500/45', prob: 22 };
  return { label: 'Firm No', short: 'No', color: 'text-rose-300', bg: 'bg-rose-500/20 border-rose-500/50', prob: 5 };
}

export function computeBudgetAllocation({
  annualCapitalBudget,
  annualOperatingBudget,
  tierId = 'baseline',
  splitId = 'balanced',
  isCompromise = false
}) {
  const tier = REQUEST_TIERS.find((t) => t.id === tierId) || REQUEST_TIERS[0];
  const split = ALLOCATION_SPLITS.find((s) => s.id === splitId) || ALLOCATION_SPLITS[1];
  const mult = isCompromise ? 0.9 : tier.multiplier;

  const baseCap = Math.round((annualCapitalBudget * mult) / 1000) * 1000;
  const baseOp = Math.round((annualOperatingBudget * mult) / 1000) * 1000;
  const total = baseCap + baseOp;

  const shift = isCompromise ? Math.round(split.capitalShift * 0.75 / 1000) * 1000 : split.capitalShift;
  let cap = baseCap + shift;
  let op = baseOp - shift;

  // Guard rails so neither fund drops below healthy floor
  const minOp = 200000;
  const minCap = 250000;
  if (op < minOp) {
    op = minOp;
    cap = Math.max(minCap, total - op);
  }
  if (cap < minCap) {
    cap = minCap;
    op = Math.max(minOp, total - cap);
  }

  return {
    tier,
    split,
    capitalAward: cap,
    operatingAward: op,
    totalAward: cap + op,
    permanentCapRaise: isCompromise ? 0 : tier.permanentCapRaise
  };
}

export function getAdjustedStancesForTier(stances, tierId) {
  const out = {};
  COUNCIL_MEMBERS.forEach((m) => {
    const base = stances[m.id] ?? 0;
    const pen = m.tierPenalty[tierId] || 0;
    out[m.id] = clampStance(base + pen);
  });
  return out;
}

function pickRandomTown() {
  return REGIONAL_DEPARTMENTS[Math.floor(Math.random() * REGIONAL_DEPARTMENTS.length)] || REGIONAL_DEPARTMENTS[0];
}

function buildQuestionPool({
  fiscalYear,
  fleet,
  buildQueue,
  leases,
  operatingFund,
  annualCapitalBudget,
  pmLevel,
  councilApproval,
  analytics,
  yearlyMetrics
}) {
  const frontline = fleet.filter((u) => u.role === 'Frontline');
  const oldestFrontline = [...frontline].sort((a, b) => a.year - b.year)[0] || fleet[0] || null;
  const oldestAge = oldestFrontline ? Math.max(0, fiscalYear - oldestFrontline.year) : 0;
  const annualLeaseTotal = leases.reduce((s, l) => s + (l.annualPayment || 0), 0);
  const std = computeOemStandardization(fleet);
  const bestBrand = std.brandList[0] || null;
  const town = pickRandomTown();
  const hasTier = std.brandList.some((b) => b.tier >= 1);

  const pool = [];

  // 1. Aging Frontline Fleet (high priority if any frontline rig is 13+ yrs)
  if (oldestFrontline) {
    pool.push({
      id: 'aging-fleet',
      priority: oldestAge >= 13 ? 10 : 4,
      councilorId: 'safety',
      councilorName: 'Elena Ramirez',
      councilorTitle: 'Public Safety Chair',
      prompt: `${oldestFrontline.callsign} (${oldestFrontline.year} ${oldestFrontline.brand}) is now ${oldestAge} years old at ${Math.round(oldestFrontline.condition)}% condition. What is your plan to keep frontline reliability from slipping?`,
      options: [
        {
          id: 'commit-replace',
          label: 'Prioritize Scheduled Frontline Replacement',
          detail: 'Emphasize NFPA retirement standards and replacing aging rigs before breakdowns hit.',
          preview: '+Public Safety • +Labor • -Finance',
          shifts: { safety: 1, labor: 1, finance: -1 },
          reaction: 'Ramirez nods: "Glad to hear frontline replacement is at the top of your capital list."'
        },
        {
          id: 'balanced-refurb',
          label: 'Blend Refurbishments & Targeted Purchases',
          detail: 'Show how OEM refurbs and Preventive Maintenance extend useful life responsibly.',
          preview: '+Finance • +Moderator',
          shifts: { finance: 1, moderator: 1 },
          reaction: 'Pendelton appreciates the fiscal discipline, and Moderator Gallagher likes the balanced approach.'
        },
        {
          id: 'highlight-queue',
          label: buildQueue.length > 0 ? 'Point to Active Factory Build Pipeline' : 'Highlight Reserve Backfill Coverage',
          detail:
            buildQueue.length > 0
              ? `Note that ${buildQueue.length} rig${buildQueue.length > 1 ? 's are' : ' is'} already on order to modernize the fleet.`
              : 'Explain how Northbridge’s Reserve Pool backfills frontline bays seamlessly.',
          preview: '+Public Safety • +Neighborhood',
          shifts: { safety: 1, neighborhood: 1 },
          reaction: 'Both Public Safety and Neighborhood reps feel reassured by your continuity plan.'
        }
      ]
    });
  }

  // 2. Lease Debt & Capital Discipline (high priority if leases exist)
  pool.push({
    id: 'lease-burden',
    priority: annualLeaseTotal >= 140000 ? 10 : 5,
    councilorId: 'finance',
    councilorName: 'Arthur Pendelton',
    councilorTitle: 'Finance Chair',
    prompt:
      annualLeaseTotal > 0
        ? `Northbridge owes ${fmtMoney(annualLeaseTotal)}/yr in apparatus leases this January. Why should taxpayers trust you with more Capital funding?`
        : 'Apparatus prices have climbed past $850k for a pumper and $1.4M for an aerial. How are you protecting Northbridge taxpayers?',
    options: [
      {
        id: 'oem-discipline',
        label: hasTier && bestBrand ? `Cite ${bestBrand.brand} OEM Standardization Savings` : 'Commit to Fleet Standardization & Multi-Unit Discounts',
        detail:
          hasTier && bestBrand
            ? `Your ${bestBrand.brand} standardization already cuts OEM prices & maintenance costs.`
            : 'Explain how standardizing on one fire OEM cuts parts and contract pricing.',
        preview: hasTier ? '+2 Finance • +Public Safety' : '+Finance • +Moderator',
        shifts: hasTier ? { finance: 2, safety: 1 } : { finance: 1, moderator: 1 },
        reaction: hasTier
          ? `Pendelton checks the spreadsheet: "Hard numbers! Those ${bestBrand.brand} loyalty discounts are real taxpayer savings."`
          : 'Pendelton approves of the cost-control roadmap.'
      },
      {
        id: 'used-market-value',
        label: 'Leverage Used Municipal & Stock Demo Deals',
        detail: `Point out bargains from neighboring towns like ${town.dept || 'Oakridge FD'} to stretch every Capital dollar.`,
        preview: '+Finance • +Neighborhood • -Labor',
        shifts: { finance: 1, neighborhood: 1, labor: -1 },
        reaction: 'Pendelton smiles at the savings, though Kowalski worries about crews riding secondhand rigs.'
      },
      {
        id: 'safety-first',
        label: 'Argue Public Safety Cannot Wait on Bargains',
        detail: 'Remind Council that delayed truck replacements cost more in emergency repairs and ISO hikes.',
        preview: '+Labor • +Public Safety • -Finance',
        shifts: { labor: 1, safety: 1, finance: -1 },
        reaction: 'Kowalski and Ramirez back you strongly, while Pendelton mutters about the tax rate.'
      }
    ]
  });

  // 3. Major Incidents & Mutual Aid Shortfalls
  pool.push({
    id: 'major-incidents',
    priority: yearlyMetrics.majorIncidentsShortfall > 0 ? 10 : yearlyMetrics.majorIncidentsFought > 0 ? 8 : 5,
    councilorId: 'neighborhood',
    councilorName: 'Marcus Vance',
    councilorTitle: 'Selectboard Rep',
    prompt:
      yearlyMetrics.majorIncidentsShortfall > 0
        ? `Residents noticed we had ${yearlyMetrics.majorIncidentsShortfall} major-incident mutual aid shortfall${yearlyMetrics.majorIncidentsShortfall > 1 ? 's' : ''} this past year. How will you ensure Northbridge stands on its own?`
        : `Northbridge handled ${yearlyMetrics.totalCalls.toLocaleString()} calls and ${yearlyMetrics.majorIncidentsFought} major multi-company incident${yearlyMetrics.majorIncidentsFought === 1 ? '' : 's'} last year. What do residents get from this budget?`,
    options: [
      {
        id: 'reserve-depth',
        label: 'Invest in Reserve Depth & Zero Coverage Gaps',
        detail: 'Promise strong reserve apparatus so breakdowns never leave a station dark.',
        preview: '+Neighborhood • +Public Safety',
        shifts: { neighborhood: 1, safety: 1 },
        reaction: 'Vance nods: "Keeping every neighborhood station covered is what voters care about most."'
      },
      {
        id: 'iso-insurance',
        label: `Highlight ISO Class ${analytics.isoClass} Insurance Savings`,
        detail: 'Remind homeowners that strong fire protection directly lowers property insurance premiums.',
        preview: analytics.isoClass <= 3 ? '+2 Neighborhood • +Moderator' : '+Neighborhood • +Finance',
        shifts: analytics.isoClass <= 3 ? { neighborhood: 2, moderator: 1 } : { neighborhood: 1, finance: 1 },
        reaction: 'Vance writes that down for the town newsletter — homeowners love lower insurance bills.'
      },
      {
        id: 'regional-coop',
        label: `Emphasize Mutual Aid Partnerships (${town.dept || 'Regional Towns'})`,
        detail: 'Frame regional mutual aid as a smart force-multiplier that avoids overtaxing Northbridge.',
        preview: '+Finance • +Moderator',
        shifts: { finance: 1, moderator: 1 },
        reaction: 'Gallagher and Pendelton like the practical regional perspective.'
      }
    ]
  });

  // 4. Preventive Maintenance & Crew Welfare
  pool.push({
    id: 'pm-crew-safety',
    priority: pmLevel === 'minimal' || yearlyMetrics.breakdownsCount >= 3 ? 9 : 6,
    councilorId: 'labor',
    councilorName: 'Diane Kowalski',
    councilorTitle: 'Labor & Safety Liaison',
    prompt:
      pmLevel === 'minimal'
        ? 'Firefighters are furious about running on Minimal Preventive Maintenance. Will you commit to better shop funding this year?'
        : `Our shop handled ${yearlyMetrics.breakdownsCount} breakdown${yearlyMetrics.breakdownsCount === 1 ? '' : 's'} last year while running ${pmLevel.toUpperCase()} PM. How are you protecting crews on the street?`,
    options: [
      {
        id: 'back-shop',
        label: 'Commit to Strong Preventive Maintenance & Fast Repairs',
        detail: 'Prioritize crew safety, air-conditioned cabs, and proactive shop overhauls.',
        preview: '+2 Labor • -Finance',
        shifts: { labor: 2, finance: -1 },
        reaction: 'Kowalski beams: "That’s the commitment our firefighters needed to hear."'
      },
      {
        id: 'data-driven-pm',
        label: 'Present Breakdown Cost vs. PM ROI Data',
        detail: 'Show Council that steady PM prevents catastrophic $25k+ shop bills.',
        preview: '+Labor • +Finance',
        shifts: { labor: 1, finance: 1 },
        reaction: 'Both Kowalski and Pendelton nod — preventive math bridges both sides of the dais.'
      },
      {
        id: 'modern-rigs',
        label: 'Focus on Newer Apparatus Instead of Patching Old Ones',
        detail: 'Argue that replacing high-mileage rigs cuts shop time better than throwing Operating cash at worn trucks.',
        preview: '+Public Safety • +Moderator',
        shifts: { safety: 1, moderator: 1 },
        reaction: 'Ramirez and Gallagher agree that lifecycle replacement beats endless repairs.'
      }
    ]
  });

  // 5. Operating Cash Cushion / Deficit Scrutiny
  pool.push({
    id: 'operating-cash',
    priority: operatingFund < 130000 || operatingFund > 480000 ? 9 : 4,
    councilorId: 'moderator',
    councilorName: 'Thomas Gallagher',
    councilorTitle: 'Town Moderator',
    prompt:
      operatingFund < 130000
        ? `Your Operating Fund is down to ${fmtMoney(operatingFund)}. How do we know you won't run a deficit mid-year?`
        : operatingFund > 480000
        ? `You’re carrying ${fmtMoney(operatingFund)} in Operating reserves right now. Why shouldn't Council trim your request?`
        : `Council approval sits at ${councilApproval}%. Give us your clearest pitch for why Northbridge Fire-Rescue deserves strong backing in FY ${fiscalYear}.`,
    options: [
      {
        id: 'rainy-day',
        label: 'Explain Storm & Emergency Repair Contingency',
        detail: 'Point out that a single Nor’easter or catastrophic breakdown can wipe out $40k overnight.',
        preview: '+Moderator • +Finance',
        shifts: { moderator: 1, finance: 1 },
        reaction: 'Gallagher nods thoughtfully: "Better to have storm reserves than beg for an emergency appropriation."'
      },
      {
        id: 'community-value',
        label: 'Lean on Community Trust & Fast Response Times',
        detail: 'Highlight open houses, training drills, and Northbridge’s neighborhood presence.',
        preview: '+Moderator • +Neighborhood',
        shifts: { moderator: 1, neighborhood: 1 },
        reaction: 'Vance and Gallagher both smile — public trust carries serious weight at Town Meeting.'
      },
      {
        id: 'iso-excellence',
        label: 'Pitch a Bold Push Toward ISO Class 1–2',
        detail: 'Rally Council around making Northbridge a premier fire-rescue department in the region.',
        preview: '+Public Safety • +Labor • +Moderator • -Finance',
        shifts: { safety: 1, labor: 1, moderator: 1, finance: -1 },
        reaction: 'Energy rises across the chamber, though Pendelton raises an eyebrow at the price tag.'
      }
    ]
  });

  // 6. Aerial & Specialty Capabilities
  const aerialCount = fleet.filter((u) => isAerial(u.category)).length;
  pool.push({
    id: 'specialty-caps',
    priority: aerialCount <= 1 ? 7 : 4,
    councilorId: 'safety',
    councilorName: 'Elena Ramirez',
    councilorTitle: 'Public Safety Chair',
    prompt:
      aerialCount <= 1
        ? 'Northbridge relies heavily on a single Aerial apparatus for elevated rescue and roof ventilation. How do you manage that single point of failure?'
        : 'With commercial growth along I-91 and Mill District, how are you balancing Pumpers, Aerials, and EMS ambulances?',
    options: [
      {
        id: 'plan-expansion',
        label: 'Build Toward Station Directives & Specialty Coverage',
        detail: 'Tie future apparatus purchases directly to Town Council Capital Directives.',
        preview: '+Public Safety • +Moderator',
        shifts: { safety: 1, moderator: 1 },
        reaction: 'Ramirez and Gallagher appreciate seeing your fleet aligned with Town Directives.'
      },
      {
        id: 'ems-focus',
        label: 'Prioritize High-Volume EMS & Quick Turnarounds',
        detail: 'Note that medical runs drive the heaviest mileage and impact everyday residents most.',
        preview: '+Neighborhood • +Labor',
        shifts: { neighborhood: 1, labor: 1 },
        reaction: 'Vance and Kowalski agree — reliable Medics save lives every single day.'
      },
      {
        id: 'grant-leverage',
        label: 'Pair Local Dollars with 90% Federal FEMA AFG Grants',
        detail: 'Promise to chase federal grants on 14+ year old rigs to cut Northbridge’s tax share.',
        preview: '+2 Finance',
        shifts: { finance: 2 },
        reaction: 'Pendelton taps his pen approvingly: "Bring federal grant money to Northbridge and you’ll have my vote."'
      }
    ]
  });

  // Sort by priority (with a small random tie-breaker so each year feels fresh) and pick 3 unique councilors if possible
  const scored = pool
    .map((q) => ({ q, score: q.priority + Math.random() * 2.5 }))
    .sort((a, b) => b.score - a.score);

  const picked = [];
  const usedCouncilors = new Set();
  for (const item of scored) {
    if (picked.length >= 3) break;
    if (!usedCouncilors.has(item.q.councilorId)) {
      picked.push(item.q);
      usedCouncilors.add(item.q.councilorId);
    }
  }
  for (const item of scored) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.id === item.q.id)) {
      picked.push(item.q);
    }
  }
  return picked;
}

export function generateBudgetHearing({
  fiscalYear,
  fleet,
  buildQueue,
  leases,
  operatingFund,
  capitalFund,
  annualCapitalBudget,
  annualOperatingBudget,
  pmLevel,
  councilApproval,
  analytics,
  yearlyMetrics = INITIAL_YEARLY_METRICS
}) {
  const annualLeaseTotal = leases.reduce((s, l) => s + (l.annualPayment || 0), 0);
  const std = computeOemStandardization(fleet);
  const hasTier = std.brandList.some((b) => b.tier >= 1);

  // Starting stance for each of the 5 Councilors based on real gameplay performance
  let financeScore = 0;
  if (operatingFund >= 180000) financeScore += 1;
  if (operatingFund < 0) financeScore -= 2;
  else if (operatingFund < 80000) financeScore -= 1;
  if (annualLeaseTotal > annualCapitalBudget * 0.55) financeScore -= 1;
  if (hasTier) financeScore += 1;

  let safetyScore = 0;
  if (analytics.isoClass <= 3) safetyScore += 2;
  else if (analytics.isoClass === 4) safetyScore += 1;
  else if (analytics.isoClass >= 6) safetyScore -= 1;
  if (analytics.coverageGaps.length > 0) safetyScore -= 1;
  if ((yearlyMetrics.majorIncidentsShortfall || 0) > 0) safetyScore -= 1;
  else if ((yearlyMetrics.majorIncidentsFull || 0) >= 2) safetyScore += 1;

  let neighborhoodScore = 0;
  if (councilApproval >= 80) neighborhoodScore += 2;
  else if (councilApproval >= 68) neighborhoodScore += 1;
  else if (councilApproval < 55) neighborhoodScore -= 1;
  if (analytics.coverageGaps.length > 0) neighborhoodScore -= 1;

  let laborScore = 0;
  if (pmLevel === 'premium') laborScore += 1;
  else if (pmLevel === 'minimal') laborScore -= 2;
  if (analytics.avgCond >= 72) laborScore += 1;
  else if (analytics.avgCond < 55) laborScore -= 1;

  let moderatorScore = 0;
  if (councilApproval >= 82 && analytics.isoClass <= 3) moderatorScore = 1;
  else if (councilApproval < 52) moderatorScore = -1;

  const initialStances = {
    finance: clampStance(financeScore),
    safety: clampStance(safetyScore),
    neighborhood: clampStance(neighborhoodScore),
    labor: clampStance(laborScore),
    moderator: clampStance(moderatorScore)
  };

  const questions = buildQuestionPool({
    fiscalYear,
    fleet,
    buildQueue,
    leases,
    operatingFund,
    annualCapitalBudget,
    pmLevel,
    councilApproval,
    analytics,
    yearlyMetrics
  });

  return {
    id: `bh-${fiscalYear}-${Date.now()}`,
    fiscalYear,
    phase: 'review', // review | qa | proposal | result
    questionIndex: 0,
    stances: initialStances,
    qaLog: [],
    selectedTierId: 'baseline',
    selectedSplitId: 'balanced',
    voteResult: null,
    questions,
    reportCard: {
      totalCalls: yearlyMetrics.totalCalls || 0,
      majorIncidentsFought: yearlyMetrics.majorIncidentsFought || 0,
      majorIncidentsFull: yearlyMetrics.majorIncidentsFull || 0,
      majorIncidentsShortfall: yearlyMetrics.majorIncidentsShortfall || 0,
      breakdownsCount: yearlyMetrics.breakdownsCount || 0,
      deliveriesCount: yearlyMetrics.deliveriesCount || 0,
      startingIsoClass: yearlyMetrics.startingIsoClass || analytics.isoClass,
      isoClass: analytics.isoClass,
      isoPoints: analytics.isoPoints,
      avgCond: analytics.avgCond,
      coverageGapsCount: analytics.coverageGaps.length,
      councilApproval,
      annualLeaseTotal,
      operatingFund,
      capitalFund,
      annualCapitalBudget,
      annualOperatingBudget
    }
  };
}

export function resolveBudgetVote({
  stances,
  tierId,
  splitId,
  annualCapitalBudget,
  annualOperatingBudget
}) {
  const adjusted = getAdjustedStancesForTier(stances, tierId);
  const votes = COUNCIL_MEMBERS.map((m) => {
    const score = adjusted[m.id] ?? 0;
    const meta = getStanceMeta(score);
    const votedYes = Math.random() * 100 < meta.prob;
    return {
      id: m.id,
      name: m.name,
      title: m.title,
      score,
      votedYes,
      quote: votedYes
        ? score >= 2
          ? 'Wholehearted Aye.'
          : 'You earned my Aye vote.'
        : score <= -2
        ? 'Too rich for Northbridge — Nay.'
        : 'Not convinced yet — Nay.'
    };
  });

  const yesCount = votes.filter((v) => v.votedYes).length;
  const noCount = votes.length - yesCount;
  const passed = yesCount >= 3;
  const unanimous = yesCount === 5;

  const alloc = computeBudgetAllocation({
    annualCapitalBudget,
    annualOperatingBudget,
    tierId,
    splitId,
    isCompromise: !passed
  });

  const unanimousBonusCapital = unanimous ? 50000 : 0;
  const approvalDelta = unanimous ? 4 : passed ? 2 : -4;
  const outcome = unanimous ? 'unanimous' : passed ? 'passed' : 'compromise';

  const summary = unanimous
    ? `5–0 UNANIMOUS! ${alloc.tier.shortLabel} approved + $50k Commendation Bonus & +4% Approval.`
    : passed
    ? `${yesCount}–${noCount} PASSED! ${alloc.tier.shortLabel} (${alloc.split.label}) approved.`
    : `${yesCount}–${noCount} REJECTED — Council enacted 90% Compromise Resolution (-4% Approval).`;

  return {
    votes,
    yesCount,
    noCount,
    passed,
    unanimous,
    outcome,
    tierId,
    tierLabel: alloc.tier.label,
    splitId,
    splitLabel: alloc.split.label,
    capitalAward: alloc.capitalAward + unanimousBonusCapital,
    unanimousBonusCapital,
    operatingAward: alloc.operatingAward,
    permanentCapRaise: alloc.permanentCapRaise,
    approvalDelta,
    summary
  };
}

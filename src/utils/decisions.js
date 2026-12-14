import { APPARATUS_MODELS } from '../data/apparatus.js';
import { REGIONAL_DEPARTMENTS } from '../data/liveries.js';
import {
  fmtMoney,
  fmtShortMoney,
  isAerial,
  isBrush,
  isCommandSuv,
  isEngine,
  isHazMat,
  isTanker
} from './format.js';
import { getRefurbCost, getSalvageValue } from './fleet.js';
import { isFireApparatus } from './standardization.js';
import { estimateUnitRunsFallback } from './incidents.js';
import { buildRetiredSnapshot } from './career.js';
import { getOpenYardBayIndex, isUnitBlockedByAerialLift } from './yard.js';

export function rollInitialDecisionCooldown() {
  return 2 + Math.floor(Math.random() * 2); // 2 to 3 months
}

export function rollNextDecisionCooldown() {
  return 3 + Math.floor(Math.random() * 3); // 3 to 5 months
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickTwoDistinctTowns() {
  const first = pickRandom(REGIONAL_DEPARTMENTS);
  const rest = REGIONAL_DEPARTMENTS.filter((t) => t.dept !== first.dept);
  const second = pickRandom(rest);
  return [first, second];
}

function getApparatusTypeNoun(category) {
  if (category === 'ambulance') return 'ambulance';
  if (isAerial(category)) return 'aerial ladder';
  if (category === 'heavy-rescue') return 'heavy rescue';
  if (isBrush(category)) return 'brush truck';
  if (isTanker(category)) return 'tanker';
  if (isHazMat(category)) return 'hazmat command unit';
  if (isCommandSuv(category)) return 'battalion SUV';
  return 'engine';
}

export function buildCancelledDemoListing(town, model, currentYear) {
  const discountedPrice = Math.round((model.baseCost * 0.94 * 0.9) / 5000) * 5000;
  const isCustomChassis = String(model.chassis || '').toLowerCase().includes('custom');
  return {
    id: `mkt-deal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    listingType: 'Dealer Special -10%',
    isDealerSpecial: true,
    sellerName: `${town.dept} Cancelled Build (${model.brand})`,
    modelId: model.id,
    brand: model.brand,
    model: model.model,
    category: model.category,
    categoryLabel: model.categoryLabel,
    year: currentYear,
    condition: 99,
    mileage: 650,
    runs: 0,
    price: discountedPrice,
    deliveryMonths: 2,
    pumpGpm: model.defaultPump,
    tankGal: model.defaultTank,
    aerialHeight: model.aerialHeight,
    upfitOption: 'standard',
    cabStyle: isCustomChassis ? '10" Raised Roof' : model.chassis || 'Standard',
    bodyMaterial: model.brand === 'Seagrave' ? '304L Stainless Steel' : 'Extruded Aluminum',
    durability: model.durability,
    maintFactor: model.maintFactor,
    sellerLivery: town
  };
}

export function rollChiefDecision({
  fleet,
  currentYear,
  monthOfYear,
  monthLabel,
  lastDecisionId,
  activeEffects = [],
  avgFrontlineCond = 60,
  pmLevel = 'standard'
}) {
  const activeReserves = fleet.filter((u) => u.status === 'Active' && u.role === 'Reserve');
  const activeFireRigs = fleet.filter((u) => u.status === 'Active' && isFireApparatus(u.category));
  const activeFrontline = fleet.filter((u) => u.status === 'Active' && u.role === 'Frontline');
  const totalEngines = fleet.filter((u) => isEngine(u.category)).length;
  const totalAerials = fleet.filter((u) => isAerial(u.category)).length;

  const buyoutEligible = fleet.filter((u) => {
    if (u.status !== 'Active') return false;
    const isOldOrWorn = currentYear - u.year >= 10 || u.condition < 60;
    if (!isOldOrWorn) return false;
    if (isAerial(u.category) && totalAerials <= 1) return false;
    if (isEngine(u.category) && totalEngines <= 1) return false;
    return true;
  });

  const activeRecallUnitIds = new Set(
    activeEffects.filter((e) => e.type === 'recall-risk' && e.unitId).map((e) => e.unitId)
  );
  const recallEligible = activeFireRigs.filter((u) => !activeRecallUnitIds.has(u.id));

  const refurbEligible = fleet
    .filter((u) => u.status === 'Active' && u.condition < 70 && !u.refurbished)
    .sort((a, b) => a.condition - b.condition);

  const unionEligible = activeFrontline
    .filter((u) => u.condition < 65)
    .sort((a, b) => a.condition - b.condition);

  const overtimeEligible = fleet
    .filter((u) => u.status === 'In Shop' && u.shopLocation === 'yard-bay' && (u.repairMonths || 0) >= 2)
    .sort((a, b) => b.repairMonths - a.repairMonths);

  const hasCoopActive = activeEffects.some((e) => e.type === 'coop-iso');
  const hasSupplyEffect = activeEffects.some((e) => e.type === 'supply-crunch' || e.type === 'supply-retainer');
  const isWinter = monthOfYear === 10 || monthOfYear === 11 || monthOfYear <= 2; // Nov - Mar

  const builders = [];

  // 1. Mutual Aid Reserve Loan
  if (activeReserves.length >= 1) {
    builders.push(() => {
      const town = pickRandom(REGIONAL_DEPARTMENTS);
      const preferred =
        activeReserves.find((u) => isEngine(u.category)) || activeReserves[0];
      const noun = getApparatusTypeNoun(preferred.category);
      const issueDesc =
        noun === 'ambulance'
          ? 'frontline ambulance blew its turbo'
          : noun === 'aerial ladder'
          ? 'frontline ladder truck failed hydraulic testing'
          : 'frontline engine threw a rod';
      return {
        id: 'mutual-aid-loan',
        category: 'Mutual Aid & Neighboring Towns',
        title: 'Mutual Aid Reserve Loan',
        monthLabel,
        townName: town.dept,
        targetUnitId: preferred.id,
        eligibleReserveIds: activeReserves.map((u) => u.id),
        summary: `${town.dept}'s ${issueDesc} and they are short on backup coverage. Their Chief asks to lease one of Northbridge's Active Reserve units for 3 months under a paid inter-municipal mutual aid agreement.`,
        options: [
          {
            id: 'loan',
            label: 'Approve 3-Month Reserve Loan',
            detail: 'Marks selected reserve On Loan for 3 months (bay stays reserved)',
            effectsText: '+$45k Operating • +2% Approval',
            costFund: null,
            costAmount: 0
          },
          {
            id: 'decline',
            label: 'Decline & Keep Reserve Home',
            detail: 'Protect Northbridge backup readiness (no penalty)',
            effectsText: 'No financial or approval impact',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 2. Direct Cash Buyout Offer
  if (buyoutEligible.length >= 1) {
    builders.push(() => {
      const town = pickRandom(REGIONAL_DEPARTMENTS);
      const sorted = [...buyoutEligible].sort((a, b) => a.year - b.year || a.condition - b.condition);
      const target = sorted[0];
      const auctionVal = getSalvageValue(target, currentYear);
      const offerAmount = Math.round((auctionVal * 1.35) / 500) * 500;
      return {
        id: 'direct-cash-buyout',
        category: 'Mutual Aid & Neighboring Towns',
        title: 'Direct Cash Buyout Offer',
        monthLabel,
        townName: town.dept,
        targetUnitId: target.id,
        targetCallsign: target.callsign,
        offerAmount,
        summary: `${town.dept} needs an immediate apparatus to bridge a factory build delay and offers 135% of municipal auction value in cash today for ${target.callsign} (${target.year} ${target.brand} ${target.model}, ${Math.round(target.condition)}% condition).`,
        options: [
          {
            id: 'sell',
            label: `Sell ${target.callsign} Immediately`,
            detail: `Removes ${target.callsign} from Northbridge fleet`,
            effectsText: `+${fmtMoney(offerAmount)} Capital (135% Auction Value)`,
            costFund: null,
            costAmount: 0
          },
          {
            id: 'decline',
            label: 'Decline & Keep in Service',
            detail: `Keep ${target.callsign} on Northbridge's roster`,
            effectsText: 'No financial or approval impact',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 3. Regional Bulk Equipment Co-Op
  if (!hasCoopActive) {
    builders.push(() => {
      const [townA, townB] = pickTwoDistinctTowns();
      return {
        id: 'bulk-equipment-coop',
        category: 'Mutual Aid & Neighboring Towns',
        title: 'Regional Bulk Equipment Co-Op',
        monthLabel,
        townName: `${townA.dept} & ${townB.dept}`,
        summary: `${townA.dept} and ${townB.dept} invite Northbridge to join a regional bulk procurement co-op for FLIR thermal imaging cameras, 5" LDH hose, and NFPA SCBA packs at deep volume discounts.`,
        options: [
          {
            id: 'join',
            label: 'Join Regional Co-Op',
            detail: 'Equips frontline companies with upgraded hose, TICs & SCBA',
            effectsText: '-$28k Operating • +2% Approval • +3 ISO Bonus (12m)',
            costFund: 'operating',
            costAmount: 28000
          },
          {
            id: 'pass',
            label: 'Pass to Preserve Cash',
            detail: 'Keep Operating Fund intact',
            effectsText: 'No financial or approval impact',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 4. Joint I-91 / Regional Training Drill
  if (activeFrontline.length >= 2) {
    builders.push(() => {
      const town = pickRandom(REGIONAL_DEPARTMENTS);
      const picked = activeFrontline.slice(0, 2);
      return {
        id: 'joint-training-drill',
        category: 'Mutual Aid & Neighboring Towns',
        title: 'Joint I-91 / Regional Training Drill',
        monthLabel,
        townName: town.dept,
        drillUnitIds: picked.map((u) => u.id),
        drillCallsigns: picked.map((u) => u.callsign),
        summary: `${town.dept} invites Northbridge to co-host a weekend multi-company I-91 extrication and water-supply drill. Town leaders love seeing regional interoperability in action.`,
        options: [
          {
            id: 'cohost',
            label: 'Co-Host Regional Drill',
            detail: `Overtime & consumables + -1% wear on ${picked.map((u) => u.callsign).join(' & ')}`,
            effectsText: '-$12k Operating • -1% Cond (2 rigs) • +3% Approval',
            costFund: 'operating',
            costAmount: 12000
          },
          {
            id: 'decline',
            label: 'Decline Politely',
            detail: 'Keep crews on standard station duties (no penalty)',
            effectsText: 'No financial or approval impact',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 5. OEM Supply Chain Crunch / Tariffs
  if (!hasSupplyEffect) {
    builders.push(() => ({
      id: 'oem-supply-crunch',
      category: 'OEM, Supply Chain & Fleet Market',
      title: 'OEM Supply Chain Crunch & Tariffs',
      monthLabel,
      summary:
        'Heavy steel tariffs and custom cab axle shortages are hitting fire apparatus factories nationwide. Manufacturers announce a 6-month +8% surcharge and +4 months added lead time on new custom builds (Used & Demo rigs unaffected).',
      options: [
        {
          id: 'retainer',
          label: 'Pay $35k Dealer Price-Lock Retainer',
          detail: 'Locks in Northbridge current OEM pricing & build times for 6 months',
          effectsText: '-$35k Capital • Protected from +8% / +4m Crunch (6m)',
          costFund: 'capital',
          costAmount: 35000
        },
        {
          id: 'ride-out',
          label: 'Ride Out the 6-Month Crunch',
          detail: 'Keep Capital cash; new custom OEM orders cost +8% and take +4m longer for 6 months',
          effectsText: 'No upfront cost • +8% Price & +4m Lead Time (6m)',
          costFund: null,
          costAmount: 0
        }
      ]
    }));
  }

  // 6. Cancelled Neighbor Order
  builders.push(() => {
    const town = pickRandom(REGIONAL_DEPARTMENTS);
    const fireModels = APPARATUS_MODELS.filter((m) => isFireApparatus(m.category));
    const model = pickRandom(fireModels);
    const demoPrice = Math.round((model.baseCost * 0.94 * 0.9) / 5000) * 5000;
    return {
      id: 'cancelled-neighbor-order',
      category: 'OEM, Supply Chain & Fleet Market',
      title: 'Cancelled Neighbor Factory Order',
      monthLabel,
      townName: town.dept,
      demoTown: town,
      demoModelId: model.id,
      demoPrice,
      summary: `${town.dept} backed out of a nearly finished ${model.brand} ${model.model} build after a town budget vote failed. The regional dealer offers to drop it into Northbridge's Used & Stock Demo Market at 10% off standard demo pricing (${fmtMoney(demoPrice)}, 2m delivery).`,
      options: [
        {
          id: 'accept',
          label: 'Accept Dealer Allocation',
          detail: `Adds discounted ${model.brand} ${model.model} (in ${town.dept} paint) to Used & Demo Market`,
          effectsText: `Free to list • ${fmtShortMoney(demoPrice)} Dealer Special (-10%)`,
          costFund: null,
          costAmount: 0
        },
        {
          id: 'pass',
          label: 'Pass on Allocation',
          detail: 'Let the dealer offer the rig to another municipality',
          effectsText: 'No financial or approval impact',
          costFund: null,
          costAmount: 0
        }
      ]
    };
  });

  // 7. OEM Safety Recall Bulletin
  if (recallEligible.length >= 1) {
    builders.push(() => {
      const target = pickRandom(recallEligible);
      return {
        id: 'oem-safety-recall',
        category: 'OEM, Supply Chain & Fleet Market',
        title: 'OEM Safety Recall Bulletin',
        monthLabel,
        targetUnitId: target.id,
        targetCallsign: target.callsign,
        summary: `${target.brand} issued a voluntary pump-shift & steering linkage safety recall affecting ${target.callsign} (${target.year} ${target.brand} ${target.model}). Factory technicians will perform the retrofit free of charge, or you can defer it.`,
        options: [
          {
            id: 'pull',
            label: `Pull ${target.callsign} for 1-Month Free Retrofit`,
            detail: `Places ${target.callsign} In Shop for 1 month at $0 cost`,
            effectsText: '$0 Cost • 1m In Shop • +1% Approval',
            costFund: null,
            costAmount: 0
          },
          {
            id: 'defer',
            label: 'Defer Recall & Keep Rig in Service',
            detail: `Keeps ${target.callsign} active now, but increases breakdown risk for 6 months`,
            effectsText: `Elevated Breakdown Risk on ${target.callsign} (6m)`,
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 8. Local Upfitter Chassis Refurb Slot
  if (refurbEligible.length >= 1) {
    builders.push(() => {
      const target = refurbEligible[0];
      const fullCost = getRefurbCost(target);
      const discountedCost = Math.round((fullCost * 0.75) / 1000) * 1000;
      const savings = fullCost - discountedCost;
      return {
        id: 'upfitter-refurb-slot',
        category: 'OEM, Supply Chain & Fleet Market',
        title: 'Local Upfitter Chassis Refurb Slot',
        monthLabel,
        targetUnitId: target.id,
        targetCallsign: target.callsign,
        discountedCost,
        summary: `A regional fire apparatus upfitter had a sudden bay cancellation and offers Northbridge 25% off an immediate full OEM Refurbishment for ${target.callsign} (${target.year} ${target.brand}, ${Math.round(target.condition)}% condition — saving ${fmtShortMoney(savings)}).`,
        options: [
          {
            id: 'refurb',
            label: `Take 25%-Off Refurb Slot (${fmtShortMoney(discountedCost)} Cap)`,
            detail: `Sends ${target.callsign} to refurb shop for 5 months (restores to 94% & +7 yrs on completion)`,
            effectsText: `-${fmtMoney(discountedCost)} Capital • 5m Refurb Shop`,
            costFund: 'capital',
            costAmount: discountedCost
          },
          {
            id: 'pass',
            label: 'Pass & Keep Rig in Service',
            detail: `Keep ${target.callsign} active and preserve Capital Fund`,
            effectsText: 'No financial or approval impact',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 9. Mid-Year Town Council Budget Squeeze
  builders.push(() => ({
    id: 'budget-squeeze',
    category: 'Town Hall & Municipal Politics',
    title: 'Mid-Year Town Council Budget Squeeze',
    monthLabel,
    summary:
      'Northbridge Town Hall is facing an unexpected municipal snow-and-utilities shortfall and asks Fire-Rescue to return $35,000 from its Operating Fund to help balance the town ledger.',
    options: [
      {
        id: 'cooperate',
        label: 'Cooperate & Return $35k Operating',
        detail: 'Earn strong goodwill with the Town Manager and Council',
        effectsText: '-$35k Operating • +4% Council Approval',
        costFund: 'operating',
        costAmount: 35000
      },
      {
        id: 'pushback',
        label: 'Push Back & Defend Fire Budget',
        detail: 'Keep every dollar for fleet maintenance, upsetting Council leadership',
        effectsText: 'Keep $35k • -5% Council Approval',
        costFund: null,
        costAmount: 0
      }
    ]
  }));

  // 10. Firefighters' Union Apparatus Grievance
  if (unionEligible.length >= 1) {
    builders.push(() => {
      const target = unionEligible[0];
      return {
        id: 'union-grievance',
        category: 'Town Hall & Municipal Politics',
        title: "Firefighters' Union Apparatus Grievance",
        monthLabel,
        targetUnitId: target.id,
        targetCallsign: target.callsign,
        summary: `IAFF Local crews file a formal ergonomics & safety grievance over worn SCBA seats, failing cab A/C, and suspension rattles on ${target.callsign} (${target.year} ${target.brand}, ${Math.round(target.condition)}% condition).`,
        options: [
          {
            id: 'fund',
            label: `Fund Cab Upgrades on ${target.callsign}`,
            detail: `Immediate cab & ergonomics upgrade (+8% condition on ${target.callsign})`,
            effectsText: `-$18k Operating • +8% Cond (${target.callsign}) • +2% Approval`,
            costFund: 'operating',
            costAmount: 18000
          },
          {
            id: 'defer',
            label: 'Hold the Line & Defer Upgrades',
            detail: 'Save Operating cash, creating friction with crews and Town Hall',
            effectsText: 'No cost • -4% Council Approval',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 11. Community Open House & Touch-a-Truck
  builders.push(() => ({
    id: 'community-open-house',
    category: 'Town Hall & Municipal Politics',
    title: 'Community Open House & Touch-a-Truck',
    monthLabel,
    summary:
      'The Town Selectboard asks Northbridge Fire-Rescue to host a weekend Fire Prevention Open House & Touch-a-Truck family safety day at Downtown HQ.',
    options: [
      {
        id: 'host',
        label: 'Host Community Open House',
        detail: 'Covers event overtime, safety handouts, and refreshments',
        effectsText: '-$8k Operating • +2% Council Approval',
        costFund: 'operating',
        costAmount: 8000
      },
      {
        id: 'decline',
        label: 'Politely Decline (Operational Tempo)',
        detail: 'Avoid event overtime, mildly disappointing the Selectboard',
        effectsText: 'No cost • -2% Council Approval',
        costFund: null,
        costAmount: 0
      }
    ]
  }));

  // 12. State Fire Marshal Surprise Audit
  builders.push(() => ({
    id: 'fire-marshal-audit',
    category: 'Town Hall & Municipal Politics',
    title: 'State Fire Marshal Surprise Audit',
    monthLabel,
    avgFrontlineCond,
    summary: `The State Fire Marshal's Office announces a surprise compliance review of Northbridge's annual NFPA 1911 pump & aerial UL testing records. Current average frontline condition is ${avgFrontlineCond}%.`,
    options: [
      {
        id: 'expedite',
        label: 'Pay $15k for Expedited Third-Party Testing',
        detail: 'Independent UL inspectors certify all frontline pumps & aerials before review',
        effectsText: '-$15k Operating • Guaranteed Clean Pass (+2% Approval)',
        costFund: 'operating',
        costAmount: 15000
      },
      {
        id: 'stand',
        label: 'Let Current Fleet Stand on Its Own',
        detail: `Passes cleanly (+3% Approval) if avg frontline condition ≥ 65%; otherwise cited (-6% Approval & -$10k Op). Current: ${avgFrontlineCond}%`,
        effectsText: avgFrontlineCond >= 65 ? 'Likely Pass: +3% Approval' : 'Citation Risk: -6% Approval & -$10k Op',
        costFund: null,
        costAmount: 0
      }
    ]
  }));

  // 13. Nor'easter / Blizzard Readiness Alert (Winter Only: Nov - Mar)
  if (isWinter && activeFrontline.length >= 1) {
    builders.push(() => ({
      id: 'noreaster-alert',
      category: 'Weather, Operations & Fleet Shop',
      title: "Nor'easter / Blizzard Readiness Alert",
      monthLabel,
      summary:
        'A major New England Nor’easter is forecast to dump 20+ inches of heavy wet snow and coastal ice across Northbridge within 24 hours. Your Fleet Captain requests emergency winterization.',
      options: [
        {
          id: 'winterize',
          label: 'Authorize Storm Winterization & Chains',
          detail: 'Shop overtime, auto-chains, anti-gel diesel & battery prep protects the fleet',
          effectsText: '-$20k Operating • Fleet Protected • +1% Approval',
          costFund: 'operating',
          costAmount: 20000
        },
        {
          id: 'gamble',
          label: 'Save Cash & Roll the Dice',
          detail: '65% chance 1–2 active frontline rigs suffer immediate storm breakdowns (1–2m in shop + repairs)',
          effectsText: 'No upfront cost • 65% Risk of 1–2 Breakdowns',
          costFund: null,
          costAmount: 0
        }
      ]
    }));
  }

  // 14. Fleet Shop Overtime Push
  if (overtimeEligible.length >= 1) {
    builders.push(() => {
      const target = overtimeEligible[0];
      return {
        id: 'shop-overtime-push',
        category: 'Weather, Operations & Fleet Shop',
        title: 'Fleet Shop Overtime Push',
        monthLabel,
        targetUnitId: target.id,
        targetCallsign: target.callsign,
        summary: `Your lead EVT mechanic offers a weekend overtime blitz to expedite parts installation on ${target.callsign}, which is currently In Shop with ${target.repairMonths} months remaining.`,
        options: [
          {
            id: 'overtime',
            label: `Authorize Weekend Overtime on ${target.callsign}`,
            detail: `Immediately shaves 1 month off ${target.callsign}'s remaining shop time`,
            effectsText: `-$10k Operating • ${target.callsign}: ${target.repairMonths}m → ${target.repairMonths - 1}m`,
            costFund: 'operating',
            costAmount: 10000
          },
          {
            id: 'standard',
            label: 'Stick to Standard Shop Hours',
            detail: 'Preserve Operating cash and keep the normal repair timeline',
            effectsText: 'No financial or approval impact',
            costFund: null,
            costAmount: 0
          }
        ]
      };
    });
  }

  // 15. Municipal Insurer Risk-Control Rebate
  builders.push(() => {
    const qualifiesFull = pmLevel === 'premium' || avgFrontlineCond >= 72;
    return {
      id: 'insurer-safety-rebate',
      category: 'Weather, Operations & Fleet Shop',
      title: 'Municipal Insurer Risk-Control Rebate',
      monthLabel,
      qualifiesFull,
      summary: `Northbridge's municipal liability insurer is offering an annual fleet risk-control rebate. Full Safety Rebate requires Premium PM or ≥ 72% avg frontline condition (Current: ${pmLevel.toUpperCase()} PM, ${avgFrontlineCond}% avg cond).`,
      options: [
        {
          id: 'full-rebate',
          label: 'Claim Full Fleet Safety Rebate',
          detail: qualifiesFull
            ? 'Northbridge meets insurer excellence benchmarks!'
            : 'Requires Premium PM or ≥ 72% avg frontline condition',
          effectsText: '+$40k Operating • +2% Approval',
          requiresFullQualification: true,
          qualified: qualifiesFull,
          costFund: null,
          costAmount: 0
        },
        {
          id: 'standard-review',
          label: 'Complete Standard Quick Safety Review',
          detail: 'Always available paperwork & driver-training audit rebate',
          effectsText: '+$12k Operating',
          costFund: null,
          costAmount: 0
        }
      ]
    };
  });

  // Build candidate pool, avoiding immediate repeat of lastDecisionId
  const constructed = builders.map((fn) => fn());
  const nonRepeat = constructed.filter((d) => d.id !== lastDecisionId);
  const pool = nonRepeat.length > 0 ? nonRepeat : constructed;
  if (pool.length === 0) return null;

  return {
    ...pickRandom(pool),
    uid: `dec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  };
}

// Pure resolver for all 15 Chief's Desk decisions (returns state deltas or an error string)
export function resolveChiefDecisionOutcome({
  decision: dec,
  optionId,
  meta = {},
  fleet,
  stations,
  capitalFund,
  operatingFund,
  councilApproval,
  avgFrontlineCond,
  currentMonthName,
  currentYear,
  monthIndex
}) {
  if (!dec) return { error: 'No active decision.' };
  const opt = dec.options.find((o) => o.id === optionId);
  if (!opt) return { error: 'Invalid option.' };

  if (opt.costFund === 'operating' && operatingFund < opt.costAmount) {
    return { error: `Insufficient Operating Fund! Need ${fmtMoney(opt.costAmount)}.` };
  }
  if (opt.costFund === 'capital' && capitalFund < opt.costAmount) {
    return { error: `Insufficient Capital Fund! Need ${fmtMoney(opt.costAmount)}.` };
  }

  let capDelta = 0;
  let opDelta = 0;
  let approvalDelta = 0;
  let nextFleet = null;
  let newRetiredRecord = null;
  let removedUnitId = null;
  let addedEffect = null;
  let addedMarketListing = null;
  let mutualAidDelta = 0;
  let outcomeSummary = 'No impact.';
  let tone = 'success';

  switch (dec.id) {
    case 'mutual-aid-loan': {
      if (optionId === 'loan') {
        const reserve =
          fleet.find((u) => u.id === meta.selectedReserveId && u.status === 'Active' && u.role === 'Reserve') ||
          fleet.find((u) => u.status === 'Active' && u.role === 'Reserve');
        if (!reserve) return { error: 'No Active Reserve unit available to loan.' };
        nextFleet = fleet.map((u) =>
          u.id === reserve.id ? { ...u, status: 'On Loan', loanMonths: 3, loanedTo: dec.townName } : u
        );
        opDelta = 45000;
        approvalDelta = 2;
        mutualAidDelta = 1;
        outcomeSummary = `Loaned ${reserve.callsign} to ${dec.townName} (3m) • +$45k Op, +2% Approval`;
      } else {
        outcomeSummary = 'Declined loan; kept reserve at home.';
      }
      break;
    }

    case 'direct-cash-buyout': {
      if (optionId === 'sell') {
        const target = fleet.find((u) => u.id === dec.targetUnitId);
        if (!target) return { error: 'Target apparatus is no longer in the fleet.' };
        nextFleet = fleet.filter((u) => u.id !== target.id);
        removedUnitId = target.id;
        newRetiredRecord = buildRetiredSnapshot(target, {
          disposition: 'Direct Buyout',
          retiredDate: `${currentMonthName} ${currentYear}`,
          retiredMonthIndex: monthIndex,
          finalMileage: target.mileage || 0,
          finalRuns: estimateUnitRunsFallback(target, currentYear),
          finalCondition: Math.round(target.condition || 0),
          proceeds: dec.offerAmount,
          buyerOrReason: dec.townName || 'Regional Department'
        });
        capDelta = dec.offerAmount;
        outcomeSummary = `Sold ${target.callsign} to ${dec.townName} for +${fmtMoney(dec.offerAmount)} Capital`;
      } else {
        outcomeSummary = `Kept ${dec.targetCallsign} in Northbridge service.`;
      }
      break;
    }

    case 'bulk-equipment-coop': {
      if (optionId === 'join') {
        opDelta = -28000;
        approvalDelta = 2;
        mutualAidDelta = 1;
        addedEffect = {
          id: `eff-coop-${Date.now()}`,
          type: 'coop-iso',
          label: 'Regional Equipment Co-Op (+3 ISO)',
          detail: `Joint hose, TIC & SCBA purchase with ${dec.townName}.`,
          monthsLeft: 12,
          isoBonus: 3
        };
        outcomeSummary = '-$28k Op • +2% Approval • +3 ISO Bonus (12m)';
      } else {
        outcomeSummary = 'Passed on regional equipment co-op.';
      }
      break;
    }

    case 'joint-training-drill': {
      if (optionId === 'cohost') {
        opDelta = -12000;
        approvalDelta = 3;
        mutualAidDelta = 1;
        const idSet = new Set(dec.drillUnitIds || []);
        nextFleet = fleet.map((u) =>
          idSet.has(u.id) ? { ...u, condition: Math.max(15, +(u.condition - 1).toFixed(1)) } : u
        );
        outcomeSummary = `-$12k Op • -1% Cond on ${(dec.drillCallsigns || []).join(' & ')} • +3% Approval`;
      } else {
        outcomeSummary = 'Declined joint training drill.';
      }
      break;
    }

    case 'oem-supply-crunch': {
      if (optionId === 'retainer') {
        capDelta = -35000;
        addedEffect = {
          id: `eff-retainer-${Date.now()}`,
          type: 'supply-retainer',
          label: 'OEM Dealer Price-Lock Retainer',
          detail: 'Locked in pre-tariff pricing & factory lead times.',
          monthsLeft: 6
        };
        outcomeSummary = '-$35k Capital • Protected from Supply Crunch (6m)';
      } else {
        addedEffect = {
          id: `eff-crunch-${Date.now()}`,
          type: 'supply-crunch',
          label: 'OEM Supply Chain Crunch (+8% Price / +4m Build)',
          detail: 'Affects new custom OEM orders only; Used/Demo market unaffected.',
          monthsLeft: 6
        };
        outcomeSummary = 'Supply Crunch active (+8% price / +4m lead time for 6m)';
        tone = 'error';
      }
      break;
    }

    case 'cancelled-neighbor-order': {
      if (optionId === 'accept') {
        const model = APPARATUS_MODELS.find((m) => m.id === dec.demoModelId) || APPARATUS_MODELS[0];
        addedMarketListing = buildCancelledDemoListing(dec.demoTown, model, currentYear);
        outcomeSummary = `Added 10%-off ${model.brand} ${model.model} (${fmtShortMoney(addedMarketListing.price)}) to Used & Demo Market`;
      } else {
        outcomeSummary = 'Passed on dealer cancelled-order allocation.';
      }
      break;
    }

    case 'oem-safety-recall': {
      if (optionId === 'pull') {
        const target = fleet.find((u) => u.id === dec.targetUnitId);
        const aerialBlocked = isUnitBlockedByAerialLift(target, stations);
        const openBay = !aerialBlocked ? getOpenYardBayIndex(fleet, stations) : null;
        const entersBayNow = Boolean(openBay);
        nextFleet = fleet.map((u) =>
          u.id === dec.targetUnitId
            ? {
                ...u,
                status: entersBayNow ? 'In Shop' : 'Pending Repair',
                shopLocation: entersBayNow ? 'yard-bay' : null,
                shopBayIndex: openBay,
                shopJobType: 'recall',
                repairMonths: 1,
                repairTotalMonths: 1,
                shopBaseCost: 0,
                shopPaid: true,
                shopCostFund: 'operating',
                donorKitApplied: false,
                breakdownTitle: 'OEM Safety Recall Retrofit'
              }
            : u
        );
        approvalDelta = 1;
        outcomeSummary = entersBayNow
          ? `${dec.targetCallsign} placed in Yard Bay ${openBay} for 1m free retrofit • +1% Approval`
          : `${dec.targetCallsign} queued in The Yard for 1m free retrofit • +1% Approval`;
      } else {
        addedEffect = {
          id: `eff-recall-${Date.now()}`,
          type: 'recall-risk',
          unitId: dec.targetUnitId,
          callsign: dec.targetCallsign,
          label: `Deferred Recall: ${dec.targetCallsign}`,
          detail: 'Elevated breakdown probability (2.3x) until retrofit expires.',
          monthsLeft: 6,
          breakMult: 2.3
        };
        outcomeSummary = `Deferred recall on ${dec.targetCallsign} — elevated breakdown risk (6m)`;
        tone = 'error';
      }
      break;
    }

    case 'upfitter-refurb-slot': {
      if (optionId === 'refurb') {
        const target = fleet.find((u) => u.id === dec.targetUnitId);
        if (!target) return { error: 'Target apparatus is no longer available.' };
        const targetYear = Math.max(target.year, Math.min(currentYear - 1, target.year + 7));
        capDelta = -dec.discountedCost;
        nextFleet = fleet.map((u) =>
          u.id === target.id
            ? {
                ...u,
                status: 'In Shop',
                shopLocation: 'offsite-upfitter',
                shopBayIndex: null,
                shopJobType: 'refurb',
                repairMonths: 5,
                repairTotalMonths: 5,
                shopBaseCost: dec.discountedCost,
                shopPaid: true,
                shopCostFund: 'capital',
                donorKitApplied: false,
                breakdownTitle: 'Discounted OEM Refurbishment (Regional Body Shop, 25% Off)',
                pendingShopOutcome: { type: 'refurb', targetCond: 94, targetYear }
              }
            : u
        );
        outcomeSummary = `${target.callsign} sent for 25%-off Refurb (-${fmtMoney(dec.discountedCost)} Cap, 5m)`;
      } else {
        outcomeSummary = `Passed on discounted refurb slot for ${dec.targetCallsign}.`;
      }
      break;
    }

    case 'budget-squeeze': {
      if (optionId === 'cooperate') {
        opDelta = -35000;
        approvalDelta = 4;
        outcomeSummary = '-$35k Operating • +4% Council Approval';
      } else {
        approvalDelta = -5;
        outcomeSummary = 'Kept $35k Operating • -5% Council Approval';
        tone = 'error';
      }
      break;
    }

    case 'union-grievance': {
      if (optionId === 'fund') {
        opDelta = -18000;
        approvalDelta = 2;
        nextFleet = fleet.map((u) =>
          u.id === dec.targetUnitId ? { ...u, condition: Math.min(100, Math.round(u.condition + 8)) } : u
        );
        outcomeSummary = `-$18k Op • +8% Cond on ${dec.targetCallsign} • +2% Approval`;
      } else {
        approvalDelta = -4;
        outcomeSummary = `Deferred ${dec.targetCallsign} cab upgrades • -4% Approval`;
        tone = 'error';
      }
      break;
    }

    case 'community-open-house': {
      if (optionId === 'host') {
        opDelta = -8000;
        approvalDelta = 2;
        outcomeSummary = '-$8k Operating • +2% Council Approval';
      } else {
        approvalDelta = -2;
        outcomeSummary = 'Declined Open House • -2% Council Approval';
        tone = 'error';
      }
      break;
    }

    case 'fire-marshal-audit': {
      if (optionId === 'expedite') {
        opDelta = -15000;
        approvalDelta = 2;
        outcomeSummary = '-$15k Operating • Clean Audit Pass (+2% Approval)';
      } else if (avgFrontlineCond >= 65) {
        approvalDelta = 3;
        outcomeSummary = `Passed Audit on Fleet Merit (${avgFrontlineCond}% avg) • +3% Approval`;
      } else {
        opDelta = -10000;
        approvalDelta = -6;
        outcomeSummary = `Audit Citation (${avgFrontlineCond}% avg < 65%) • -6% Approval, -$10k Op`;
        tone = 'error';
      }
      break;
    }

    case 'noreaster-alert': {
      if (optionId === 'winterize') {
        opDelta = -20000;
        approvalDelta = 1;
        outcomeSummary = '-$20k Operating • Fleet Protected • +1% Approval';
      } else {
        const frontlineActive = fleet.filter((u) => u.status === 'Active' && u.role === 'Frontline');
        if (Math.random() < 0.65 && frontlineActive.length > 0) {
          const hitCount = Math.min(frontlineActive.length, Math.random() < 0.5 ? 1 : 2);
          const victims = [...frontlineActive].sort(() => Math.random() - 0.5).slice(0, hitCount);
          const victimMap = {};
          victims.forEach((v) => {
            victimMap[v.id] = {
              months: Math.random() < 0.55 ? 1 : 2,
              cost: (6 + Math.floor(Math.random() * 7)) * 1000
            };
          });
          nextFleet = fleet.map((u) =>
            victimMap[u.id]
              ? {
                  ...u,
                  status: 'Pending Repair',
                  shopLocation: null,
                  shopBayIndex: null,
                  shopJobType: 'breakdown',
                  repairMonths: victimMap[u.id].months,
                  repairTotalMonths: victimMap[u.id].months,
                  shopBaseCost: victimMap[u.id].cost,
                  shopPaid: false,
                  shopCostFund: 'operating',
                  donorKitApplied: false,
                  breakdownTitle: "Nor'easter Storm Damage & Freeze Failure",
                  pendingShopOutcome: null,
                  condition: Math.max(15, Math.round(u.condition - 4))
                }
              : u
          );
          outcomeSummary = `Storm Breakdown! ${victims.map((v) => v.callsign).join(' & ')} sent to The Yard Pending Repair Queue`;
          tone = 'error';
        } else {
          outcomeSummary = 'Northbridge weathered the Nor’easter cleanly with zero breakdowns!';
        }
      }
      break;
    }

    case 'shop-overtime-push': {
      if (optionId === 'overtime') {
        opDelta = -10000;
        nextFleet = fleet.map((u) =>
          u.id === dec.targetUnitId && u.status === 'In Shop'
            ? { ...u, repairMonths: Math.max(1, (u.repairMonths || 2) - 1) }
            : u
        );
        outcomeSummary = `-$10k Op • Shaved 1m off ${dec.targetCallsign}'s shop repair`;
      } else {
        outcomeSummary = 'Kept standard shop schedule.';
      }
      break;
    }

    case 'insurer-safety-rebate': {
      if (optionId === 'full-rebate') {
        if (!dec.qualifiesFull) {
          return { error: 'Requires Premium PM or ≥ 72% average frontline condition.' };
        }
        opDelta = 40000;
        approvalDelta = 2;
        outcomeSummary = '+$40k Operating Rebate • +2% Council Approval';
      } else {
        opDelta = 12000;
        outcomeSummary = '+$12k Operating (Standard Safety Review Rebate)';
      }
      break;
    }

    default:
      break;
  }

  return {
    error: null,
    choiceLabel: opt.label,
    capDelta,
    opDelta,
    nextApproval: Math.max(15, Math.min(100, councilApproval + approvalDelta)),
    nextFleet,
    newRetiredRecord,
    removedUnitId,
    addedEffect,
    addedMarketListing,
    mutualAidDelta,
    outcomeSummary,
    tone
  };
}

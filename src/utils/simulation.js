import { BREAKDOWN_CATALOG } from '../data/apparatus.js';
import { MONTHS } from '../data/constants.js';
import { TOWN_APPARATUS_MANDATES } from '../data/stations.js';
import {
  fmtMoney,
  fmtShortMoney,
  getNfpaLimits,
  isAerial,
  isBrush,
  isCommandSuv,
  isHazMat,
  isHeavyRescue,
  isTanker
} from './format.js';
import {
  checkStationCapacity,
  getNextAvailableCallsign,
  getSalvageValue,
  getUsableBays,
  isDirectiveUnlocked
} from './fleet.js';
import { getPartsDonorScrapValue } from './yard.js';
import { generateMarketListings } from './market.js';
import { computeOemStandardization, isOemStandardizable } from './standardization.js';
import {
  computeUnitMonthlyRuns,
  estimateUnitRunsFallback,
  generateMonthlyStationCalls,
  getStationWearFactor,
  resolveMajorIncident,
  rollNextIncidentCooldown
} from './incidents.js';
import { rollChiefDecision, rollNextDecisionCooldown } from './decisions.js';
import { INITIAL_YEARLY_METRICS } from './budgetHearing.js';
import { INITIAL_CAREER_STATS, buildRetiredSnapshot } from './career.js';

export function advanceMonthSimulation({
  monthIndex,
  capitalFund,
  operatingFund,
  annualCapitalBudget,
  annualOperatingBudget,
  pmLevel,
  councilApproval,
  stations,
  directives,
  fleet,
  buildQueue,
  leases,
  grants,
  coverageGapsCount,
  isoClass = 5,
  nextIncidentCooldown = 2,
  activeEffects = [],
  nextDecisionCooldown = 2,
  lastDecisionId = null,
  yearlyMetrics = INITIAL_YEARLY_METRICS,
  donorPartsKits = {},
  careerStats = INITIAL_CAREER_STATS
}) {
  const nextMonthIdx = monthIndex + 1;
  const nextYear = 2026 + Math.floor(nextMonthIdx / 12);
  const nextMonthOfYear = nextMonthIdx % 12;
  const nextMonthLabel = `${MONTHS[nextMonthOfYear]} ${nextYear}`;
  const isJanuary = nextMonthOfYear === 0;
  const newEvents = [];
  const stopReasons = [];
  const updatedDonorPartsKits = { ...(donorPartsKits || {}) };

  const previouslyUnlockedDirectives = new Set(
    directives
      .filter((d) => isDirectiveUnlocked({ directive: d, monthIndex, fleet, stations }))
      .map((d) => d.id)
  );

  const nextYearlyMetrics = {
    ...INITIAL_YEARLY_METRICS,
    ...(yearlyMetrics || {})
  };
  const nextCareerStats = {
    ...INITIAL_CAREER_STATS,
    ...(careerStats || {})
  };

  let nextCap = capitalFund;
  let nextOp = operatingFund;
  let nextApproval = councilApproval;

  // 0. Generate Monthly District Call Volumes (Seasonal + Fluctuation)
  const nextStationCallStats = generateMonthlyStationCalls(stations, nextMonthOfYear);
  const monthFireCalls = Object.values(nextStationCallStats).reduce(
    (sum, stStat) => sum + (stStat?.fire || 0),
    0
  );
  const monthEmsCalls = Object.values(nextStationCallStats).reduce(
    (sum, stStat) => sum + (stStat?.ems || 0),
    0
  );
  const monthTotalCalls = monthFireCalls + monthEmsCalls;
  nextYearlyMetrics.totalCalls = (nextYearlyMetrics.totalCalls || 0) + monthTotalCalls;
  nextCareerStats.totalCalls = (nextCareerStats.totalCalls || 0) + monthTotalCalls;
  nextCareerStats.totalFireCalls = (nextCareerStats.totalFireCalls || 0) + monthFireCalls;
  nextCareerStats.totalEmsCalls = (nextCareerStats.totalEmsCalls || 0) + monthEmsCalls;

  // 1. Monthly Preventive Maintenance Cost (with OEM Standardization PM Discounts)
  const standardization = computeOemStandardization(fleet);
  const pmCostPerUnit = pmLevel === 'premium' ? 1900 : pmLevel === 'standard' ? 1200 : 650;
  const pmWearMod = pmLevel === 'premium' ? 0.68 : pmLevel === 'standard' ? 1.0 : 1.45;
  const pmBreakMod = pmLevel === 'premium' ? 0.62 : pmLevel === 'standard' ? 1.0 : 1.55;

  const monthlyPm = fleet.reduce((sum, u) => {
    if (
      u.status === 'On Loan' ||
      u.status === 'Cold Storage' ||
      u.status === 'Parts Donor'
    ) {
      return sum;
    }
    const catMult = isAerial(u.category)
      ? 1.6
      : isHazMat(u.category)
      ? 1.35
      : isHeavyRescue(u.category)
      ? 1.25
      : isTanker(u.category)
      ? 1.15
      : u.category === 'ambulance'
      ? 1.2
      : isBrush(u.category)
      ? 0.82
      : isCommandSuv(u.category)
      ? 0.58
      : 1.0;
    const roleMult = u.role === 'Reserve' ? 0.5 : 1.0;
    const brandInfo = isOemStandardizable(u.category) ? standardization.getBrandInfo(u.brand) : null;
    const oemPmMult = brandInfo && brandInfo.pmReductionPct > 0 ? 1 - brandInfo.pmReductionPct / 100 : 1.0;
    return sum + Math.round(pmCostPerUnit * catMult * roleMult * (u.maintFactor || 1) * oemPmMult);
  }, 0);
  nextOp -= monthlyPm;

  // 2. Annual January Town Council Budget Hearing Trigger
  // (Budget appropriation & annual lease payments apply when the Council Hearing vote concludes)
  let updatedLeases = leases;
  let resetAnnualFlags = false;
  let triggerBudgetHearing = false;
  if (isJanuary) {
    resetAnnualFlags = true;
    triggerBudgetHearing = true;
    stopReasons.push(`FY ${nextYear} Budget Hearing`);
    newEvents.push(`TOWN HALL: Annual FY ${nextYear} Town Council Budget Hearing is now in session!`);
  }

  // 3. Process Fleet Wear, Runs, Loans, Yard Modes, Repairs & Breakdowns
  const condemnedIds = new Set();
  const donorCompletedIds = new Set();
  let breakdownsThisMonth = 0;
  const newlyRetired = [];
  const recallEffectByUnit = {};
  activeEffects.forEach((e) => {
    if (e.type === 'recall-risk' && e.unitId) {
      recallEffectByUnit[e.unitId] = e;
    }
  });

  const updatedFleet = fleet.map((u) => {
    const baseLifetimeRuns = estimateUnitRunsFallback(u, nextYear);

    if (u.status === 'Cold Storage') {
      return {
        ...u,
        runs: baseLifetimeRuns,
        lastMonthRuns: 0
      };
    }

    if (u.status === 'Recommissioning') {
      const rem = (u.recommissionMonths || 1) - 1;
      if (rem <= 0) {
        newEvents.push(
          `THE YARD: ${u.callsign} completed Cold Storage recommissioning and returned to Ready-Line reserve status.`
        );
        return {
          ...u,
          runs: baseLifetimeRuns,
          lastMonthRuns: 0,
          status: 'Active',
          recommissionMonths: 0
        };
      }
      return {
        ...u,
        runs: baseLifetimeRuns,
        lastMonthRuns: 0,
        recommissionMonths: rem
      };
    }

    if (u.status === 'Parts Donor') {
      const rem = (u.donorMonths || 1) - 1;
      if (rem <= 0) {
        const scrap = getPartsDonorScrapValue(u, nextYear);
        nextCap += scrap;
        donorCompletedIds.add(u.id);
        updatedDonorPartsKits[u.brand] = (updatedDonorPartsKits[u.brand] || 0) + 1;
        nextCareerStats.donorKitsHarvested = (nextCareerStats.donorKitsHarvested || 0) + 1;
        stopReasons.push(`Parts Donor Complete (${u.callsign})`);
        newlyRetired.push(
          buildRetiredSnapshot(u, {
            disposition: 'Parts Donor',
            retiredDate: nextMonthLabel,
            retiredMonthIndex: nextMonthIdx,
            finalMileage: u.mileage || 0,
            finalRuns: baseLifetimeRuns,
            finalCondition: Math.round(u.condition || 0),
            proceeds: scrap,
            buyerOrReason: `Stripped at The Yard (+1 ${u.brand} Donor Parts Kit)`
          })
        );
        newEvents.push(
          `PARTS DONOR COMPLETE: ${u.callsign} stripped at The Yard — hull scrapped for +${fmtMoney(scrap)} Capital & +1 ${u.brand} Donor Parts Kit stocked!`
        );
        return u;
      }
      return {
        ...u,
        runs: baseLifetimeRuns,
        lastMonthRuns: 0,
        donorMonths: rem
      };
    }

    if (u.status === 'Pending Repair') {
      return {
        ...u,
        runs: baseLifetimeRuns,
        lastMonthRuns: 0
      };
    }

    if (u.status === 'On Loan') {
      const rem = (u.loanMonths || 1) - 1;
      if (rem <= 0) {
        newEvents.push(`${u.callsign} returned from mutual aid loan to ${u.loanedTo || 'neighboring town'} and is back on Reserve.`);
        return {
          ...u,
          runs: baseLifetimeRuns,
          lastMonthRuns: 0,
          status: 'Active',
          loanMonths: 0,
          loanedTo: null
        };
      }
      return {
        ...u,
        runs: baseLifetimeRuns,
        lastMonthRuns: 0,
        loanMonths: rem
      };
    }

    if (u.status === 'In Shop') {
      const rem = (u.repairMonths || 1) - 1;
      if (rem <= 0) {
        if (u.shopLocation === 'yard-bay') {
          nextCareerStats.inHouseRepairsCompleted = (nextCareerStats.inHouseRepairsCompleted || 0) + 1;
        } else {
          nextCareerStats.dealerRepairsCompleted = (nextCareerStats.dealerRepairsCompleted || 0) + 1;
        }
        if (u.pendingShopOutcome?.type === 'refurb') {
          nextCareerStats.totalRefurbsCompleted = (nextCareerStats.totalRefurbsCompleted || 0) + 1;
        }
        const shopSourceLabel =
          u.shopLocation === 'dealer'
            ? 'OEM Dealer'
            : u.shopLocation === 'offsite-upfitter'
            ? 'Regional Body Shop'
            : `The Yard Bay ${u.shopBayIndex || 1}`;
        const clearShopFields = {
          runs: baseLifetimeRuns,
          lastMonthRuns: 0,
          status: 'Active',
          repairMonths: 0,
          repairTotalMonths: 0,
          breakdownTitle: null,
          pendingShopOutcome: null,
          shopLocation: null,
          shopBayIndex: null,
          shopJobType: null,
          shopBaseCost: 0,
          shopPaid: false,
          shopCostFund: null,
          donorKitApplied: false
        };
        if (u.pendingShopOutcome?.type === 'overhaul') {
          const nextCond = Math.min(
            u.pendingShopOutcome.maxCond || 92,
            Math.round((u.condition || 0) + (u.pendingShopOutcome.condDelta || 16))
          );
          newEvents.push(`${u.callsign} completed Shop Overhaul at ${shopSourceLabel} and returned to active duty (${nextCond}% condition).`);
          return {
            ...u,
            ...clearShopFields,
            condition: nextCond
          };
        }
        if (u.pendingShopOutcome?.type === 'refurb') {
          const nextCond = Math.max(u.condition || 0, u.pendingShopOutcome.targetCond || 94);
          const nextYr = Math.max(u.year, u.pendingShopOutcome.targetYear || u.year);
          newEvents.push(`${u.callsign} completed OEM Full Refurbishment at ${shopSourceLabel} (${nextCond}% condition) and returned to active duty!`);
          return {
            ...u,
            ...clearShopFields,
            condition: nextCond,
            year: nextYr,
            refurbished: true,
            customLivery: null,
            isUsedPaint: false
          };
        }
        newEvents.push(`${u.callsign} returned to active duty from ${shopSourceLabel}.`);
        return {
          ...u,
          ...clearShopFields
        };
      }
      return { ...u, runs: baseLifetimeRuns, lastMonthRuns: 0, repairMonths: rem };
    }

    const isFront = u.role === 'Frontline';
    const age = Math.max(0, nextYear - u.year);
    const assignedStation = stations.find((s) => s.id === u.stationId);
    const stationWearFactor = isFront ? getStationWearFactor(assignedStation) : 1.0;

    const baseMiles = isFront
      ? u.category === 'ambulance'
        ? 1450
        : isCommandSuv(u.category)
        ? 1150
        : isBrush(u.category)
        ? 340
        : isAerial(u.category) || isHazMat(u.category) || isTanker(u.category)
        ? 380
        : 540
      : 120;
    const addedMiles = Math.round(baseMiles * stationWearFactor);

    const baseWear =
      u.category === 'ambulance'
        ? 0.65
        : isCommandSuv(u.category)
        ? 0.58
        : isBrush(u.category)
        ? 0.45
        : isAerial(u.category)
        ? 0.44
        : isHeavyRescue(u.category) || isHazMat(u.category)
        ? 0.38
        : 0.36;
    const ageWear = age > 12 ? (age - 12) * 0.05 : 0;
    const wear =
      ((baseWear + ageWear) * (isFront ? stationWearFactor : 0.35) * pmWearMod) / (u.durability || 1);
    const nextCond = Math.max(15, +(u.condition - wear).toFixed(1));

    const monthRuns = computeUnitMonthlyRuns({
      unit: u,
      stationCallStats: nextStationCallStats,
      fleet
    });
    const nextRuns = baseLifetimeRuns + monthRuns;

    // Breakdown Roll (with Deferred Recall risk multiplier if present)
    const recallEffect = recallEffectByUnit[u.id];
    const recallMult = recallEffect ? recallEffect.breakMult || 2.3 : 1.0;
    const breakChance =
      (isFront ? 0.015 : 0.006) *
      pmBreakMod *
      recallMult *
      (1 + Math.max(0, age - 8) * 0.14) *
      (nextCond < 55 ? 1.8 : 1.0);

    if (Math.random() < breakChance) {
      const poolKey =
        u.category === 'ambulance'
          ? 'ambulance'
          : isAerial(u.category)
          ? 'aerial'
          : isHeavyRescue(u.category)
          ? 'heavy-rescue'
          : isBrush(u.category)
          ? 'brush'
          : isTanker(u.category)
          ? 'tanker'
          : isHazMat(u.category)
          ? 'hazmat'
          : isCommandSuv(u.category)
          ? 'command-suv'
          : 'pumper';
      const pool = BREAKDOWN_CATALOG[poolKey];
      const roll = Math.random();
      let sev = 'Minor';
      if ((age >= 15 || nextCond <= 42) && roll < 0.04) sev = 'Catastrophic';
      else if (roll < 0.18) sev = 'Major';
      else if (roll < 0.48) sev = 'Moderate';

      const pick = pool[sev][Math.floor(Math.random() * pool[sev].length)];
      if (sev === 'Catastrophic') {
        const scrap =
          u.category === 'ambulance'
            ? 8500
            : isCommandSuv(u.category)
            ? 5500
            : isBrush(u.category)
            ? 10000
            : isAerial(u.category)
            ? 22000
            : isHeavyRescue(u.category) || isHazMat(u.category)
            ? 18000
            : 15000;
        nextCap += scrap;
        nextApproval = Math.max(15, nextApproval - 3);
        condemnedIds.add(u.id);
        breakdownsThisMonth += 1;
        nextCareerStats.totalBreakdowns = (nextCareerStats.totalBreakdowns || 0) + 1;
        nextYearlyMetrics.breakdownsCount = (nextYearlyMetrics.breakdownsCount || 0) + 1;
        stopReasons.push(`Catastrophic Failure (${u.callsign})`);
        newlyRetired.push(
          buildRetiredSnapshot(u, {
            disposition: 'Condemned',
            retiredDate: nextMonthLabel,
            retiredMonthIndex: nextMonthIdx,
            finalMileage: u.mileage + addedMiles,
            finalRuns: nextRuns,
            finalCondition: Math.round(nextCond),
            proceeds: scrap,
            buyerOrReason: pick.title
          })
        );
        newEvents.push(`CRITICAL: ${u.callsign} suffered ${pick.title}. Salvaged for ${fmtMoney(scrap)}.`);
        return u;
      }
      if (sev === 'Moderate' || sev === 'Major') {
        nextApproval = Math.max(15, nextApproval - 1);
      }
      breakdownsThisMonth += 1;
      nextCareerStats.totalBreakdowns = (nextCareerStats.totalBreakdowns || 0) + 1;
      nextYearlyMetrics.breakdownsCount = (nextYearlyMetrics.breakdownsCount || 0) + 1;
      stopReasons.push(`Breakdown (${u.callsign})`);
      newEvents.push(
        `BREAKDOWN (${sev}): ${u.callsign} — ${pick.title} (Est. ${fmtMoney(pick.cost)} / ${pick.months}m). Awaiting triage in The Yard's Pending Repair Queue.`
      );
      return {
        ...u,
        mileage: u.mileage + addedMiles,
        runs: nextRuns,
        lastMonthRuns: monthRuns,
        condition: Math.max(15, Math.round(nextCond - 4)),
        status: 'Pending Repair',
        repairMonths: pick.months,
        repairTotalMonths: pick.months,
        breakdownTitle: pick.title,
        shopJobType: 'breakdown',
        shopBaseCost: pick.cost,
        shopPaid: false,
        shopCostFund: 'operating',
        shopLocation: null,
        shopBayIndex: null,
        donorKitApplied: false,
        pendingShopOutcome: null
      };
    }

    return {
      ...u,
      mileage: u.mileage + addedMiles,
      runs: nextRuns,
      lastMonthRuns: monthRuns,
      condition: Math.round(nextCond * 10) / 10
    };
  });

  let finalFleet = updatedFleet.filter((u) => !condemnedIds.has(u.id) && !donorCompletedIds.has(u.id));
  if (breakdownsThisMonth === 0) {
    nextCareerStats.zeroBreakdownStreak = (nextCareerStats.zeroBreakdownStreak || 0) + 1;
    nextCareerStats.bestZeroBreakdownStreak = Math.max(
      nextCareerStats.bestZeroBreakdownStreak || 0,
      nextCareerStats.zeroBreakdownStreak
    );
  } else {
    nextCareerStats.zeroBreakdownStreak = 0;
  }

  // 4. Advance Factory Build Queue & Deliver Finished Rigs (Including Scheduled Replacements)
  const remainingQueue = [];
  const deliveredRemovedIds = new Set();
  buildQueue.forEach((order) => {
    const rem = order.monthsRemaining - 1;
    if (rem <= 0) {
      nextYearlyMetrics.deliveriesCount = (nextYearlyMetrics.deliveriesCount || 0) + 1;
      if (order.paymentType !== 'Stock Demo Cash') {
        nextCareerStats.unitsPurchasedCustom = (nextCareerStats.unitsPurchasedCustom || 0) + 1;
      }
      stopReasons.push(`Delivery (${order.callsign})`);
      const reserveLot = stations.find((s) => s.isReserveLot) || null;
      const oldUnit = order.replacesUnitId
        ? finalFleet.find((u) => u.id === order.replacesUnitId) || null
        : null;

      let destStationId = oldUnit ? oldUnit.stationId : order.stationId;
      let destStation = stations.find((s) => s.id === destStationId) || null;

      const needsUpgradeCapCheck =
        oldUnit &&
        destStation &&
        !destStation.isReserveLot &&
        ((isAerial(order.category) && !isAerial(oldUnit.category)) ||
          (!isCommandSuv(order.category) && isCommandSuv(oldUnit.category)));

      if (needsUpgradeCapCheck) {
        const cap = checkStationCapacity({
          st: destStation,
          category: order.category,
          fleet: finalFleet,
          buildQueue: [],
          excludeUnitId: oldUnit.id,
          includeQueue: false
        });
        if (!cap.ok && reserveLot) {
          destStationId = reserveLot.id;
          destStation = reserveLot;
        }
      } else if (!oldUnit && destStation) {
        const cap = checkStationCapacity({
          st: destStation,
          category: order.category,
          fleet: finalFleet,
          buildQueue: [],
          includeQueue: false
        });
        if (!cap.ok && reserveLot) {
          destStationId = reserveLot.id;
          destStation = reserveLot;
        }
      }

      const assignedRole =
        destStation?.isReserveLot
          ? 'Reserve'
          : oldUnit && destStationId === oldUnit.stationId
          ? oldUnit.role
          : 'Frontline';

      const newUnit = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        callsign: order.callsign,
        stationId: destStationId,
        role: assignedRole,
        status: 'Active',
        repairMonths: 0,
        breakdownTitle: null,
        modelId: order.modelId,
        brand: order.brand,
        model: order.model,
        category: order.category,
        year: nextYear,
        condition: 100,
        mileage: 150,
        runs: 0,
        lastMonthRuns: 0,
        pumpGpm: order.pumpGpm,
        tankGal: order.tankGal,
        aerialHeight: order.aerialHeight,
        upfitOption: order.upfitOption || 'standard',
        cabStyle: order.cabStyle,
        bodyMaterial: order.bodyMaterial,
        durability: order.durability,
        maintFactor: order.maintFactor,
        refurbished: false
      };

      if (oldUnit) {
        const sameCs =
          String(newUnit.callsign || '').trim().toLowerCase() ===
          String(oldUnit.callsign || '').trim().toLowerCase();

        if (oldUnit.status === 'On Loan') {
          const renamed = sameCs
            ? getNextAvailableCallsign(oldUnit.category, [...finalFleet, newUnit], remainingQueue)
            : oldUnit.callsign;
          finalFleet = finalFleet.map((u) =>
            u.id === oldUnit.id
              ? {
                  ...u,
                  stationId: reserveLot ? reserveLot.id : u.stationId,
                  role: 'Reserve',
                  callsign: renamed
                }
              : u
          );
          finalFleet.push(newUnit);
          newEvents.push(
            `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; loaned rig reassigned to The Yard${renamed !== oldUnit.callsign ? ` as ${renamed}` : ''}.`
          );
        } else if (order.replaceDisposition === 'auction') {
          const salvage = getSalvageValue(oldUnit, nextYear);
          nextCap += salvage;
          deliveredRemovedIds.add(oldUnit.id);
          finalFleet = finalFleet.filter((u) => u.id !== oldUnit.id);
          newlyRetired.push(
            buildRetiredSnapshot(oldUnit, {
              disposition: 'Auctioned',
              retiredDate: nextMonthLabel,
              retiredMonthIndex: nextMonthIdx,
              finalMileage: oldUnit.mileage || 0,
              finalRuns: estimateUnitRunsFallback(oldUnit, nextYear),
              finalCondition: Math.round(oldUnit.condition || 0),
              proceeds: salvage,
              buyerOrReason: `Replaced by ${newUnit.callsign} (Surplus Auction)`
            })
          );
          finalFleet.push(newUnit);
          newEvents.push(
            `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; old rig auto-auctioned for +${fmtMoney(salvage)}!`
          );
        } else {
          // Move old rig to The Yard (fallback to auto-auction if The Yard's 6 Reserve Stalls are full)
          const reserveUsed = reserveLot
            ? finalFleet.filter((u) => u.stationId === reserveLot.id && u.id !== oldUnit.id).length
            : 999;
          const reserveHasSpace = reserveLot && reserveUsed < getUsableBays(reserveLot);

          if (reserveHasSpace) {
            const renamed = sameCs
              ? getNextAvailableCallsign(oldUnit.category, [...finalFleet, newUnit], remainingQueue)
              : oldUnit.callsign;
            finalFleet = finalFleet.map((u) =>
              u.id === oldUnit.id
                ? { ...u, stationId: reserveLot.id, role: 'Reserve', callsign: renamed }
                : u
            );
            finalFleet.push(newUnit);
            newEvents.push(
              `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; old rig moved to The Yard (Ready-Line)${renamed !== oldUnit.callsign ? ` as ${renamed}` : ''}!`
            );
          } else {
            const salvage = getSalvageValue(oldUnit, nextYear);
            nextCap += salvage;
            deliveredRemovedIds.add(oldUnit.id);
            finalFleet = finalFleet.filter((u) => u.id !== oldUnit.id);
            newlyRetired.push(
              buildRetiredSnapshot(oldUnit, {
                disposition: 'Auctioned',
                retiredDate: nextMonthLabel,
                retiredMonthIndex: nextMonthIdx,
                finalMileage: oldUnit.mileage || 0,
                finalRuns: estimateUnitRunsFallback(oldUnit, nextYear),
                finalCondition: Math.round(oldUnit.condition || 0),
                proceeds: salvage,
                buyerOrReason: `Replaced by ${newUnit.callsign} (The Yard Full — Auto-Auctioned)`
              })
            );
            finalFleet.push(newUnit);
            newEvents.push(
              `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; The Yard stalls full (6/6) so old rig auto-auctioned for +${fmtMoney(salvage)}!`
            );
          }
        }
      } else {
        finalFleet.push(newUnit);
        newEvents.push(
          `DELIVERY: Brand-new ${order.brand} ${order.model} (${order.callsign}) delivered to ${destStation?.name || 'station'}!`
        );
      }

      // Link delivered unit ID onto any matching active lease
      updatedLeases = updatedLeases.map((l) => {
        if (Array.isArray(l.orderIds) && l.orderIds.includes(order.id)) {
          const existingUnitIds = Array.isArray(l.unitIds) ? l.unitIds : [];
          return {
            ...l,
            unitIds: existingUnitIds.includes(newUnit.id) ? existingUnitIds : [...existingUnitIds, newUnit.id]
          };
        }
        return l;
      });
    } else {
      remainingQueue.push({ ...order, monthsRemaining: rem });
    }
  });

  // 5. Advance Station Construction Projects & Unlock New Town Directives
  const updatedStations = stations.map((st) => {
    if (!st.construction) return st;
    const rem = st.construction.monthsRemaining - 1;
    if (rem <= 0) {
      const proj = st.construction;
      let nextBays = st.bays;
      let nextAerial = st.aerialBays;
      let nextMaintBays = typeof st.maintenanceBays === 'number' ? st.maintenanceBays : undefined;
      let nextHasAerialLift = st.hasAerialLift;
      if (proj.projectType === 'upgrade-aerial') {
        nextAerial += 1;
      } else if (proj.projectType === 'add-standard') {
        nextBays += 1;
      } else if (proj.projectType === 'add-aerial') {
        nextBays += 1;
        nextAerial += 1;
      } else if (proj.projectType === 'yard-aerial-lift') {
        nextHasAerialLift = true;
      } else if (proj.projectType === 'yard-bay3') {
        nextMaintBays = Math.min(3, (st.maintenanceBays || 2) + 1);
      }
      stopReasons.push(`Construction Complete (${st.name.split('—')[0].trim()})`);
      newEvents.push(`CONSTRUCTION COMPLETE: ${st.name} finished ${proj.label}!`);
      return {
        ...st,
        bays: nextBays,
        aerialBays: nextAerial,
        ...(nextMaintBays !== undefined ? { maintenanceBays: nextMaintBays } : {}),
        ...(nextHasAerialLift !== undefined ? { hasAerialLift: nextHasAerialLift } : {}),
        construction: null
      };
    }
    return { ...st, construction: { ...st.construction, monthsRemaining: rem } };
  });

  directives.forEach((d) => {
    if (d.claimed) return;
    const nowUnlocked = isDirectiveUnlocked({
      directive: d,
      monthIndex: nextMonthIdx,
      fleet: finalFleet,
      stations: updatedStations
    });
    if (nowUnlocked && !previouslyUnlockedDirectives.has(d.id)) {
      stopReasons.push(`New Directive (${d.title})`);
      newEvents.push(`NEW TOWN DIRECTIVE: ${d.title} — Review in Town Hall & Budget!`);
    }
  });

  // 5b. Town Apparatus Mandate Notices & Activations
  TOWN_APPARATUS_MANDATES.forEach((m) => {
    if (m.noticeMonth === nextMonthIdx) {
      const st = stations.find((s) => s.id === m.stationId);
      const stShort = st ? st.name.split('—')[0].trim() : 'Station';
      newEvents.push(
        `TOWN MANDATE NOTICE (12m Warning): ${stShort} will require a Frontline ${m.label} starting Jan ${2026 + Math.floor(m.effectiveMonth / 12)}!`
      );
    } else if (m.effectiveMonth === nextMonthIdx) {
      const st = stations.find((s) => s.id === m.stationId);
      const stShort = st ? st.name.split('—')[0].trim() : 'Station';
      stopReasons.push(`Town Mandate Active (${m.label})`);
      newEvents.push(
        `TOWN MANDATE EFFECTIVE: ${stShort} now requires a Frontline ${m.label} to maintain full district coverage!`
      );
    }
  });

  // 6. Process Pending FEMA AFG Grants
  const updatedGrants = grants.map((g) => {
    if (g.status !== 'Pending') return g;
    const rem = g.monthsLeft - 1;
    if (rem <= 0) {
      const won = Math.random() * 100 < g.chance;
      stopReasons.push(won ? 'FEMA Grant Awarded' : 'FEMA Grant Decision');
      if (won) {
        nextCap += g.federalShare;
        nextApproval = Math.min(100, nextApproval + 3);
        nextCareerStats.totalGrantsWon = (nextCareerStats.totalGrantsWon || 0) + 1;
        nextCareerStats.totalGrantDollars = (nextCareerStats.totalGrantDollars || 0) + (g.federalShare || 0);
        newEvents.push(
          `FEMA AFG GRANT AWARDED: +${fmtMoney(g.federalShare)} deposited to Capital Fund for replacing ${g.targetCallsign}!`
        );
        return { ...g, monthsLeft: 0, status: 'Awarded' };
      }
      newEvents.push(`FEMA AFG Grant application for ${g.targetCallsign} was not selected this cycle.`);
      return { ...g, monthsLeft: 0, status: 'Denied' };
    }
    return { ...g, monthsLeft: rem };
  });

  // 7. 5-Truck Major Incident Cooldown & Resolution
  let updatedIncidentCooldown = (typeof nextIncidentCooldown === 'number' ? nextIncidentCooldown : 2) - 1;
  let majorIncidentReport = null;

  if (updatedIncidentCooldown <= 0) {
    const { report, respondingUnitIds } = resolveMajorIncident({
      fleet: finalFleet,
      monthOfYear: nextMonthOfYear,
      monthLabel: nextMonthLabel,
      monthIndex: nextMonthIdx
    });

    majorIncidentReport = report;
    updatedIncidentCooldown = rollNextIncidentCooldown();
    nextYearlyMetrics.majorIncidentsFought = (nextYearlyMetrics.majorIncidentsFought || 0) + 1;
    nextCareerStats.majorIncidentsFought = (nextCareerStats.majorIncidentsFought || 0) + 1;
    if (report.fullResponse) {
      nextYearlyMetrics.majorIncidentsFull = (nextYearlyMetrics.majorIncidentsFull || 0) + 1;
      nextCareerStats.majorIncidentsFull = (nextCareerStats.majorIncidentsFull || 0) + 1;
      nextCareerStats.majorIncidentStreak = (nextCareerStats.majorIncidentStreak || 0) + 1;
      nextCareerStats.bestMajorIncidentStreak = Math.max(
        nextCareerStats.bestMajorIncidentStreak || 0,
        nextCareerStats.majorIncidentStreak
      );
      if (report.alarmTier === '4-Alarm') {
        nextCareerStats.fullFourAlarmWins = (nextCareerStats.fullFourAlarmWins || 0) + 1;
      }
    } else {
      nextYearlyMetrics.majorIncidentsShortfall = (nextYearlyMetrics.majorIncidentsShortfall || 0) + 1;
      nextCareerStats.majorIncidentsShortfall = (nextCareerStats.majorIncidentsShortfall || 0) + 1;
      nextCareerStats.majorIncidentStreak = 0;
    }
    stopReasons.push(`Major Incident (${report.title})`);

    // Credit +1 run to every responding apparatus (no extra wear)
    finalFleet = finalFleet.map((u) =>
      respondingUnitIds.has(u.id)
        ? {
            ...u,
            runs: (u.runs || 0) + 1,
            lastMonthRuns: (u.lastMonthRuns || 0) + 1
          }
        : u
    );

    nextOp += report.operatingDelta;
    nextApproval = Math.max(15, Math.min(100, nextApproval + report.approvalDelta));

    if (report.fullResponse) {
      newEvents.unshift(
        `MAJOR INCIDENT (${report.alarmTier}): ${report.title} — Full ${report.totalSlots}-Truck Response${
          report.specialtyBonusLabel ? ` (${report.specialtyBonusLabel})` : ''
        } • +${report.approvalDelta}% Approval, +${fmtShortMoney(report.operatingDelta)} Op.`
      );
    } else {
      newEvents.unshift(
        `MAJOR INCIDENT (${report.alarmTier}): ${report.title} — Mutual Aid Shortfall (${report.missingCount}/${report.totalSlots} gap${
          report.missingCount === 1 ? '' : 's'
        }) • ${report.approvalDelta}% Approval, ${fmtShortMoney(report.operatingDelta)} Op.`
      );
    }
  }

  // 8. Balanced Challenge Council Approval Drift (Passive cap at 74% + aging/worn fleet & ISO expectations)
  const activeFrontline = finalFleet.filter((u) => u.role === 'Frontline');
  const agingFrontlineCount = activeFrontline.filter((u) => {
    const age = Math.max(0, nextYear - u.year);
    return age >= getNfpaLimits(u.category).frontline;
  }).length;
  const avgFrontlineCond =
    activeFrontline.length > 0
      ? Math.round(activeFrontline.reduce((s, u) => s + (u.condition || 0), 0) / activeFrontline.length)
      : 0;

  if (coverageGapsCount > 0) {
    if (nextApproval > 20) {
      nextApproval = Math.max(20, nextApproval - 2 * coverageGapsCount);
    }
  } else if (nextOp >= 0 && nextApproval < 74 && agingFrontlineCount < 2 && avgFrontlineCond >= 62) {
    // Passive drift only restores Approval up to 74%; elite 75–100% must be earned
    nextApproval = Math.min(74, nextApproval + 1);
  }

  if (agingFrontlineCount >= 2 || (activeFrontline.length > 0 && avgFrontlineCond < 62)) {
    nextApproval = Math.max(22, nextApproval - 1);
  }
  if (nextApproval > 84 && isoClass >= 4 && nextMonthIdx % 2 === 0) {
    nextApproval = Math.max(84, nextApproval - 1);
  }
  if (nextOp < 0) {
    nextApproval = Math.max(15, nextApproval - 3);
    nextCareerStats.operatingDeficitMonths = (nextCareerStats.operatingDeficitMonths || 0) + 1;
    stopReasons.push('Operating Deficit');
    newEvents.push(`Operating budget deficit (${fmtMoney(nextOp)}) — Town Council concerned!`);
  }
  nextCareerStats.peakApproval = Math.max(nextCareerStats.peakApproval || 70, nextApproval);
  nextCareerStats.peakFleetSize = Math.max(nextCareerStats.peakFleetSize || 8, finalFleet.length);

  // 8b. Decrement Active Temporary Effects & Expire Completed Ones
  const updatedEffects = [];
  activeEffects.forEach((eff) => {
    if (
      eff.type === 'recall-risk' &&
      (condemnedIds.has(eff.unitId) ||
        donorCompletedIds.has(eff.unitId) ||
        deliveredRemovedIds.has(eff.unitId))
    ) {
      return;
    }
    const rem = (eff.monthsLeft || 1) - 1;
    if (rem <= 0) {
      newEvents.push(`EFFECT ENDED: ${eff.label} has expired.`);
    } else {
      updatedEffects.push({ ...eff, monthsLeft: rem });
    }
  });

  // 8c. Chief's Desk Interactive Decision Cooldown & Trigger (Deferred 1m if January Budget Hearing fires)
  let updatedDecisionCooldown = (typeof nextDecisionCooldown === 'number' ? nextDecisionCooldown : 2) - 1;
  let triggeredDecision = null;
  if (isJanuary && updatedDecisionCooldown <= 0) {
    updatedDecisionCooldown = 1;
  } else if (!isJanuary && updatedDecisionCooldown <= 0) {
    const frontlineForDecision = finalFleet.filter((u) => u.role === 'Frontline');
    const nextAvgCond =
      frontlineForDecision.length > 0
        ? Math.round(frontlineForDecision.reduce((s, u) => s + u.condition, 0) / frontlineForDecision.length)
        : 60;
    triggeredDecision = rollChiefDecision({
      fleet: finalFleet,
      currentYear: nextYear,
      monthOfYear: nextMonthOfYear,
      monthLabel: nextMonthLabel,
      lastDecisionId,
      activeEffects: updatedEffects,
      avgFrontlineCond: nextAvgCond,
      pmLevel
    });
    if (triggeredDecision) {
      stopReasons.push(`Chief's Desk (${triggeredDecision.title})`);
    }
    updatedDecisionCooldown = rollNextDecisionCooldown();
  }

  // Refresh Used Market every 3 months
  const refreshedMarket = nextMonthIdx % 3 === 0 ? generateMarketListings(nextYear) : null;

  return {
    nextMonthIdx,
    nextYear,
    nextMonthLabel,
    nextCap,
    nextOp,
    nextApproval,
    resetAnnualFlags,
    triggerBudgetHearing,
    updatedStations,
    finalFleet,
    updatedDonorPartsKits,
    newlyRetired,
    remainingQueue,
    updatedLeases,
    updatedGrants,
    nextStationCallStats,
    nextYearlyMetrics,
    nextCareerStats,
    updatedIncidentCooldown,
    majorIncidentReport,
    updatedEffects,
    updatedDecisionCooldown,
    triggeredDecision,
    refreshedMarket,
    stopReasons,
    newEvents
  };
}

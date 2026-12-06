import { BREAKDOWN_CATALOG } from '../data/apparatus.js';
import { MONTHS } from '../data/constants.js';
import { fmtMoney, fmtShortMoney, isAerial, isHeavyRescue } from './format.js';
import {
  checkStationCapacity,
  getNextAvailableCallsign,
  getSalvageValue,
  getUsableBays
} from './fleet.js';
import { generateMarketListings } from './market.js';
import { computeOemStandardization, isFireApparatus } from './standardization.js';
import {
  computeUnitMonthlyRuns,
  estimateUnitRunsFallback,
  generateMonthlyStationCalls,
  getStationWearFactor,
  resolveMajorIncident,
  rollNextIncidentCooldown
} from './incidents.js';
import { rollChiefDecision, rollNextDecisionCooldown } from './decisions.js';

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
  nextIncidentCooldown = 2,
  activeEffects = [],
  nextDecisionCooldown = 2,
  lastDecisionId = null
}) {
  const nextMonthIdx = monthIndex + 1;
  const nextYear = 2026 + Math.floor(nextMonthIdx / 12);
  const nextMonthOfYear = nextMonthIdx % 12;
  const nextMonthLabel = `${MONTHS[nextMonthOfYear]} ${nextYear}`;
  const isJanuary = nextMonthOfYear === 0;
  const newEvents = [];

  let nextCap = capitalFund;
  let nextOp = operatingFund;
  let nextApproval = councilApproval;

  // 0. Generate Monthly District Call Volumes (Seasonal + Fluctuation)
  const nextStationCallStats = generateMonthlyStationCalls(stations, nextMonthOfYear);

  // 1. Monthly Preventive Maintenance Cost (with OEM Standardization PM Discounts)
  const standardization = computeOemStandardization(fleet);
  const pmCostPerUnit = pmLevel === 'premium' ? 1900 : pmLevel === 'standard' ? 1200 : 650;
  const pmWearMod = pmLevel === 'premium' ? 0.68 : pmLevel === 'standard' ? 1.0 : 1.45;
  const pmBreakMod = pmLevel === 'premium' ? 0.62 : pmLevel === 'standard' ? 1.0 : 1.55;

  const monthlyPm = fleet.reduce((sum, u) => {
    if (u.status === 'On Loan') return sum;
    const catMult = isAerial(u.category)
      ? 1.6
      : isHeavyRescue(u.category)
      ? 1.25
      : u.category === 'ambulance'
      ? 1.2
      : 1.0;
    const roleMult = u.role === 'Reserve' ? 0.5 : 1.0;
    const brandInfo = isFireApparatus(u.category) ? standardization.getBrandInfo(u.brand) : null;
    const oemPmMult = brandInfo && brandInfo.pmReductionPct > 0 ? 1 - brandInfo.pmReductionPct / 100 : 1.0;
    return sum + Math.round(pmCostPerUnit * catMult * roleMult * (u.maintFactor || 1) * oemPmMult);
  }, 0);
  nextOp -= monthlyPm;

  // 2. Annual January Budget Infusion & Lease Payments
  let updatedLeases = leases;
  let resetAnnualFlags = false;
  if (isJanuary) {
    nextCap += annualCapitalBudget;
    nextOp += annualOperatingBudget;
    resetAnnualFlags = true;
    newEvents.push(
      `Annual Municipal Budget approved: +${fmtShortMoney(annualCapitalBudget)} Capital, +${fmtShortMoney(annualOperatingBudget)} Operating.`
    );

    if (leases.length > 0) {
      const leaseDue = leases.reduce((s, l) => s + l.annualPayment, 0);
      nextCap -= leaseDue;
      newEvents.push(`Paid ${fmtMoney(leaseDue)} in annual municipal apparatus leases.`);
      updatedLeases = leases
        .map((l) => ({ ...l, yearsLeft: l.yearsLeft - 1 }))
        .filter((l) => l.yearsLeft > 0);
    }
  }

  // 3. Process Fleet Wear, Runs, Loans, Repairs & Breakdowns
  const condemnedIds = new Set();
  const newlyRetired = [];
  const recallEffectByUnit = {};
  activeEffects.forEach((e) => {
    if (e.type === 'recall-risk' && e.unitId) {
      recallEffectByUnit[e.unitId] = e;
    }
  });

  const updatedFleet = fleet.map((u) => {
    const baseLifetimeRuns = estimateUnitRunsFallback(u, nextYear);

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
      const rem = u.repairMonths - 1;
      if (rem <= 0) {
        if (u.pendingShopOutcome?.type === 'overhaul') {
          const nextCond = Math.min(
            u.pendingShopOutcome.maxCond || 92,
            Math.round((u.condition || 0) + (u.pendingShopOutcome.condDelta || 16))
          );
          newEvents.push(`${u.callsign} completed Shop Overhaul and returned to active duty (${nextCond}% condition).`);
          return {
            ...u,
            condition: nextCond,
            runs: baseLifetimeRuns,
            lastMonthRuns: 0,
            status: 'Active',
            repairMonths: 0,
            breakdownTitle: null,
            pendingShopOutcome: null
          };
        }
        if (u.pendingShopOutcome?.type === 'refurb') {
          const nextCond = Math.max(u.condition || 0, u.pendingShopOutcome.targetCond || 94);
          const nextYr = Math.max(u.year, u.pendingShopOutcome.targetYear || u.year);
          newEvents.push(`${u.callsign} completed OEM Full Refurbishment (${nextCond}% condition) and returned to active duty!`);
          return {
            ...u,
            condition: nextCond,
            year: nextYr,
            refurbished: true,
            customLivery: null,
            isUsedPaint: false,
            runs: baseLifetimeRuns,
            lastMonthRuns: 0,
            status: 'Active',
            repairMonths: 0,
            breakdownTitle: null,
            pendingShopOutcome: null
          };
        }
        newEvents.push(`${u.callsign} returned to active duty from maintenance shop.`);
        return {
          ...u,
          runs: baseLifetimeRuns,
          lastMonthRuns: 0,
          status: 'Active',
          repairMonths: 0,
          breakdownTitle: null,
          pendingShopOutcome: null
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
        : isAerial(u.category)
        ? 380
        : 540
      : 120;
    const addedMiles = Math.round(baseMiles * stationWearFactor);

    const baseWear =
      u.category === 'ambulance'
        ? 0.65
        : isAerial(u.category)
        ? 0.44
        : isHeavyRescue(u.category)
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
            : isAerial(u.category)
            ? 22000
            : isHeavyRescue(u.category)
            ? 18000
            : 15000;
        nextCap += scrap;
        condemnedIds.add(u.id);
        newlyRetired.push({
          id: u.id,
          callsign: u.callsign,
          year: u.year,
          brand: u.brand,
          model: u.model,
          category: u.category,
          disposition: 'Condemned',
          retiredDate: nextMonthLabel,
          retiredMonthIndex: nextMonthIdx,
          finalMileage: u.mileage + addedMiles,
          finalRuns: nextRuns,
          finalCondition: Math.round(nextCond),
          refurbished: Boolean(u.refurbished),
          proceeds: scrap,
          buyerOrReason: pick.title
        });
        newEvents.push(`CRITICAL: ${u.callsign} suffered ${pick.title}. Salvaged for ${fmtMoney(scrap)}.`);
        return u;
      }
      const brandInfo = isFireApparatus(u.category) ? standardization.getBrandInfo(u.brand) : null;
      const tier2Speedup = brandInfo && brandInfo.repairSpeedupMonths > 0 ? brandInfo.repairSpeedupMonths : 0;
      const effectiveRepairMonths = Math.max(1, pick.months - tier2Speedup);
      const speedupApplied = effectiveRepairMonths < pick.months;

      nextOp -= pick.cost;
      newEvents.push(
        `BREAKDOWN (${sev}): ${u.callsign} — ${pick.title} (${fmtMoney(pick.cost)}, ${effectiveRepairMonths}m in shop${
          speedupApplied ? ` — Tier 2 ${brandInfo.brand} parts saved 1m!` : ''
        }).`
      );
      return {
        ...u,
        mileage: u.mileage + addedMiles,
        runs: nextRuns,
        lastMonthRuns: monthRuns,
        condition: Math.max(15, Math.round(nextCond - 4)),
        status: 'In Shop',
        repairMonths: effectiveRepairMonths,
        breakdownTitle: pick.title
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

  let finalFleet = updatedFleet.filter((u) => !condemnedIds.has(u.id));

  // 4. Advance Factory Build Queue & Deliver Finished Rigs (Including Scheduled Replacements)
  const remainingQueue = [];
  const deliveredRemovedIds = new Set();
  buildQueue.forEach((order) => {
    const rem = order.monthsRemaining - 1;
    if (rem <= 0) {
      const reserveLot = stations.find((s) => s.isReserveLot) || null;
      const oldUnit = order.replacesUnitId
        ? finalFleet.find((u) => u.id === order.replacesUnitId) || null
        : null;

      let destStationId = oldUnit ? oldUnit.stationId : order.stationId;
      let destStation = stations.find((s) => s.id === destStationId) || null;

      if (oldUnit && destStation && isAerial(order.category) && !destStation.isReserveLot && !isAerial(oldUnit.category)) {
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
            `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; loaned rig reassigned to Reserve Lot${renamed !== oldUnit.callsign ? ` as ${renamed}` : ''}.`
          );
        } else if (order.replaceDisposition === 'auction') {
          const salvage = getSalvageValue(oldUnit, nextYear);
          nextCap += salvage;
          deliveredRemovedIds.add(oldUnit.id);
          finalFleet = finalFleet.filter((u) => u.id !== oldUnit.id);
          newlyRetired.push({
            id: oldUnit.id,
            callsign: oldUnit.callsign,
            year: oldUnit.year,
            brand: oldUnit.brand,
            model: oldUnit.model,
            category: oldUnit.category,
            disposition: 'Auctioned',
            retiredDate: nextMonthLabel,
            retiredMonthIndex: nextMonthIdx,
            finalMileage: oldUnit.mileage || 0,
            finalRuns: estimateUnitRunsFallback(oldUnit, nextYear),
            finalCondition: Math.round(oldUnit.condition || 0),
            refurbished: Boolean(oldUnit.refurbished),
            proceeds: salvage,
            buyerOrReason: `Replaced by ${newUnit.callsign} (Surplus Auction)`
          });
          finalFleet.push(newUnit);
          newEvents.push(
            `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; old rig auto-auctioned for +${fmtMoney(salvage)}!`
          );
        } else {
          // Move old rig to Reserve Lot (fallback to auto-auction if Reserve Lot is full)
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
              `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; old rig moved to Reserve Lot${renamed !== oldUnit.callsign ? ` as ${renamed}` : ''}!`
            );
          } else {
            const salvage = getSalvageValue(oldUnit, nextYear);
            nextCap += salvage;
            deliveredRemovedIds.add(oldUnit.id);
            finalFleet = finalFleet.filter((u) => u.id !== oldUnit.id);
            newlyRetired.push({
              id: oldUnit.id,
              callsign: oldUnit.callsign,
              year: oldUnit.year,
              brand: oldUnit.brand,
              model: oldUnit.model,
              category: oldUnit.category,
              disposition: 'Auctioned',
              retiredDate: nextMonthLabel,
              retiredMonthIndex: nextMonthIdx,
              finalMileage: oldUnit.mileage || 0,
              finalRuns: estimateUnitRunsFallback(oldUnit, nextYear),
              finalCondition: Math.round(oldUnit.condition || 0),
              refurbished: Boolean(oldUnit.refurbished),
              proceeds: salvage,
              buyerOrReason: `Replaced by ${newUnit.callsign} (Reserve Lot Full — Auto-Auctioned)`
            });
            finalFleet.push(newUnit);
            newEvents.push(
              `DELIVERY & REPLACEMENT: ${order.brand} ${order.model} (${order.callsign}) replaced ${oldUnit.callsign} at ${destStation?.name || 'station'}; Reserve Lot full so old rig auto-auctioned for +${fmtMoney(salvage)}!`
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
      if (proj.projectType === 'upgrade-aerial') {
        nextAerial += 1;
      } else if (proj.projectType === 'add-standard') {
        nextBays += 1;
      } else if (proj.projectType === 'add-aerial') {
        nextBays += 1;
        nextAerial += 1;
      } else if (proj.projectType === 'expand-lot') {
        nextBays += 4;
        nextAerial += 4;
      }
      newEvents.push(`CONSTRUCTION COMPLETE: ${st.name} finished ${proj.label}!`);
      return { ...st, bays: nextBays, aerialBays: nextAerial, construction: null };
    }
    return { ...st, construction: { ...st.construction, monthsRemaining: rem } };
  });

  directives.forEach((d) => {
    if (!d.claimed && d.unlockMonth === nextMonthIdx) {
      newEvents.push(`NEW TOWN DIRECTIVE: ${d.title} — Review in Town Hall & Budget!`);
    }
  });

  // 6. Process Pending FEMA AFG Grants
  const updatedGrants = grants.map((g) => {
    if (g.status !== 'Pending') return g;
    const rem = g.monthsLeft - 1;
    if (rem <= 0) {
      const won = Math.random() * 100 < g.chance;
      if (won) {
        nextCap += g.federalShare;
        nextApproval = Math.min(100, nextApproval + 5);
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
      monthLabel: nextMonthLabel
    });

    majorIncidentReport = report;
    updatedIncidentCooldown = rollNextIncidentCooldown();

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
        `MAJOR INCIDENT: ${report.title} — Full 5-Truck Response${
          report.specialtyBonusLabel ? ` (${report.specialtyBonusLabel})` : ''
        } • +${report.approvalDelta}% Approval, +${fmtShortMoney(report.operatingDelta)} Op.`
      );
    } else {
      newEvents.unshift(
        `MAJOR INCIDENT: ${report.title} — Mutual Aid Shortfall (${report.missingCount} gap${
          report.missingCount === 1 ? '' : 's'
        }) • ${report.approvalDelta}% Approval, ${fmtShortMoney(report.operatingDelta)} Op.`
      );
    }
  }

  // 8. Council Approval drift based on Coverage & Budget health
  if (coverageGapsCount > 0) {
    if (nextApproval > 20) {
      nextApproval = Math.max(20, nextApproval - 2 * coverageGapsCount);
    }
  } else if (nextOp >= 0 && nextApproval < 98) {
    nextApproval = Math.min(98, nextApproval + 1);
  }
  if (nextOp < 0) {
    nextApproval = Math.max(15, nextApproval - 3);
    newEvents.push(`Operating budget deficit (${fmtMoney(nextOp)}) — Town Council concerned!`);
  }

  // 8b. Decrement Active Temporary Effects & Expire Completed Ones
  const updatedEffects = [];
  activeEffects.forEach((eff) => {
    if (eff.type === 'recall-risk' && (condemnedIds.has(eff.unitId) || deliveredRemovedIds.has(eff.unitId))) return;
    const rem = (eff.monthsLeft || 1) - 1;
    if (rem <= 0) {
      newEvents.push(`EFFECT ENDED: ${eff.label} has expired.`);
    } else {
      updatedEffects.push({ ...eff, monthsLeft: rem });
    }
  });

  // 8c. Chief's Desk Interactive Decision Cooldown & Trigger
  let updatedDecisionCooldown = (typeof nextDecisionCooldown === 'number' ? nextDecisionCooldown : 2) - 1;
  let triggeredDecision = null;
  if (updatedDecisionCooldown <= 0) {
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
    updatedStations,
    finalFleet,
    newlyRetired,
    remainingQueue,
    updatedLeases,
    updatedGrants,
    nextStationCallStats,
    updatedIncidentCooldown,
    majorIncidentReport,
    updatedEffects,
    updatedDecisionCooldown,
    triggeredDecision,
    refreshedMarket,
    newEvents
  };
}

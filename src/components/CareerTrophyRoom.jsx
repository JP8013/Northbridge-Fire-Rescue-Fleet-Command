import React, { useMemo, useState } from 'react';
import ApparatusSVG from './ApparatusSVG.jsx';
import { Icons } from './Icons.jsx';
import { fmtMoney, fmtShortMoney } from '../utils/format.js';
import {
  HALL_OF_FAME_CAP,
  TROPHY_CATALOG,
  TROPHY_CATEGORIES,
  computeChiefReportCard,
  computeHallOfFameSpotlights,
  evaluateTrophies
} from '../utils/career.js';

const TIER_STYLES = {
  gold: {
    unlockedCard: 'bg-gradient-to-br from-amber-950/55 via-slate-950 to-yellow-950/35 border-amber-400/60 shadow-md',
    badge: 'bg-amber-400/20 border-amber-400/60 text-amber-200',
    icon: 'text-amber-300',
    label: 'Gold Plaque'
  },
  silver: {
    unlockedCard: 'bg-gradient-to-br from-slate-800/80 via-slate-950 to-sky-950/35 border-slate-400/55 shadow',
    badge: 'bg-slate-300/20 border-slate-300/50 text-slate-100',
    icon: 'text-slate-200',
    label: 'Silver Plaque'
  },
  bronze: {
    unlockedCard: 'bg-gradient-to-br from-orange-950/45 via-slate-950 to-amber-950/25 border-orange-500/50',
    badge: 'bg-orange-500/20 border-orange-400/50 text-orange-200',
    icon: 'text-orange-300',
    label: 'Bronze Plaque'
  }
};

export default function CareerTrophyRoom({
  fleet = [],
  retiredFleet = [],
  stations = [],
  directives = [],
  decisionHistory = [],
  analytics,
  standardization,
  monthIndex = 0,
  currentYear = 2026,
  operatingFund = 0,
  councilApproval = 70,
  careerStats,
  unlockedTrophies = {},
  hallOfFameLegends = [],
  livery,
  emsLivery,
  onToggleHallOfFame,
  onUpdateLegendCaption
}) {
  const [trophyFilter, setTrophyFilter] = useState('all');

  const { trophyItems } = useMemo(
    () =>
      evaluateTrophies({
        unlockedTrophies,
        monthLabel: `${currentYear}`,
        careerStats,
        fleet,
        stations,
        analytics,
        standardization
      }),
    [unlockedTrophies, currentYear, careerStats, fleet, stations, analytics, standardization]
  );

  const unlockedCount = useMemo(
    () => trophyItems.filter((t) => t.unlocked).length,
    [trophyItems]
  );

  const filteredTrophies = useMemo(
    () =>
      trophyFilter === 'all'
        ? trophyItems
        : trophyItems.filter((t) => t.category === trophyFilter),
    [trophyItems, trophyFilter]
  );

  const reportCard = useMemo(
    () =>
      computeChiefReportCard({
        analytics,
        fleet,
        stations,
        directives,
        monthIndex,
        currentYear,
        operatingFund,
        councilApproval,
        careerStats,
        standardization,
        unlockedCount
      }),
    [
      analytics,
      fleet,
      stations,
      directives,
      monthIndex,
      currentYear,
      operatingFund,
      councilApproval,
      careerStats,
      standardization,
      unlockedCount
    ]
  );

  const spotlights = useMemo(
    () => computeHallOfFameSpotlights({ fleet, retiredFleet, currentYear }),
    [fleet, retiredFleet, currentYear]
  );

  const pinnedLegends = useMemo(() => {
    return (hallOfFameLegends || [])
      .map((entry) => {
        const match = retiredFleet.find(
          (r) => `${r.id}-${r.retiredMonthIndex ?? 0}` === entry.key || r.id === entry.retiredId
        );
        return match ? { entry, record: match } : null;
      })
      .filter(Boolean);
  }, [hallOfFameLegends, retiredFleet]);

  const yearsServed = Math.floor(monthIndex / 12);
  const remMonths = monthIndex % 12;
  const tenureLabel =
    yearsServed === 0
      ? `${remMonths}m in Command`
      : `${yearsServed} yr${yearsServed === 1 ? '' : 's'}${remMonths > 0 ? ` ${remMonths}m` : ''} in Command`;

  const getRigLivery = (rig) => {
    const base = rig?.category === 'ambulance' ? emsLivery || livery : livery;
    return rig?.customLivery
      ? { ...base, ...rig.customLivery, cadGrid: livery.cadGrid }
      : { ...base, cadGrid: livery.cadGrid };
  };

  const spotlightCards = [
    {
      id: 'workhorse',
      title: 'All-Time Workhorse',
      subtitle: 'Highest Lifetime Runs',
      accent: 'text-amber-300 border-amber-500/40',
      rig: spotlights.workhorse,
      headline: spotlights.workhorse ? `${(spotlights.workhorse.statRuns || 0).toLocaleString()} Runs` : '—'
    },
    {
      id: 'oldest',
      title: 'Oldest Iron',
      subtitle: 'Longest Service Life',
      accent: 'text-sky-300 border-sky-500/40',
      rig: spotlights.oldestIron,
      headline: spotlights.oldestIron
        ? `${spotlights.oldestIron.year} (${spotlights.oldestIron.statAge} yrs)`
        : '—'
    },
    {
      id: 'road-warrior',
      title: 'Road Warrior',
      subtitle: 'Highest Lifetime Mileage',
      accent: 'text-emerald-300 border-emerald-500/40',
      rig: spotlights.roadWarrior,
      headline: spotlights.roadWarrior
        ? `${Math.round((spotlights.roadWarrior.statMileage || 0) / 1000).toLocaleString()}k mi`
        : '—'
    },
    {
      id: 'top-proceeds',
      title: 'Top Auction / Buyout',
      subtitle: 'Highest Single Retirement Return',
      accent: 'text-purple-300 border-purple-500/40',
      rig: spotlights.topProceeds,
      headline: spotlights.topProceeds ? `+${fmtMoney(spotlights.topProceeds.proceeds || 0)}` : 'None Retired Yet'
    }
  ];

  return (
    <div className="space-y-5">
      {/* 1. CHIEF'S LEGACY REPORT CARD */}
      <section className="bg-slate-900 border border-amber-500/35 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 shadow-inner ${reportCard.overallGrade.bg}`}
            >
              <span className={`text-2xl font-black leading-none ${reportCard.overallGrade.color}`}>
                {reportCard.overallGrade.letter}
              </span>
              <span className="text-[10px] font-mono text-slate-300 mt-0.5">
                {reportCard.weightedTotal}/100
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold uppercase tracking-wider">
                  {reportCard.tenure.title}
                </span>
                <span className="text-[11px] font-mono text-slate-400">{tenureLabel}</span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-white mt-1">
                Chief’s Legacy Report Card
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">{reportCard.tenure.nextHint}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-center">
              <div className="text-[10px] uppercase text-slate-400 font-bold">Trophies Earned</div>
              <div className="text-base font-extrabold text-amber-300 font-mono">
                {unlockedCount} / {TROPHY_CATALOG.length}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-center">
              <div className="text-[10px] uppercase text-slate-400 font-bold">Best ISO Class</div>
              <div className="text-base font-extrabold text-emerald-400 font-mono">
                Class {Math.min(careerStats?.bestIsoClass || 6, analytics?.isoClass || 6)}
              </div>
            </div>
          </div>
        </div>

        {/* 4 Weighted Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {reportCard.pillars.map((p) => (
            <div key={p.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-white">{p.label}</div>
                  <div className="text-[10px] text-slate-500 font-semibold">Weight: {p.weight}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg border text-xs font-black font-mono ${p.grade.bg} ${p.grade.color}`}
                >
                  {p.grade.letter}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 rounded-full"
                  style={{ width: `${Math.max(8, Math.min(100, p.score))}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 leading-snug">{p.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. LIFETIME CAREER STATISTICS */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div>
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Icons.Flame className="w-4 h-4 text-amber-400" />
            <span>Lifetime Career Statistics</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cumulative operational, fleet, maintenance, and Town Hall records since Jan 2026.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Operations */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-rose-300">
              Operations & Incidents
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Calls Answered</span>
                <strong className="font-mono text-white">
                  {(careerStats?.totalCalls || 0).toLocaleString()}
                </strong>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Fire / EMS Split</span>
                <span className="font-mono text-slate-300">
                  {(careerStats?.totalFireCalls || 0).toLocaleString()} / {(careerStats?.totalEmsCalls || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Major Incidents Full</span>
                <strong className="font-mono text-emerald-400">
                  {careerStats?.majorIncidentsFull || 0} / {careerStats?.majorIncidentsFought || 0}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">4-Alarm Sweeps</span>
                <strong className="font-mono text-amber-300">{careerStats?.fullFourAlarmWins || 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Best Full Streak</span>
                <strong className="font-mono text-slate-200">
                  {careerStats?.bestMajorIncidentStreak || 0} in a row
                </strong>
              </div>
            </div>
          </div>

          {/* Fleet & Procurement */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-sky-300">
              Fleet & Procurement
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Custom OEM Delivered</span>
                <strong className="font-mono text-white">{careerStats?.unitsPurchasedCustom || 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Used / Demo Bought</span>
                <strong className="font-mono text-slate-200">{careerStats?.unitsPurchasedUsed || 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Refurbs Completed</span>
                <strong className="font-mono text-amber-300">{careerStats?.totalRefurbsCompleted || 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Capital Invested</span>
                <strong className="font-mono text-emerald-400">
                  {fmtShortMoney(careerStats?.totalCapitalSpent || 0)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Peak Fleet / Grants</span>
                <strong className="font-mono text-slate-200">
                  {careerStats?.peakFleetSize || fleet.length} rigs • {careerStats?.totalGrantsWon || 0} AFG
                </strong>
              </div>
            </div>
          </div>

          {/* The Yard & Maintenance */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-amber-300">
              The Yard & Shop
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">In-House Yard Jobs</span>
                <strong className="font-mono text-emerald-400">
                  {careerStats?.inHouseRepairsCompleted || 0}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Dealer / Offsite Jobs</span>
                <strong className="font-mono text-indigo-300">
                  {careerStats?.dealerRepairsCompleted || 0}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Donor Kits (Harv / Used)</span>
                <strong className="font-mono text-amber-300">
                  {careerStats?.donorKitsHarvested || 0} / {careerStats?.donorKitsUsed || 0}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Breakdowns</span>
                <strong className="font-mono text-rose-300">{careerStats?.totalBreakdowns || 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Best Clean Streak</span>
                <strong className="font-mono text-slate-200">
                  {careerStats?.bestZeroBreakdownStreak || 0}m clean
                </strong>
              </div>
            </div>
          </div>

          {/* Town Hall & Executive */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-300">
              Town Hall & Executive
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Budgets Passed</span>
                <strong className="font-mono text-emerald-400">
                  {careerStats?.budgetHearingsPassed || 0} ({careerStats?.budgetHearingsUnanimous || 0} × 5–0)
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Peak Approval</span>
                <strong className="font-mono text-sky-400">{careerStats?.peakApproval || councilApproval}%</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">FEMA Grant Dollars</span>
                <strong className="font-mono text-emerald-400">
                  {fmtShortMoney(careerStats?.totalGrantDollars || 0)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Regional Mutual Aid</span>
                <strong className="font-mono text-slate-200">
                  {careerStats?.mutualAidActionsCompleted || 0} actions
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Decisions Resolved</span>
                <strong className="font-mono text-slate-200">{decisionHistory.length}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. DEPARTMENT TROPHY ROOM (16 PLAQUES) */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Sparkles className="w-4 h-4 text-amber-400" />
              <span>
                Department Trophy Room ({unlockedCount}/{TROPHY_CATALOG.length} Plaques)
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Earn Bronze, Silver, and Gold commendations across your career. Each newly earned plaque celebrates with a one-time +1% Council Approval boost.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TROPHY_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setTrophyFilter(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                  trophyFilter === cat.id
                    ? 'bg-amber-600 border-amber-400 text-white'
                    : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filteredTrophies.map((t) => {
            const tierStyle = TIER_STYLES[t.tier] || TIER_STYLES.bronze;
            return (
              <div
                key={t.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition ${
                  t.unlocked ? tierStyle.unlockedCard : 'bg-slate-950/70 border-slate-800/90 opacity-85'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full border font-extrabold uppercase tracking-wider ${
                        t.unlocked
                          ? tierStyle.badge
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {tierStyle.label}
                    </span>
                    {t.unlocked ? (
                      <span className="text-[10px] font-extrabold text-emerald-300">+1% Approval ✓</span>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-500">{t.progressPct}%</span>
                    )}
                  </div>
                  <div className={`text-xs font-extrabold ${t.unlocked ? 'text-white' : 'text-slate-300'}`}>
                    {t.title}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{t.desc}</p>
                </div>

                <div className="space-y-1 pt-1 border-t border-slate-800/70">
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        t.unlocked
                          ? t.tier === 'gold'
                            ? 'bg-amber-400'
                            : t.tier === 'silver'
                            ? 'bg-slate-200'
                            : 'bg-orange-400'
                          : 'bg-sky-500/70'
                      }`}
                      style={{ width: `${t.progressPct}%` }}
                    />
                  </div>
                  <div
                    className={`text-[10px] font-bold ${
                      t.unlocked ? 'text-amber-200' : 'text-slate-400'
                    }`}
                  >
                    {t.progressLabel}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. APPARATUS HALL OF FAME */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Icons.Shield className="w-4 h-4 text-amber-400" />
            <span>Apparatus Hall of Fame</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Automatic department record-holders across active and retired apparatus, plus up to {HALL_OF_FAME_CAP} manually inducted legends from your Retired Archive.
          </p>
        </div>

        {/* 4 Automatic Spotlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {spotlightCards.map((card) => (
            <div
              key={card.id}
              className={`bg-slate-950 border rounded-xl p-3 flex flex-col justify-between gap-2 ${
                card.rig ? card.accent : 'border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">
                    {card.title}
                  </span>
                  {card.rig && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-bold">
                      {card.rig.isRetired ? 'Retired' : 'Active'}
                    </span>
                  )}
                </div>
                <div className="text-sm font-black font-mono text-white mt-0.5">{card.headline}</div>
                <div className="text-[10px] text-slate-500">{card.subtitle}</div>
              </div>

              {card.rig ? (
                <>
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1.5">
                    <ApparatusSVG
                      category={card.rig.category}
                      brand={card.rig.brand}
                      model={card.rig.model}
                      livery={getRigLivery(card.rig)}
                      callsign={card.rig.callsign}
                      cabStyle={card.rig.cabStyle}
                      upfitOption={card.rig.upfitOption || 'standard'}
                      tankGal={card.rig.tankGal}
                      pumpGpm={card.rig.pumpGpm}
                      bodyMaterial={card.rig.bodyMaterial}
                      year={card.rig.year}
                      condition={card.rig.statCondition ?? 80}
                      className="w-full h-20"
                    />
                  </div>
                  <div className="text-[11px]">
                    <div className="font-extrabold text-white truncate">{card.rig.callsign}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {card.rig.year} {card.rig.brand} {card.rig.model}
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-lg p-4 text-center text-[11px] text-slate-500">
                  Retire or sell an apparatus to claim this plaque.
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Manual Inducted Retired Legends (Up to 6) */}
        <div className="pt-3 border-t border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Inducted Department Legends ({pinnedLegends.length}/{HALL_OF_FAME_CAP})
            </h3>
            <span className="text-[11px] text-slate-400">
              Pin favorite retired trucks from Stations & Fleet → Fleet Timeline → Retired Archive
            </span>
          </div>

          {pinnedLegends.length === 0 ? (
            <div className="bg-slate-950 border border-dashed border-slate-800 rounded-xl p-4 text-xs text-slate-500">
              No retired apparatus inducted yet. Click <strong>“★ Induct Legend”</strong> on any retired rig in the Retired & Decommissioned Fleet Archive to frame it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {pinnedLegends.map(({ entry, record }) => (
                <div
                  key={entry.key}
                  className="bg-gradient-to-b from-amber-950/25 to-slate-950 border border-amber-500/45 rounded-xl p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-amber-300 text-xs">★</span>
                        <span className="text-sm font-extrabold text-white">{record.callsign}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-bold">
                          {record.disposition}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {record.year} {record.brand} {record.model} • Retired {record.retiredDate}
                      </div>
                    </div>
                    <button
                      onClick={() => onToggleHallOfFame && onToggleHallOfFame(record)}
                      title="Remove from Hall of Fame"
                      className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Icons.X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1.5">
                    <ApparatusSVG
                      category={record.category}
                      brand={record.brand}
                      model={record.model}
                      livery={getRigLivery(record)}
                      callsign={record.callsign}
                      cabStyle={record.cabStyle}
                      upfitOption={record.upfitOption || 'standard'}
                      tankGal={record.tankGal}
                      pumpGpm={record.pumpGpm}
                      bodyMaterial={record.bodyMaterial}
                      year={record.year}
                      condition={record.finalCondition ?? 70}
                      className="w-full h-20"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono">
                    <span>{(record.finalRuns || 0).toLocaleString()} runs</span>
                    <span>{Math.round((record.finalMileage || 0) / 1000)}k mi</span>
                    <span className="text-emerald-400">+{fmtShortMoney(record.proceeds || 0)}</span>
                  </div>

                  <input
                    type="text"
                    maxLength={90}
                    value={entry.caption || ''}
                    onChange={(e) => onUpdateLegendCaption && onUpdateLegendCaption(entry.key, e.target.value)}
                    placeholder="Add Chief's tribute note..."
                    aria-label={`Tribute caption for ${record.callsign}`}
                    className="w-full bg-slate-900/90 border border-slate-800 focus:border-amber-500/60 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-100 placeholder-slate-500 outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

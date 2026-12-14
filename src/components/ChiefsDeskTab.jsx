import React from 'react';
import CareerTrophyRoom from './CareerTrophyRoom.jsx';
import { Icons } from './Icons.jsx';
import { TROPHY_CATALOG } from '../utils/career.js';

export default function ChiefsDeskTab({
  deskViewMode = 'desk',
  setDeskViewMode,
  activeDecision,
  activeEffects,
  fleet,
  retiredFleet = [],
  stations = [],
  directives = [],
  decisionHistory,
  analytics,
  standardization,
  monthIndex = 0,
  currentYear = 2026,
  operatingFund = 0,
  councilApproval = 70,
  careerStats,
  unlockedTrophies = {},
  unreadTrophyCount = 0,
  hallOfFameLegends = [],
  livery,
  emsLivery,
  onOpenDecisionModal,
  onToggleHallOfFame,
  onUpdateLegendCaption
}) {
  const loanedUnits = fleet.filter((u) => u.status === 'On Loan');
  const totalCommitments = loanedUnits.length + activeEffects.length;
  const earnedTrophyCount = Object.keys(unlockedTrophies || {}).length;

  return (
    <div className="space-y-5">
      {/* 2-BUTTON SEGMENTED VIEW TOGGLE (Active Desk & Ledger | Career & Trophy Room) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Chief's Desk View Mode"
          className="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1 shadow"
        >
          <button
            role="tab"
            aria-selected={deskViewMode === 'desk'}
            onClick={() => setDeskViewMode && setDeskViewMode('desk')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              deskViewMode === 'desk'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icons.Clipboard className="w-3.5 h-3.5" />
            <span>Active Desk & Ledger</span>
            {activeDecision && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none bg-amber-400 text-slate-950">
                !
              </span>
            )}
          </button>
          <button
            role="tab"
            aria-selected={deskViewMode === 'career'}
            onClick={() => setDeskViewMode && setDeskViewMode('career')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              deskViewMode === 'career'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            <span>Career & Trophy Room</span>
            <span
              className={`ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                unreadTrophyCount > 0
                  ? 'bg-amber-300 text-slate-950 font-extrabold'
                  : 'bg-slate-950/70 text-slate-200'
              }`}
            >
              {unreadTrophyCount > 0 ? `+${unreadTrophyCount}` : `${earnedTrophyCount}/${TROPHY_CATALOG.length}`}
            </span>
          </button>
        </div>
      </div>

      {deskViewMode === 'career' ? (
        <CareerTrophyRoom
          fleet={fleet}
          retiredFleet={retiredFleet}
          stations={stations}
          directives={directives}
          decisionHistory={decisionHistory}
          analytics={analytics}
          standardization={standardization}
          monthIndex={monthIndex}
          currentYear={currentYear}
          operatingFund={operatingFund}
          councilApproval={councilApproval}
          careerStats={careerStats}
          unlockedTrophies={unlockedTrophies}
          hallOfFameLegends={hallOfFameLegends}
          livery={livery}
          emsLivery={emsLivery}
          onToggleHallOfFame={onToggleHallOfFame}
          onUpdateLegendCaption={onUpdateLegendCaption}
        />
      ) : (
        <>
      {/* 1. PENDING DECISION CARD */}
      <section
        className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
          activeDecision
            ? 'bg-amber-950/30 border-amber-500/60 shadow-lg'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Clipboard className={`w-4 h-4 ${activeDecision ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>Pending Chief's Desk Decision</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {activeDecision
                ? 'This matter requires your decision before Northbridge can advance to the next month.'
                : 'Your inbox is clear. New regional, OEM, union, or municipal decisions arrive every 3–5 months.'}
            </p>
          </div>
          {activeDecision && (
            <button
              onClick={onOpenDecisionModal}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-extrabold text-white shadow cursor-pointer transition"
            >
              Open & Resolve Decision
            </button>
          )}
        </div>

        {activeDecision && (
          <div className="bg-slate-950/90 border border-amber-500/35 rounded-xl p-3.5 space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-extrabold">
                Action Required • {activeDecision.monthLabel}
              </span>
              <span className="text-slate-400 font-semibold">{activeDecision.category}</span>
              {activeDecision.townName && (
                <span className="text-sky-300 font-bold">• {activeDecision.townName}</span>
              )}
            </div>
            <div className="text-sm font-extrabold text-white">{activeDecision.title}</div>
            <p className="text-slate-300 leading-relaxed">{activeDecision.summary}</p>
          </div>
        )}
      </section>

      {/* 2. ACTIVE TEMPORARY EFFECTS & COMMITMENTS */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Clock className="w-4 h-4 text-sky-400" />
              <span>Active Commitments & Temporary Effects ({totalCommitments})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Ongoing apparatus loans, dealer supply-chain modifiers, equipment co-op bonuses, and deferred recalls.
            </p>
          </div>
        </div>

        {totalCommitments === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-500">
            No active temporary effects or apparatus loans right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Loaned Apparatus Cards */}
            {loanedUnits.map((u) => (
              <div
                key={`loan-${u.id}`}
                className="bg-indigo-950/35 border border-indigo-500/45 rounded-xl p-3.5 flex items-start justify-between gap-2"
              >
                <div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-extrabold uppercase">
                    Mutual Aid Loan
                  </span>
                  <div className="font-extrabold text-white mt-1">
                    {u.callsign} Loaned to {u.loanedTo || 'Neighboring Town'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Unavailable for Northbridge calls; home bay reserved until return.
                  </div>
                </div>
                <span className="font-mono font-extrabold text-amber-300 shrink-0">
                  {u.loanMonths}m left
                </span>
              </div>
            ))}

            {/* Temporary Modifiers */}
            {activeEffects.map((eff) => {
              const isNegative = eff.type === 'supply-crunch' || eff.type === 'recall-risk';
              const isPositive = eff.type === 'coop-iso' || eff.type === 'supply-retainer';
              return (
                <div
                  key={eff.id}
                  className={`rounded-xl border p-3.5 flex items-start justify-between gap-2 ${
                    isNegative
                      ? 'bg-rose-950/30 border-rose-500/45'
                      : isPositive
                      ? 'bg-emerald-950/25 border-emerald-500/40'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold uppercase ${
                        isNegative
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {eff.type === 'supply-crunch'
                        ? 'Supply Crunch'
                        : eff.type === 'supply-retainer'
                        ? 'Price Lock'
                        : eff.type === 'coop-iso'
                        ? 'Equipment Co-Op'
                        : 'Deferred Recall'}
                    </span>
                    <div className="font-extrabold text-white mt-1">{eff.label}</div>
                    {eff.detail && <div className="text-[11px] text-slate-400 mt-0.5">{eff.detail}</div>}
                  </div>
                  <span className="font-mono font-extrabold text-amber-300 shrink-0">
                    {eff.monthsLeft}m left
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. DECISION HISTORY LEDGER */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Icons.Landmark className="w-4 h-4 text-amber-400" />
            <span>Chief's Decision History Ledger ({decisionHistory.length})</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Chronological record of executive decisions and their operational or financial outcomes.
          </p>
        </div>

        {decisionHistory.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-500">
            No Chief Decisions have been resolved yet.
          </div>
        ) : (
          <div className="space-y-2 text-xs max-h-96 overflow-y-auto pr-1">
            {decisionHistory.map((item) => (
              <div
                key={item.id}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-300">{item.monthLabel}</span>
                    <span className="font-extrabold text-white">{item.title}</span>
                    {item.townName && <span className="text-[11px] text-sky-300">({item.townName})</span>}
                  </div>
                  <div className="text-slate-300">
                    <span className="text-slate-400">Choice: </span>
                    <strong className="text-slate-100">{item.choiceLabel}</strong>
                  </div>
                </div>
                <div className="text-[11px] font-semibold text-emerald-300 sm:text-right shrink-0">
                  {item.outcome}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
}

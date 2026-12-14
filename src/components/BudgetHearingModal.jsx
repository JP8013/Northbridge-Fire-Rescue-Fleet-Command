import React from 'react';
import { Icons } from './Icons.jsx';
import { fmtMoney, fmtShortMoney } from '../utils/format.js';
import {
  ALLOCATION_SPLITS,
  COUNCIL_MEMBERS,
  REQUEST_TIERS,
  computeBudgetAllocation,
  getAdjustedStancesForTier,
  getStanceMeta
} from '../utils/budgetHearing.js';

export default function BudgetHearingModal({
  hearing,
  isOpen,
  annualCapitalBudget,
  annualOperatingBudget,
  leases,
  onUpdateHearing,
  onAnswerQuestion,
  onNextQuestion,
  onCallVote,
  onFinalizeHearing,
  onMinimize
}) {
  if (!isOpen || !hearing) return null;

  const {
    fiscalYear,
    phase,
    questionIndex,
    stances,
    qaLog = [],
    selectedTierId,
    selectedSplitId,
    voteResult,
    questions = [],
    reportCard = {}
  } = hearing;

  const annualLeaseTotal = leases.reduce((s, l) => s + (l.annualPayment || 0), 0);
  const displayStances =
    phase === 'proposal' ? getAdjustedStancesForTier(stances, selectedTierId) : stances;

  const currentQ = questions[questionIndex] || null;
  const currentAnswer = qaLog[questionIndex] || null;

  const proposedAlloc = computeBudgetAllocation({
    annualCapitalBudget,
    annualOperatingBudget,
    tierId: selectedTierId,
    splitId: selectedSplitId,
    isCompromise: false
  });
  const compromiseAlloc = computeBudgetAllocation({
    annualCapitalBudget,
    annualOperatingBudget,
    tierId: selectedTierId,
    splitId: selectedSplitId,
    isCompromise: true
  });

  const expectedYesCount = COUNCIL_MEMBERS.filter((m) => (displayStances[m.id] ?? 0) >= 1).length;
  const swingCount = COUNCIL_MEMBERS.filter((m) => (displayStances[m.id] ?? 0) === 0).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-amber-500/50 rounded-2xl w-full max-w-3xl max-h-[93vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-slate-800 via-slate-800 to-amber-950/50 border-b border-slate-700 flex items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300">
                Northbridge Town Hall • FY {fiscalYear}
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                {phase === 'review'
                  ? 'Step 1 of 4: Year in Review'
                  : phase === 'qa'
                  ? `Step 2 of 4: Council Q&A (${Math.min(questionIndex + 1, questions.length)}/${questions.length})`
                  : phase === 'proposal'
                  ? 'Step 3 of 4: Budget Proposal'
                  : 'Step 4 of 4: Roll-Call Result'}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2 mt-1">
              <Icons.Landmark className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Annual Town Council Budget Hearing</span>
            </h2>
          </div>

          {phase !== 'result' && (
            <button
              type="button"
              onClick={onMinimize}
              className="px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer shrink-0 transition"
            >
              Inspect Fleet First
            </button>
          )}
        </div>

        {/* Persistent 5-Seat Northbridge Town Council Bar */}
        <div className="px-4 py-3 bg-slate-950/90 border-b border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-extrabold uppercase tracking-wider text-slate-400">
              5-Seat Town Council {phase === 'proposal' ? '(Adjusted for Selected Ask)' : '(Live Stance)'}
            </span>
            {phase === 'result' && voteResult ? (
              <span
                className={`font-extrabold ${
                  voteResult.unanimous
                    ? 'text-emerald-300'
                    : voteResult.passed
                    ? 'text-sky-300'
                    : 'text-rose-300'
                }`}
              >
                Final Tally: {voteResult.yesCount} Aye – {voteResult.noCount} Nay
              </span>
            ) : (
              <span className="text-slate-300 font-semibold">
                <strong className="text-emerald-400">{expectedYesCount}</strong> Leaning Yes •{' '}
                <strong className="text-amber-300">{swingCount}</strong> Undecided (Need 3 Votes)
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {COUNCIL_MEMBERS.map((member) => {
              const score = displayStances[member.id] ?? 0;
              const meta = getStanceMeta(score);
              const castVote =
                phase === 'result' && voteResult
                  ? voteResult.votes.find((v) => v.id === member.id)
                  : null;

              return (
                <div
                  key={member.id}
                  className={`rounded-xl border p-2 transition ${
                    castVote
                      ? castVote.votedYes
                        ? 'bg-emerald-950/45 border-emerald-500/60'
                        : 'bg-rose-950/45 border-rose-500/60'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="text-[11px] font-extrabold text-white truncate">{member.name.split(' ')[1]}</div>
                  <div className="text-[9px] text-slate-400 truncate">{member.title}</div>
                  <div className="mt-1.5">
                    {castVote ? (
                      <span
                        className={`inline-block text-[10px] px-1.5 py-0.5 rounded font-black uppercase ${
                          castVote.votedYes
                            ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                            : 'bg-rose-500/25 text-rose-300 border border-rose-400/50'
                        }`}
                      >
                        {castVote.votedYes ? '✓ AYE' : '✕ NAY'}
                      </span>
                    ) : (
                      <span
                        className={`inline-block text-[10px] px-1.5 py-0.5 rounded border font-bold ${meta.bg} ${meta.color}`}
                      >
                        {meta.label}
                        {phase === 'proposal' ? ` (${meta.prob}%)` : ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Phase Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {/* PHASE 1: YEAR-IN-REVIEW REPORT CARD */}
          {phase === 'review' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  FY {fiscalYear - 1} Department Performance Report Card
                </h3>
                <p className="text-slate-400 mt-0.5">
                  Town Council reviewed Northbridge Fire-Rescue’s past 12 months to form their initial stances above. Answer 3 questions from the dais to win undecided votes before pitching your FY {fiscalYear} budget.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Annual Call Volume</span>
                  <span className="text-base font-extrabold text-white">
                    {(reportCard.totalCalls || 0).toLocaleString()} Runs
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {reportCard.majorIncidentsFought || 0} Major Incidents ({reportCard.majorIncidentsShortfall || 0} shortfalls)
                  </span>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">ISO PPC Rating</span>
                  <span className="text-base font-extrabold text-amber-300">
                    Class {reportCard.isoClass} ({reportCard.isoPoints}/100)
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    Started year: Class {reportCard.startingIsoClass || reportCard.isoClass}
                  </span>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Fleet Condition</span>
                  <span className="text-base font-extrabold text-sky-300">{reportCard.avgCond}% Avg</span>
                  <span className="text-[10px] text-slate-400 block">
                    {reportCard.breakdownsCount || 0} breakdowns • {reportCard.deliveriesCount || 0} delivered
                  </span>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Council Approval</span>
                  <span className="text-base font-extrabold text-emerald-400">{reportCard.councilApproval}%</span>
                  <span className="text-[10px] text-slate-400 block">
                    {reportCard.coverageGapsCount > 0
                      ? `${reportCard.coverageGapsCount} active coverage gap(s)`
                      : 'Zero active coverage gaps'}
                  </span>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Current Balances</span>
                  <span className="text-sm font-mono font-extrabold text-white block">
                    {fmtShortMoney(reportCard.capitalFund)} Cap
                  </span>
                  <span className="text-[11px] font-mono text-sky-300">
                    {fmtShortMoney(reportCard.operatingFund)} Op
                  </span>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Annual Leases Due</span>
                  <span className="text-base font-mono font-extrabold text-amber-300">
                    {fmtShortMoney(annualLeaseTotal)}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    Deducted from Capital upon approval
                  </span>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <div className="text-[11px] font-extrabold text-slate-200">Council Member Priorities</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-400">
                  {COUNCIL_MEMBERS.map((m) => (
                    <div key={m.id}>
                      <strong className="text-slate-200">{m.name}</strong> ({m.title}): {m.focus}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PHASE 2: 3-ROUND COUNCIL Q&A */}
          {phase === 'qa' && currentQ && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-amber-300 uppercase tracking-wider">
                    Question {questionIndex + 1} of {questions.length} • {currentQ.councilorName} ({currentQ.councilorTitle})
                  </span>
                </div>
                <p className="text-sm text-white font-semibold leading-relaxed">
                  “{currentQ.prompt}”
                </p>
              </div>

              {!currentAnswer ? (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold text-slate-400">Choose your testimony before Town Council:</div>
                  {currentQ.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onAnswerQuestion(opt)}
                      className="w-full text-left p-3.5 rounded-xl bg-slate-950 hover:bg-slate-800/90 border border-slate-700 hover:border-amber-400/70 transition cursor-pointer space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-white">{opt.label}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-amber-300 font-bold">
                          {opt.preview}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{opt.detail}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bg-emerald-950/30 border border-emerald-500/45 rounded-xl p-4 space-y-2.5">
                  <div className="text-[11px] font-bold text-emerald-300 uppercase">
                    Your Answer: {currentAnswer.optionLabel}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    {currentAnswer.reaction}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {Object.entries(currentAnswer.shifts || {}).map(([cid, delta]) => {
                      const mem = COUNCIL_MEMBERS.find((m) => m.id === cid);
                      if (!mem || !delta) return null;
                      return (
                        <span
                          key={cid}
                          className={`text-[10px] px-2 py-0.5 rounded font-extrabold border ${
                            delta > 0
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          }`}
                        >
                          {mem.name.split(' ')[1]} {delta > 0 ? `+${delta}` : delta}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PHASE 3: BUDGET PROPOSAL (REQUEST TIER + CAPITAL/OPERATING SPLIT) */}
          {phase === 'proposal' && (
            <div className="space-y-4">
              {/* Step A: Request Tier */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-white">
                  1. Choose Your FY {fiscalYear} Funding Request Tier
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {REQUEST_TIERS.map((tier) => {
                    const isSelected = selectedTierId === tier.id;
                    const tierAlloc = computeBudgetAllocation({
                      annualCapitalBudget,
                      annualOperatingBudget,
                      tierId: tier.id,
                      splitId: selectedSplitId,
                      isCompromise: false
                    });
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onUpdateHearing({ selectedTierId: tier.id })}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'bg-amber-950/45 border-amber-400 text-white shadow'
                            : 'bg-slate-950 hover:bg-slate-800/80 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-extrabold">{tier.label}</div>
                          <p className="text-[10px] text-slate-400 mt-1 leading-snug">{tier.desc}</p>
                        </div>
                        <div className="pt-1.5 border-t border-slate-800/80 font-mono text-[11px] font-extrabold text-emerald-400">
                          {fmtMoney(tierAlloc.totalAward)} Total
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step B: Capital vs Operating Split */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-white">
                  2. Choose Capital vs. Operating Fund Split
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ALLOCATION_SPLITS.map((sp) => {
                    const isSelected = selectedSplitId === sp.id;
                    const spAlloc = computeBudgetAllocation({
                      annualCapitalBudget,
                      annualOperatingBudget,
                      tierId: selectedTierId,
                      splitId: sp.id,
                      isCompromise: false
                    });
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateHearing({ selectedSplitId: sp.id })}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition space-y-1.5 ${
                          isSelected
                            ? 'bg-sky-950/45 border-sky-400 text-white shadow'
                            : 'bg-slate-950 hover:bg-slate-800/80 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{sp.label}</div>
                        <p className="text-[10px] text-slate-400 leading-snug">{sp.desc}</p>
                        <div className="pt-1 text-[10px] font-mono flex justify-between border-t border-slate-800/80">
                          <span className="text-emerald-400 font-bold">{fmtShortMoney(spAlloc.capitalAward)} Cap</span>
                          <span className="text-sky-300 font-bold">{fmtShortMoney(spAlloc.operatingAward)} Op</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Outcome Breakdown Preview */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-white">Proposed FY {fiscalYear} Appropriation</span>
                  <span className="text-[11px] text-slate-400">
                    Needs <strong className="text-white">3 of 5</strong> Aye votes to pass
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="bg-emerald-950/25 border border-emerald-500/35 rounded-lg p-2.5 space-y-1">
                    <div className="font-extrabold text-emerald-300">If Passed (3–2 or 4–1)</div>
                    <div>
                      Capital: <strong className="font-mono text-white">+{fmtMoney(proposedAlloc.capitalAward)}</strong>
                      {annualLeaseTotal > 0 && (
                        <span className="text-amber-300"> (net {fmtMoney(proposedAlloc.capitalAward - annualLeaseTotal)} after leases)</span>
                      )}
                    </div>
                    <div>
                      Operating: <strong className="font-mono text-white">+{fmtMoney(proposedAlloc.operatingAward)}</strong>
                    </div>
                    {proposedAlloc.permanentCapRaise > 0 && (
                      <div className="text-emerald-300 font-bold">
                        + Permanent +{fmtShortMoney(proposedAlloc.permanentCapRaise)}/yr Capital Base!
                      </div>
                    )}
                    <div className="text-[10px] text-emerald-200/80">
                      5–0 Unanimous Bonus: +$50k extra Capital & +4% Approval!
                    </div>
                  </div>

                  <div className="bg-rose-950/25 border border-rose-500/35 rounded-lg p-2.5 space-y-1">
                    <div className="font-extrabold text-rose-300">If Rejected (2–3 or worse)</div>
                    <div>
                      90% Compromise Capital: <strong className="font-mono text-white">+{fmtMoney(compromiseAlloc.capitalAward)}</strong>
                    </div>
                    <div>
                      90% Compromise Operating: <strong className="font-mono text-white">+{fmtMoney(compromiseAlloc.operatingAward)}</strong>
                    </div>
                    <div className="text-rose-200/90">No permanent raise • -4% Council Approval</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PHASE 4: ROLL-CALL VOTE RESULT */}
          {phase === 'result' && voteResult && (
            <div className="space-y-4">
              <div
                className={`rounded-xl border p-4 space-y-1.5 ${
                  voteResult.unanimous
                    ? 'bg-emerald-950/45 border-emerald-400/70'
                    : voteResult.passed
                    ? 'bg-sky-950/45 border-sky-400/60'
                    : 'bg-rose-950/45 border-rose-500/60'
                }`}
              >
                <div className="text-base font-black text-white">
                  {voteResult.unanimous
                    ? `5–0 UNANIMOUS APPROVAL — FY ${fiscalYear} BUDGET PASSED!`
                    : voteResult.passed
                    ? `${voteResult.yesCount}–${voteResult.noCount} MAJORITY — FY ${fiscalYear} BUDGET PASSED!`
                    : `${voteResult.yesCount}–${voteResult.noCount} REJECTED — 90% COMPROMISE ENACTED`}
                </div>
                <p className="text-xs text-slate-200">{voteResult.summary}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {voteResult.votes.map((v) => (
                  <div
                    key={v.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-extrabold text-white">{v.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {v.title} — “{v.quote}”
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-black shrink-0 ${
                        v.votedYes
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      }`}
                    >
                      {v.votedYes ? 'AYE' : 'NAY'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Capital Fund Appropriation</span>
                  <span className="font-mono font-extrabold text-emerald-400">
                    +{fmtMoney(voteResult.capitalAward)}
                    {voteResult.unanimousBonusCapital > 0 && ' (incl. $50k 5–0 bonus)'}
                  </span>
                </div>
                {annualLeaseTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Annual Apparatus Leases Paid Today</span>
                    <span className="font-mono font-bold text-amber-300">-{fmtMoney(annualLeaseTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Operating Fund Appropriation</span>
                  <span className="font-mono font-extrabold text-sky-400">+{fmtMoney(voteResult.operatingAward)}</span>
                </div>
                {voteResult.permanentCapRaise > 0 && (
                  <div className="flex justify-between text-emerald-300 font-bold">
                    <span>Permanent Annual Capital Base Increase</span>
                    <span className="font-mono">+{fmtMoney(voteResult.permanentCapRaise)}/yr</span>
                  </div>
                )}
                <div className="flex justify-between pt-1.5 border-t border-slate-800">
                  <span className="text-slate-400">Council Approval Change</span>
                  <span
                    className={`font-mono font-extrabold ${
                      voteResult.approvalDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {voteResult.approvalDelta >= 0 ? `+${voteResult.approvalDelta}%` : `${voteResult.approvalDelta}%`}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-4 py-3 bg-slate-800/80 border-t border-slate-700 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-400">
            {phase === 'review' && 'FY budget deposit & lease payments apply once Council votes.'}
            {phase === 'qa' && !currentAnswer && 'Select a response above to address the Councilor.'}
            {phase === 'qa' && currentAnswer && 'Stances updated — proceed when ready.'}
            {phase === 'proposal' && 'Higher asks yield more funds but stiffen Finance & Moderator votes.'}
            {phase === 'result' && `FY ${fiscalYear} funding is ready to deposit.`}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {phase === 'review' && (
              <button
                type="button"
                onClick={() => onUpdateHearing({ phase: 'qa', questionIndex: 0 })}
                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold shadow-lg cursor-pointer transition"
              >
                Begin Council Q&A (3 Questions) →
              </button>
            )}

            {phase === 'qa' && currentAnswer && (
              <button
                type="button"
                onClick={onNextQuestion}
                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold shadow-lg cursor-pointer transition"
              >
                {questionIndex + 1 < questions.length
                  ? `Next Question (${questionIndex + 2}/${questions.length}) →`
                  : 'Proceed to Budget Proposal →'}
              </button>
            )}

            {phase === 'proposal' && (
              <button
                type="button"
                onClick={onCallVote}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg cursor-pointer transition"
              >
                Call Roll-Call Vote →
              </button>
            )}

            {phase === 'result' && (
              <button
                type="button"
                onClick={onFinalizeHearing}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg cursor-pointer transition"
              >
                Enact FY {fiscalYear} Budget & Continue
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

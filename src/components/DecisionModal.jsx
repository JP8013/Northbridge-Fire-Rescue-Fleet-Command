import React, { useEffect, useState } from 'react';
import { Icons } from './Icons.jsx';
import { fmtMoney, fmtShortMoney } from '../utils/format.js';

export default function DecisionModal({
  decision,
  isOpen,
  fleet,
  capitalFund,
  operatingFund,
  onResolve,
  onMinimize
}) {
  const [selectedReserveId, setSelectedReserveId] = useState('');

  const activeReserves = fleet.filter((u) => u.status === 'Active' && u.role === 'Reserve');

  useEffect(() => {
    if (!decision) return;
    if (decision.id === 'mutual-aid-loan') {
      const preferred =
        activeReserves.find((u) => u.id === decision.targetUnitId) || activeReserves[0];
      setSelectedReserveId(preferred?.id || '');
    } else {
      setSelectedReserveId('');
    }
  }, [decision?.uid]);

  if (!decision || !isOpen) return null;

  const isOptionDisabled = (opt) => {
    if (opt.costFund === 'operating' && operatingFund < opt.costAmount) {
      return `Insufficient Operating Fund (Need ${fmtMoney(opt.costAmount)})`;
    }
    if (opt.costFund === 'capital' && capitalFund < opt.costAmount) {
      return `Insufficient Capital Fund (Need ${fmtMoney(opt.costAmount)})`;
    }
    if (opt.requiresFullQualification && !opt.qualified) {
      return 'Requires Premium PM or ≥ 72% avg frontline condition';
    }
    if (decision.id === 'mutual-aid-loan' && opt.id === 'loan' && activeReserves.length === 0) {
      return 'No Active Reserve unit available to loan';
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-amber-500/50 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-slate-800 to-slate-900 border-b border-slate-700 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                Chief's Desk • {decision.monthLabel}
              </span>
              <span className="text-[10px] font-bold text-slate-400">{decision.category}</span>
            </div>
            <h3 className="text-base font-extrabold text-white mt-1.5 flex items-center gap-2">
              <Icons.Clipboard className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{decision.title}</span>
            </h3>
          </div>
          <button
            onClick={onMinimize}
            title="Minimize to Chief's Desk to review fleet first"
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Context Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {decision.townName && (
                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px] font-bold">
                  {decision.townName}
                </span>
              )}
              {decision.targetCallsign && (
                <span className="px-2 py-0.5 rounded bg-red-500/15 border border-red-500/30 text-red-200 text-[11px] font-bold">
                  Unit: {decision.targetCallsign}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-slate-400">
                Cap: <strong className="text-emerald-400">{fmtShortMoney(capitalFund)}</strong>
              </span>
              <span className="text-slate-400">
                Op: <strong className="text-sky-400">{fmtShortMoney(operatingFund)}</strong>
              </span>
            </div>
          </div>

          {/* Scenario Narrative */}
          <p className="text-sm text-slate-200 leading-relaxed">{decision.summary}</p>

          {/* Optional Active Reserve Picker for Mutual Aid Reserve Loan */}
          {decision.id === 'mutual-aid-loan' && activeReserves.length > 0 && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-300">
                Select Active Reserve to Loan (3 Months)
              </label>
              <select
                value={
                  activeReserves.some((u) => u.id === selectedReserveId)
                    ? selectedReserveId
                    : activeReserves[0].id
                }
                onChange={(e) => setSelectedReserveId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
              >
                {activeReserves.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.callsign} — {u.year} {u.brand} {u.model} ({Math.round(u.condition)}% cond)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Decision Options */}
          <div className="space-y-2.5 pt-1">
            {decision.options.map((opt, idx) => {
              const disabledReason = isOptionDisabled(opt);
              const isPrimary = idx === 0;
              return (
                <button
                  key={opt.id}
                  disabled={Boolean(disabledReason)}
                  onClick={() =>
                    onResolve(opt.id, {
                      selectedReserveId: selectedReserveId || activeReserves[0]?.id
                    })
                  }
                  className={`w-full text-left rounded-xl border p-3.5 transition space-y-1.5 ${
                    disabledReason
                      ? 'bg-slate-950/60 border-slate-800 opacity-60 cursor-not-allowed'
                      : isPrimary
                      ? 'bg-slate-950 hover:bg-amber-950/35 border-amber-500/50 hover:border-amber-400 cursor-pointer'
                      : 'bg-slate-950 hover:bg-slate-800/90 border-slate-700 hover:border-slate-500 cursor-pointer'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white">
                      Option {String.fromCharCode(65 + idx)}: {opt.label}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        disabledReason
                          ? 'bg-rose-500/20 text-rose-300'
                          : isPrimary
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {disabledReason || opt.effectsText}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{opt.detail}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-800/90 border-t border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400">Resolve before advancing to the next month.</span>
          <button
            onClick={onMinimize}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold cursor-pointer transition"
          >
            Review Fleet First (Minimize)
          </button>
        </div>
      </div>
    </div>
  );
}

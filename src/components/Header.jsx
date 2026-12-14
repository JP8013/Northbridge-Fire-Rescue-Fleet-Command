import React from 'react';
import { Icons } from './Icons.jsx';
import { fmtShortMoney } from '../utils/format.js';

export default function Header({
  currentMonthName,
  currentYear,
  capitalFund,
  operatingFund,
  isoClass,
  lastSavedAt,
  activeTab,
  buildQueueLength,
  pendingRepairCount = 0,
  hasPendingDecision,
  hasPendingBudgetHearing,
  unreadTrophyCount = 0,
  activeDeskCount,
  onSelectTab,
  onOpenSave,
  onOpenLivery,
  onAdvanceMonth,
  onFastForward
}) {
  const hasBlockingAction = hasPendingBudgetHearing || hasPendingDecision;
  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand Title */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 to-rose-800 flex items-center justify-center shadow-md border border-red-400/30">
            <Icons.Flame className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white leading-tight">
              Northbridge Fire-Rescue
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">
              Fleet Command • <span className="text-amber-300 font-bold">{currentMonthName} {currentYear}</span>
            </p>
          </div>
        </div>

        {/* Financial & ISO Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
            <span className="text-[10px] text-slate-400 block leading-none">Capital Fund</span>
            <span className={`font-mono font-bold ${capitalFund < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {fmtShortMoney(capitalFund)}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
            <span className="text-[10px] text-slate-400 block leading-none">Operating</span>
            <span className={`font-mono font-bold ${operatingFund < 0 ? 'text-rose-400' : 'text-sky-400'}`}>
              {fmtShortMoney(operatingFund)}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
            <span className="text-[10px] text-slate-400 block leading-none">ISO PPC</span>
            <span className="font-mono font-bold text-amber-300">Class {isoClass}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSave}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer transition"
          >
            <Icons.Save className="w-4 h-4 text-emerald-400" />
            <span>Save</span>
            {lastSavedAt && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
          </button>
          <button
            onClick={onOpenLivery}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer transition"
          >
            <Icons.Palette className="w-4 h-4 text-rose-400" />
            <span>Livery</span>
          </button>
          <button
            onClick={onAdvanceMonth}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold text-white shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 ${
              hasBlockingAction
                ? 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-amber-900/40'
                : 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 shadow-red-900/40'
            }`}
          >
            <span>
              {hasPendingBudgetHearing
                ? 'Budget Hearing'
                : hasPendingDecision
                ? 'Decision Pending'
                : 'Next Month'}
            </span>
            {hasPendingBudgetHearing ? (
              <Icons.Landmark className="w-4 h-4" />
            ) : hasPendingDecision ? (
              <Icons.Clipboard className="w-4 h-4" />
            ) : (
              <Icons.FastForward className="w-4 h-4" />
            )}
          </button>
          {!hasBlockingAction && (
            <button
              onClick={onFastForward}
              title="Fast-forward up to 6 months, auto-stopping on any Budget Hearing, Chief's Desk Decision, Major Incident, Delivery, Grant, or Breakdown"
              className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-extrabold text-amber-300 flex items-center gap-1 cursor-pointer transition active:scale-95"
            >
              <span>Skip</span>
              <Icons.FastForward className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 flex gap-1 border-t border-slate-800/80 overflow-x-auto">
        {[
          { id: 'stations', label: 'Stations & Fleet', icon: Icons.Building, isStations: true },
          { id: 'procurement', label: `Procurement & Used (${buildQueueLength})`, icon: Icons.ShoppingCart },
          { id: 'finance', label: 'Town Hall & Budget', icon: Icons.Landmark, isFinance: true },
          { id: 'desk', label: "Chief's Desk", icon: Icons.Clipboard, isDesk: true }
        ].map((tab) => {
          const TabIcon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap cursor-pointer transition ${
                active
                  ? 'border-red-500 text-white bg-slate-800/40'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <TabIcon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.isStations && pendingRepairCount > 0 && (
                <span
                  title={`${pendingRepairCount} apparatus awaiting triage in The Yard's Pending Repair Queue`}
                  className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none bg-rose-500 text-white"
                >
                  {pendingRepairCount}
                </span>
              )}
              {tab.isFinance && hasPendingBudgetHearing && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none bg-amber-500 text-slate-950">
                  !
                </span>
              )}
              {tab.isDesk && (hasPendingDecision || unreadTrophyCount > 0 || activeDeskCount > 0) && (
                <span
                  className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                    hasPendingDecision
                      ? 'bg-amber-500 text-slate-950'
                      : unreadTrophyCount > 0
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                  }`}
                >
                  {hasPendingDecision ? '!' : unreadTrophyCount > 0 ? `★${unreadTrophyCount}` : activeDeskCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}

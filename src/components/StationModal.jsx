import React from 'react';
import { Icons } from './Icons.jsx';
import { STATION_PROJECTS } from '../data/stations.js';
import { fmtMoney, fmtShortMoney } from '../utils/format.js';
import { getUsableBays } from '../utils/fleet.js';

export default function StationModal({
  station,
  fleet,
  buildQueue,
  authMap,
  onClose,
  onOpenTownHall,
  onStartProject,
  onMoveUnitToReserveLot
}) {
  if (!station) return null;

  const unitsHere = fleet.filter((u) => u.stationId === station.id);
  const queuedHere = buildQueue.filter((b) => b.stationId === station.id);
  const usableBays = getUsableBays(station);
  const projectIds = station.isReserveLot
    ? ['expand-lot']
    : ['upgrade-aerial', 'add-standard', 'add-aerial'];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Icons.Building className="w-4 h-4 text-amber-400" />
              <span>{station.name}</span>
            </h3>
            <p className="text-[11px] text-slate-400">{station.district}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {/* Facility Capacity Strip */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <span className="text-[10px] uppercase text-slate-400 font-bold block">
                {station.isReserveLot ? 'Total Spaces' : 'Total Bays'}
              </span>
              <span className="text-sm font-extrabold text-white">
                {station.bays} / {station.maxBays} Max
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <span className="text-[10px] uppercase text-slate-400 font-bold block">Aerial-Sized Bays</span>
              <span className="text-sm font-extrabold text-amber-300">
                {station.isReserveLot ? 'All Open' : station.aerialBays}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <span className="text-[10px] uppercase text-slate-400 font-bold block">Currently Used</span>
              <span className="text-sm font-extrabold text-sky-400">
                {unitsHere.length + queuedHere.length} / {usableBays} Open
              </span>
            </div>
          </div>

          {/* Active Construction Banner */}
          {station.construction && (
            <div className="bg-sky-950/60 border border-sky-500/50 rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sky-200">
                <Icons.Wrench className="w-4 h-4 text-sky-400 shrink-0" />
                <div>
                  <div className="font-extrabold">Under Construction: {station.construction.label}</div>
                  <div className="text-[11px] text-sky-300/80">
                    {station.construction.disruptedBays > 0
                      ? `${station.construction.disruptedBays} bay temporarily closed until completion.`
                      : 'No existing bay disruption.'}
                  </div>
                </div>
              </div>
              <span className="font-mono font-extrabold text-amber-300 shrink-0">
                {station.construction.monthsRemaining}m left
              </span>
            </div>
          )}

          {/* Town-Authorized Capital Projects */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[11px] uppercase tracking-wider font-extrabold text-slate-400">
                Bay Upgrades & Expansions
              </h4>
              <button
                onClick={onOpenTownHall}
                className="text-[11px] font-bold text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Need Authorization? Open Town Hall →
              </button>
            </div>

            <div className="space-y-2.5">
              {projectIds.map((pid) => {
                const proj = STATION_PROJECTS[pid];
                const auth = authMap[pid];
                const atLimit =
                  pid === 'upgrade-aerial'
                    ? station.aerialBays >= station.bays
                    : station.bays >= station.maxBays;
                const needsBayCleared =
                  proj.disruptedBays > 0 &&
                  unitsHere.length + queuedHere.length > station.bays - proj.disruptedBays;

                return (
                  <div
                    key={pid}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      auth
                        ? 'bg-slate-950 border-amber-500/50'
                        : 'bg-slate-950/70 border-slate-800 opacity-80'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-white">{proj.label}</span>
                          {auth ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                              Authorized
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] font-bold">
                              Requires Town Hall Approval
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{proj.desc}</p>
                        {auth && (
                          <p className="text-[10px] text-amber-300 font-semibold mt-1">{auth.label}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-extrabold text-emerald-400">{fmtMoney(proj.cost)}</div>
                        <div className="text-[10px] text-slate-400">{proj.months} Months</div>
                      </div>
                    </div>

                    {needsBayCleared && auth && !atLimit && (
                      <div className="bg-amber-950/40 border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-200 flex items-center gap-1.5">
                        <Icons.Alert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Move 1 truck to the Reserve Lot below to open a stall for this upgrade.</span>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        onClick={() => onStartProject(station.id, pid)}
                        disabled={!auth || Boolean(station.construction) || atLimit || needsBayCleared}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-extrabold cursor-pointer transition"
                      >
                        {atLimit
                          ? 'Already at Max'
                          : station.construction
                          ? 'Construction Active'
                          : needsBayCleared
                          ? 'Clear 1 Bay First'
                          : auth
                          ? `Start Build (${fmtShortMoney(proj.cost)} Cap)`
                          : 'Town Approval Required'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stationed Apparatus (Quick Relocate to Reserve Lot) */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h4 className="text-[11px] uppercase tracking-wider font-extrabold text-slate-400">
              Apparatus Assigned Here ({unitsHere.length})
            </h4>
            {unitsHere.length === 0 ? (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-500">
                No apparatus currently parked here.
              </div>
            ) : (
              <div className="space-y-1.5">
                {unitsHere.map((u) => (
                  <div
                    key={u.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-extrabold text-white">{u.callsign}</span>
                      <span className="text-slate-400 ml-2">
                        {u.year} {u.brand} {u.model} ({u.role})
                      </span>
                    </div>
                    {!station.isReserveLot && (
                      <button
                        onClick={() => onMoveUnitToReserveLot(u.id)}
                        disabled={u.status === 'On Loan'}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-600 disabled:bg-slate-900 disabled:text-slate-500 border border-slate-600 disabled:border-slate-800 text-[11px] font-bold text-slate-100 cursor-pointer transition"
                      >
                        {u.status === 'On Loan' ? `On Loan (${u.loanMonths}m)` : 'Move to Reserve Lot'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

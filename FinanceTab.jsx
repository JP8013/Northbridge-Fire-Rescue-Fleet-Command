import React from 'react';
import { Icons } from './Icons.jsx';
import { STATION_PROJECTS } from '../data/stations.js';
import { fmtMoney, fmtShortMoney } from '../utils/format.js';

export default function FinanceTab({
  monthIndex,
  currentYear,
  stations,
  directives,
  approvedPermits,
  permitPitchedThisYear,
  permitStationId,
  setPermitStationId,
  permitProjectType,
  setPermitProjectType,
  councilApproval,
  annualCapitalBudget,
  annualOperatingBudget,
  pmLevel,
  setPmLevel,
  bondPitchedThisYear,
  leases,
  grants,
  eligibleGrantUnits,
  grantUnitId,
  setGrantUnitId,
  analytics,
  getDirectiveProgressFor,
  onManageStation,
  onClaimDirective,
  onPetitionPermit,
  onPitchBond,
  onApplyGrant
}) {
  return (
    <div className="space-y-5">
      {/* Town Council Capital Directives */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Landmark className="w-4 h-4 text-amber-400" />
              <span>Town Council Capital Directives & Station Authorizations</span>
            </h2>
            <p className="text-xs text-slate-400">
              Station expansions and bay upgrades require Town approval. Complete Town Directives to unlock co-funding and permanent budget increases.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {directives
            .filter((d) => d.unlockMonth <= monthIndex)
            .map((d) => {
              const st = stations.find((s) => s.id === d.stationId);
              const prog = getDirectiveProgressFor(d);
              return (
                <div
                  key={d.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                    d.claimed
                      ? 'bg-emerald-950/20 border-emerald-500/30'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-white">{d.title}</h3>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                          d.claimed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : prog.canClaim
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {d.claimed ? 'Completed' : prog.canClaim ? 'Ready to Certify' : 'Authorized'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{d.summary}</p>
                    <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                      <span className={prog.bayReady ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {prog.bayReady ? '✓' : '○'} Facility: {st?.name.split('—')[0].trim()} ({d.targetBays} bays{d.targetAerialBays > 0 ? `, ${d.targetAerialBays} aerial` : ''})
                      </span>
                      {d.reqUnitType !== 'none' && (
                        <span className={prog.unitReady ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                          {prog.unitReady ? '✓' : '○'}{' '}
                          {d.reqUnitType === 'aerial'
                            ? 'Frontline Aerial assigned'
                            : d.reqUnitType === 'heavy-rescue'
                            ? 'Frontline Heavy Rescue assigned'
                            : d.reqUnitType === 'ambulance'
                            ? 'Frontline Medic assigned'
                            : '4 Active rigs assigned'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                    <span className="text-emerald-400 font-bold">
                      Reward: +{fmtShortMoney(d.rewardCapital)} Cap • +{fmtShortMoney(d.rewardOpAnnual)}/yr Op • +{d.rewardApproval}% Approval
                    </span>
                    {!d.claimed && (
                      <div className="flex items-center gap-1.5">
                        {!prog.bayReady && st && (
                          <button
                            onClick={() => onManageStation(st.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold cursor-pointer"
                          >
                            Manage {st.name.split('—')[0].trim()}
                          </button>
                        )}
                        <button
                          onClick={() => onClaimDirective(d.id)}
                          disabled={!prog.canClaim}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-extrabold cursor-pointer"
                        >
                          Certify & Claim
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
        </div>

        {/* Petition Town Council for Extra Expansion Permit */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-white">Petition Town Council for Zoning Expansion Permit</div>
              <div className="text-[11px] text-slate-400">
                Need an expansion outside an active directive? Pitch Council once per fiscal year (Approval odds: {Math.min(92, Math.max(30, councilApproval + 5))}%).
              </div>
            </div>
            {approvedPermits.length > 0 && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                {approvedPermits.length} Active Permit{approvedPermits.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={permitStationId}
              onChange={(e) => {
                const nextId = e.target.value;
                setPermitStationId(nextId);
                const target = stations.find((s) => s.id === nextId);
                if (target?.isReserveLot) setPermitProjectType('expand-lot');
                else if (permitProjectType === 'expand-lot') setPermitProjectType('add-standard');
              }}
              className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              {stations.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
            <select
              value={permitProjectType}
              onChange={(e) => setPermitProjectType(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white"
            >
              {stations.find((s) => s.id === permitStationId)?.isReserveLot ? (
                <option value="expand-lot">{STATION_PROJECTS['expand-lot'].label}</option>
              ) : (
                <>
                  <option value="upgrade-aerial">{STATION_PROJECTS['upgrade-aerial'].label}</option>
                  <option value="add-standard">{STATION_PROJECTS['add-standard'].label}</option>
                  <option value="add-aerial">{STATION_PROJECTS['add-aerial'].label}</option>
                </>
              )}
            </select>
            <button
              onClick={onPetitionPermit}
              disabled={permitPitchedThisYear}
              className={`py-2 px-3 rounded-xl font-extrabold cursor-pointer transition ${
                permitPitchedThisYear
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-sky-600 hover:bg-sky-500 text-white'
              }`}
            >
              {permitPitchedThisYear ? 'Petitioned This Year' : 'Request Permit'}
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Municipal Budget & Preventive Maintenance */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Icons.Dollar className="w-4 h-4 text-emerald-400" />
            <span>Municipal Budget & Maintenance</span>
          </h2>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-slate-400 block">Annual Capital Grant (Jan)</span>
              <span className="text-sm font-mono font-extrabold text-emerald-400">{fmtMoney(annualCapitalBudget)}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <span className="text-slate-400 block">Annual Operating Budget</span>
              <span className="text-sm font-mono font-extrabold text-sky-400">{fmtMoney(annualOperatingBudget)}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">Preventive Maintenance (PM) Program</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'minimal', label: 'Minimal', desc: 'Cheap, high wear' },
                { id: 'standard', label: 'Standard', desc: 'Balanced NFPA' },
                { id: 'premium', label: 'Premium', desc: 'Low breakdowns' }
              ].map((tier) => (
                <button
                  key={tier.id}
                  onClick={() => setPmLevel(tier.id)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                    pmLevel === tier.id
                      ? 'bg-sky-950/60 border-sky-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-xs font-extrabold">{tier.label}</div>
                  <div className="text-[10px] mt-0.5 opacity-80">{tier.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Capital Bond Referendum */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-white">Pitch $1.2M Capital Bond Referendum</div>
              <div className="text-[11px] text-slate-400">
                Requires Council & Voter support (Approval: {councilApproval}%). Once per fiscal year.
              </div>
            </div>
            <button
              onClick={onPitchBond}
              disabled={bondPitchedThisYear}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                bondPitchedThisYear
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {bondPitchedThisYear ? 'Pitched This Year' : 'Pitch Bond'}
            </button>
          </div>

          {/* Active Leases */}
          <div>
            <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">
              Active Apparatus Leases ({fmtMoney(analytics.annualLeaseTotal)}/yr)
            </h3>
            {leases.length === 0 ? (
              <p className="text-xs text-slate-500">No active municipal leases.</p>
            ) : (
              <div className="space-y-1.5">
                {leases.map((l) => (
                  <div key={l.id} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex justify-between text-xs">
                    <span className="text-slate-200">{l.label}</span>
                    <span className="font-mono text-amber-300">
                      {fmtMoney(l.annualPayment)}/yr ({l.yearsLeft}y)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FEMA AFG Grants & ISO PPC Breakdown */}
        <div className="space-y-5">
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Sparkles className="w-4 h-4 text-amber-400" />
              <span>FEMA AFG Vehicle Grants (90% Federal Share)</span>
            </h2>
            <p className="text-xs text-slate-400">
              Apparatus 14+ years old qualify for federal replacement grants (6-month review).
            </p>

            {eligibleGrantUnits.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                <select
                  value={
                    eligibleGrantUnits.some((u) => u.id === grantUnitId)
                      ? grantUnitId
                      : eligibleGrantUnits[0].id
                  }
                  onChange={(e) => setGrantUnitId(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {eligibleGrantUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.callsign} — {u.year} {u.brand} ({currentYear - u.year} yrs old)
                    </option>
                  ))}
                </select>
                <button
                  onClick={onApplyGrant}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-extrabold text-white cursor-pointer"
                >
                  Apply AFG
                </button>
              </div>
            ) : (
              <div className="text-xs text-slate-500 bg-slate-950 border border-slate-800 rounded-xl p-3">
                No unapplied rigs are 14+ years old right now.
              </div>
            )}

            {grants.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {grants.map((g) => (
                  <div key={g.id} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex justify-between items-center text-xs">
                    <div>
                      <div className="font-bold text-slate-200">{g.targetCallsign}</div>
                      <div className="text-[11px] text-slate-400">
                        Federal Share: {fmtShortMoney(g.federalShare)} • Odds: {g.chance}%
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        g.status === 'Awarded'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : g.status === 'Denied'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {g.status === 'Pending' ? `${g.monthsLeft}m left` : g.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Icons.Shield className="w-4 h-4 text-sky-400" />
              <span>ISO Public Protection Rating — Class {analytics.isoClass}</span>
            </h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-slate-400 block">Composite Score</span>
                <span className="font-mono font-extrabold text-amber-300 text-sm">
                  {analytics.isoPoints} / 100
                  {analytics.isoStandardizationBonus > 0 && (
                    <span className="ml-1.5 text-[10px] text-emerald-400 font-bold">
                      (+{analytics.isoStandardizationBonus} OEM)
                    </span>
                  )}
                  {analytics.isoCoopBonus > 0 && (
                    <span className="ml-1.5 text-[10px] text-sky-400 font-bold">
                      (+{analytics.isoCoopBonus} Co-Op)
                    </span>
                  )}
                </span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-slate-400 block">Reserve Engine Pool</span>
                <span className="font-mono font-extrabold text-white text-sm">{analytics.activeEngineReserves} Ready</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-slate-400 block">Coverage Gaps</span>
                <span className={`font-mono font-extrabold text-sm ${analytics.coverageGaps.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {analytics.coverageGaps.length} Active
                </span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-slate-400 block">Council Confidence</span>
                <span className="font-mono font-extrabold text-sky-400 text-sm">{councilApproval}%</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

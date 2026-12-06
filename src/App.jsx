import React, { useState, useMemo, useEffect } from 'react';

import { INITIAL_LOG_MESSAGE, MONTHS, SAVE_STORAGE_KEY } from './data/constants.js';
import { INITIAL_DIRECTIVES, INITIAL_STATIONS, STATION_PROJECTS } from './data/stations.js';
import { DEFAULT_LIVERY } from './data/liveries.js';
import { APPARATUS_MODELS } from './data/apparatus.js';
import { INITIAL_FLEET } from './data/initialFleet.js';

import { fmtMoney, fmtShortMoney, isAerial, isEngine, isHeavyRescue } from './utils/format.js';
import { generateMarketListings } from './utils/market.js';
import {
  checkStationCapacity,
  computeBuilderQuote,
  computeFleetAnalytics,
  getAuthorizedProjectsForStation,
  getDirectiveProgress,
  getNextAvailableCallsign,
  getOverhaulCost,
  getRefurbCost,
  getSalvageValue,
  getStationOccupancy,
  validatePurchaseAssignments
} from './utils/fleet.js';
import {
  computeOemStandardization,
  isFireApparatus,
  normalizeFireBrand
} from './utils/standardization.js';
import {
  INITIAL_STATION_CALL_STATS,
  estimateUnitRunsFallback,
  rollInitialIncidentCooldown
} from './utils/incidents.js';
import {
  buildCancelledDemoListing,
  rollInitialDecisionCooldown
} from './utils/decisions.js';
import { advanceMonthSimulation } from './utils/simulation.js';
import { decodeSaveCode, encodeSaveCode } from './utils/saveSystem.js';

import { Icons } from './components/Icons.jsx';
import Header from './components/Header.jsx';
import Toast from './components/Toast.jsx';
import StationsTab from './components/StationsTab.jsx';
import ProcurementTab from './components/ProcurementTab.jsx';
import FinanceTab from './components/FinanceTab.jsx';
import ChiefsDeskTab from './components/ChiefsDeskTab.jsx';
import StationModal from './components/StationModal.jsx';
import UnitModal from './components/UnitModal.jsx';
import LiveryModal from './components/LiveryModal.jsx';
import SaveModal from './components/SaveModal.jsx';
import DecisionModal from './components/DecisionModal.jsx';
import PurchaseAssignmentModal from './components/PurchaseAssignmentModal.jsx';

export default function App() {
  // Core Simulation State
  const [monthIndex, setMonthIndex] = useState(0); // 0 = Jan 2026
  const [capitalFund, setCapitalFund] = useState(1150000);
  const [operatingFund, setOperatingFund] = useState(340000);
  const [annualCapitalBudget] = useState(650000);
  const [annualOperatingBudget, setAnnualOperatingBudget] = useState(420000);
  const [pmLevel, setPmLevel] = useState('standard'); // minimal | standard | premium
  const [councilApproval, setCouncilApproval] = useState(72);
  const [bondPitchedThisYear, setBondPitchedThisYear] = useState(false);

  const [stations, setStations] = useState(INITIAL_STATIONS);
  const [directives, setDirectives] = useState(INITIAL_DIRECTIVES);
  const [approvedPermits, setApprovedPermits] = useState([]);
  const [permitPitchedThisYear, setPermitPitchedThisYear] = useState(false);
  const [permitStationId, setPermitStationId] = useState('st2');
  const [permitProjectType, setPermitProjectType] = useState('add-standard');

  const [fleet, setFleet] = useState(INITIAL_FLEET);
  const [retiredFleet, setRetiredFleet] = useState([]);
  const [buildQueue, setBuildQueue] = useState([]);
  const [leases, setLeases] = useState([]);
  const [grants, setGrants] = useState([]);
  const [monthlyOrderedBrands, setMonthlyOrderedBrands] = useState([]);
  const [stationCallStats, setStationCallStats] = useState(INITIAL_STATION_CALL_STATS);
  const [nextIncidentCooldown, setNextIncidentCooldown] = useState(() => rollInitialIncidentCooldown());
  const [lastMajorIncident, setLastMajorIncident] = useState(null);
  const [activeDecision, setActiveDecision] = useState(null);
  const [showDecisionModal, setShowDecisionModal] = useState(false);
  const [nextDecisionCooldown, setNextDecisionCooldown] = useState(() => rollInitialDecisionCooldown());
  const [lastDecisionId, setLastDecisionId] = useState(null);
  const [decisionHistory, setDecisionHistory] = useState([]);
  const [activeEffects, setActiveEffects] = useState([]);
  const [marketListings, setMarketListings] = useState(() => generateMarketListings(2026));
  const [livery, setLivery] = useState(DEFAULT_LIVERY);
  const [emsLivery, setEmsLivery] = useState(DEFAULT_LIVERY);

  // UI Navigation & Modal State
  const [activeTab, setActiveTab] = useState('stations'); // stations | procurement | finance | desk
  const [stationsViewMode, setStationsViewMode] = useState('stations'); // stations | timeline
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [managingStationId, setManagingStationId] = useState(null);
  const [showUnitLiveryEditor, setShowUnitLiveryEditor] = useState(false);
  const [showLiveryModal, setShowLiveryModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveCodeInput, setSaveCodeInput] = useState('');
  const [exportedSaveCode, setExportedSaveCode] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveHydrated, setSaveHydrated] = useState(false);
  const [toast, setToast] = useState(null);
  const [logs, setLogs] = useState([INITIAL_LOG_MESSAGE]);

  // Procurement Builder State
  const [builderCategory, setBuilderCategory] = useState(null);
  const [builderModelId, setBuilderModelId] = useState(null);
  const [builderCab, setBuilderCab] = useState('raised');
  const [builderPump, setBuilderPump] = useState(1500);
  const [builderTank, setBuilderTank] = useState(750);
  const [builderBody, setBuilderBody] = useState('alum');
  const [builderQuantity, setBuilderQuantity] = useState(1);
  const [builderPayment, setBuilderPayment] = useState('lease'); // outright | lease
  const [purchaseRequest, setPurchaseRequest] = useState(null);
  const [preferredReplaceUnitId, setPreferredReplaceUnitId] = useState(null);
  const [grantUnitId, setGrantUnitId] = useState('');

  const currentYear = 2026 + Math.floor(monthIndex / 12);
  const currentMonthName = MONTHS[monthIndex % 12];

  const notify = (msg, tone = 'info') => {
    setToast({ msg, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    setShowUnitLiveryEditor(false);
  }, [selectedUnitId]);

  // Save & Load Helpers (Auto-Save + Portable Save Codes + JSON Backup)
  const buildSavePayload = () => ({
    version: 1,
    savedAt: new Date().toISOString(),
    monthIndex,
    capitalFund,
    operatingFund,
    annualOperatingBudget,
    pmLevel,
    councilApproval,
    bondPitchedThisYear,
    stations,
    directives,
    approvedPermits,
    permitPitchedThisYear,
    fleet,
    retiredFleet,
    buildQueue,
    leases,
    grants,
    monthlyOrderedBrands,
    stationCallStats,
    nextIncidentCooldown,
    lastMajorIncident,
    activeDecision,
    nextDecisionCooldown,
    lastDecisionId,
    decisionHistory,
    activeEffects,
    marketListings,
    livery,
    emsLivery,
    logs
  });

  const applySavePayload = (data) => {
    if (!data || typeof data !== 'object' || !Array.isArray(data.fleet)) {
      throw new Error('Invalid save data format.');
    }
    setMonthIndex(typeof data.monthIndex === 'number' ? data.monthIndex : 0);
    setCapitalFund(typeof data.capitalFund === 'number' ? data.capitalFund : 1150000);
    setOperatingFund(typeof data.operatingFund === 'number' ? data.operatingFund : 340000);
    setAnnualOperatingBudget(typeof data.annualOperatingBudget === 'number' ? data.annualOperatingBudget : 420000);
    setPmLevel(data.pmLevel || 'standard');
    setCouncilApproval(typeof data.councilApproval === 'number' ? data.councilApproval : 72);
    setBondPitchedThisYear(Boolean(data.bondPitchedThisYear));
    const hydratedYear = 2026 + Math.floor((typeof data.monthIndex === 'number' ? data.monthIndex : 0) / 12);
    if (Array.isArray(data.stations) && data.stations.length > 0) {
      const mergedStations = data.stations.map((s) => {
        const def = INITIAL_STATIONS.find((x) => x.id === s.id);
        return def
          ? {
              ...def,
              ...s,
              wearFactor: typeof s.wearFactor === 'number' ? s.wearFactor : def.wearFactor,
              callProfile: s.callProfile || def.callProfile
            }
          : s;
      });
      setStations(mergedStations);
    } else {
      setStations(INITIAL_STATIONS);
    }
    if (Array.isArray(data.directives) && data.directives.length > 0) {
      const existingIds = new Set(data.directives.map((d) => d.id));
      const mergedDirectives = [
        ...data.directives,
        ...INITIAL_DIRECTIVES.filter((d) => !existingIds.has(d.id))
      ].sort((a, b) => a.unlockMonth - b.unlockMonth);
      setDirectives(mergedDirectives);
    } else {
      setDirectives(INITIAL_DIRECTIVES);
    }
    setApprovedPermits(Array.isArray(data.approvedPermits) ? data.approvedPermits : []);
    setPermitPitchedThisYear(Boolean(data.permitPitchedThisYear));
    setFleet(
      data.fleet.map((u) => {
        const initMatch = INITIAL_FLEET.find((x) => x.id === u.id);
        const hasRuns = typeof u.runs === 'number' && !Number.isNaN(u.runs);
        const hasLastRuns = typeof u.lastMonthRuns === 'number' && !Number.isNaN(u.lastMonthRuns);
        return {
          ...u,
          runs: hasRuns
            ? u.runs
            : initMatch && hydratedYear === 2026
            ? initMatch.runs
            : estimateUnitRunsFallback(u, hydratedYear),
          lastMonthRuns: hasLastRuns
            ? u.lastMonthRuns
            : initMatch && (typeof data.monthIndex !== 'number' || data.monthIndex === 0)
            ? initMatch.lastMonthRuns
            : 0
        };
      })
    );
    setBuildQueue(Array.isArray(data.buildQueue) ? data.buildQueue : []);
    setRetiredFleet(Array.isArray(data.retiredFleet) ? data.retiredFleet : []);
    setLeases(Array.isArray(data.leases) ? data.leases : []);
    setGrants(Array.isArray(data.grants) ? data.grants : []);
    setMonthlyOrderedBrands(
      Array.isArray(data.monthlyOrderedBrands) ? data.monthlyOrderedBrands : []
    );
    setStationCallStats(
      data.stationCallStats && typeof data.stationCallStats === 'object'
        ? { ...INITIAL_STATION_CALL_STATS, ...data.stationCallStats }
        : INITIAL_STATION_CALL_STATS
    );
    setNextIncidentCooldown(
      typeof data.nextIncidentCooldown === 'number'
        ? data.nextIncidentCooldown
        : rollInitialIncidentCooldown()
    );
    setLastMajorIncident(data.lastMajorIncident || null);
    setActiveDecision(data.activeDecision || null);
    setShowDecisionModal(false);
    setNextDecisionCooldown(
      typeof data.nextDecisionCooldown === 'number'
        ? data.nextDecisionCooldown
        : rollInitialDecisionCooldown()
    );
    setLastDecisionId(data.lastDecisionId || null);
    setDecisionHistory(Array.isArray(data.decisionHistory) ? data.decisionHistory : []);
    setActiveEffects(Array.isArray(data.activeEffects) ? data.activeEffects : []);
    setMarketListings(
      Array.isArray(data.marketListings) && data.marketListings.length > 0
        ? data.marketListings
        : generateMarketListings(2026 + Math.floor((data.monthIndex || 0) / 12))
    );
    const hydratedFireLivery = data.livery ? { ...DEFAULT_LIVERY, ...data.livery } : DEFAULT_LIVERY;
    const hydratedEmsLivery = data.emsLivery
      ? { ...DEFAULT_LIVERY, ...data.emsLivery, cadGrid: hydratedFireLivery.cadGrid }
      : hydratedFireLivery;
    setLivery(hydratedFireLivery);
    setEmsLivery(hydratedEmsLivery);
    setLogs(Array.isArray(data.logs) && data.logs.length > 0 ? data.logs : ['Loaded saved Northbridge career.']);
    setSelectedUnitId(null);
    setManagingStationId(null);
    setPurchaseRequest(null);
    setPreferredReplaceUnitId(null);
    setLastSavedAt(data.savedAt || new Date().toISOString());
  };

  // Auto-load saved career on initial mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        applySavePayload(parsed);
      }
    } catch (err) {
      // Ignore storage errors in restricted environments
    } finally {
      setSaveHydrated(true);
    }
  }, []);

  // Auto-save career whenever core state updates
  useEffect(() => {
    if (!saveHydrated) return;
    try {
      const payload = buildSavePayload();
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      setLastSavedAt(payload.savedAt);
    } catch (err) {
      // Ignore quota or storage restriction errors
    }
  }, [
    saveHydrated,
    monthIndex,
    capitalFund,
    operatingFund,
    annualOperatingBudget,
    pmLevel,
    councilApproval,
    bondPitchedThisYear,
    stations,
    directives,
    approvedPermits,
    permitPitchedThisYear,
    fleet,
    retiredFleet,
    buildQueue,
    leases,
    grants,
    monthlyOrderedBrands,
    stationCallStats,
    nextIncidentCooldown,
    lastMajorIncident,
    activeDecision,
    nextDecisionCooldown,
    lastDecisionId,
    decisionHistory,
    activeEffects,
    marketListings,
    livery,
    emsLivery,
    logs
  ]);

  const handleManualSave = () => {
    try {
      const payload = buildSavePayload();
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      setLastSavedAt(payload.savedAt);
      notify('Career saved to browser storage!', 'success');
    } catch (err) {
      notify('Browser storage unavailable — use Copy Save Code or Download JSON below.', 'error');
    }
  };

  const handleCopySaveCode = async () => {
    try {
      const encoded = encodeSaveCode(buildSavePayload());
      setExportedSaveCode(encoded);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(encoded);
        notify('Save Code copied to clipboard!', 'success');
      } else {
        notify('Save Code generated below — copy it into your Notes app.', 'success');
      }
    } catch (err) {
      notify('Could not generate Save Code.', 'error');
    }
  };

  const handleLoadSaveCode = () => {
    const trimmed = saveCodeInput.trim();
    if (!trimmed) {
      notify('Paste a Save Code or JSON backup first.', 'error');
      return;
    }
    try {
      const parsed = decodeSaveCode(trimmed);
      applySavePayload(parsed);
      setSaveCodeInput('');
      setShowSaveModal(false);
      notify('Saved career loaded successfully!', 'success');
    } catch (err) {
      notify('Invalid Save Code — make sure you pasted the entire code.', 'error');
    }
  };

  const handleExportJson = () => {
    try {
      const payload = buildSavePayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `northbridge-save-${currentMonthName.toLowerCase()}-${currentYear}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('Backup .JSON file downloaded!', 'success');
    } catch (err) {
      notify('Download failed — try Copy Save Code instead.', 'error');
    }
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        applySavePayload(parsed);
        setShowSaveModal(false);
        notify('Backup .JSON file loaded!', 'success');
      } catch (err) {
        notify('Could not read that backup file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetCareer = () => {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch (err) {
      // Ignore storage errors
    }
    setMonthIndex(0);
    setCapitalFund(1150000);
    setOperatingFund(340000);
    setAnnualOperatingBudget(420000);
    setPmLevel('standard');
    setCouncilApproval(72);
    setBondPitchedThisYear(false);
    setStations(INITIAL_STATIONS);
    setDirectives(INITIAL_DIRECTIVES);
    setApprovedPermits([]);
    setPermitPitchedThisYear(false);
    setFleet(INITIAL_FLEET);
    setRetiredFleet([]);
    setBuildQueue([]);
    setLeases([]);
    setGrants([]);
    setMonthlyOrderedBrands([]);
    setStationCallStats(INITIAL_STATION_CALL_STATS);
    setNextIncidentCooldown(rollInitialIncidentCooldown());
    setLastMajorIncident(null);
    setActiveDecision(null);
    setShowDecisionModal(false);
    setNextDecisionCooldown(rollInitialDecisionCooldown());
    setLastDecisionId(null);
    setDecisionHistory([]);
    setActiveEffects([]);
    setMarketListings(generateMarketListings(2026));
    setLivery(DEFAULT_LIVERY);
    setEmsLivery(DEFAULT_LIVERY);
    setLogs([INITIAL_LOG_MESSAGE]);
    setSelectedUnitId(null);
    setManagingStationId(null);
    setPurchaseRequest(null);
    setPreferredReplaceUnitId(null);
    setConfirmReset(false);
    setExportedSaveCode('');
    setShowSaveModal(false);
    notify('Started a fresh career in Jan 2026!', 'success');
  };

  const addLog = (entry) => {
    setLogs((prev) => [`${currentMonthName} ${currentYear}: ${entry}`, ...prev].slice(0, 35));
  };

  // Selected Unit, Station & Model Lookups
  const selectedUnit = useMemo(() => fleet.find((u) => u.id === selectedUnitId) || null, [fleet, selectedUnitId]);
  const managingStation = useMemo(() => stations.find((s) => s.id === managingStationId) || null, [stations, managingStationId]);
  const selectedModel = useMemo(
    () => APPARATUS_MODELS.find((m) => m.id === builderModelId) || APPARATUS_MODELS[0],
    [builderModelId]
  );

  // Scoped Helpers
  const getAuthorizedProjects = (st) =>
    getAuthorizedProjectsForStation({ st, directives, approvedPermits, monthIndex });

  const getDirectiveProgressFor = (directive) =>
    getDirectiveProgress({ directive, stations, fleet });

  // OEM Standardization & Multi-Unit Checkout Computations
  const standardization = useMemo(() => computeOemStandardization(fleet), [fleet]);
  const isSelectedFire = isFireApparatus(selectedModel.category);
  const effectiveBuilderQty = isSelectedFire ? builderQuantity : 1;
  const selectedBrandNorm = isSelectedFire ? normalizeFireBrand(selectedModel.brand) : null;
  const builderLoyaltyInfo = isSelectedFire ? standardization.getBrandInfo(selectedBrandNorm) : null;
  const isSameMonthBrandBundle = isSelectedFire && monthlyOrderedBrands.includes(selectedBrandNorm);
  const builderBundleDiscountPct =
    isSelectedFire && (effectiveBuilderQty >= 2 || isSameMonthBrandBundle) ? 5 : 0;
  const builderBundleReason =
    effectiveBuilderQty >= 2 && isSameMonthBrandBundle
      ? `2+ unit order & same-month ${selectedBrandNorm} bundle active`
      : effectiveBuilderQty >= 2
      ? '2+ unit order'
      : isSameMonthBrandBundle
      ? `Same-month ${selectedBrandNorm} bundle active`
      : null;

  const supplyCrunchActive = useMemo(
    () => activeEffects.some((e) => e.type === 'supply-crunch'),
    [activeEffects]
  );

  // Custom Spec Builder Live Quote
  const builderQuote = useMemo(
    () =>
      computeBuilderQuote({
        selectedModel,
        builderCab,
        builderPump,
        builderTank,
        builderBody,
        quantity: effectiveBuilderQty,
        loyaltyDiscountPct: builderLoyaltyInfo?.orderDiscountPct || 0,
        bundleDiscountPct: builderBundleDiscountPct,
        supplyCrunchActive
      }),
    [
      selectedModel,
      builderCab,
      builderPump,
      builderTank,
      builderBody,
      effectiveBuilderQty,
      builderLoyaltyInfo,
      builderBundleDiscountPct,
      supplyCrunchActive
    ]
  );

  // Fleet Coverage, Reserve Backfilling & ISO Calculation
  const analytics = useMemo(
    () => computeFleetAnalytics({ fleet, stations, currentYear, leases, activeEffects }),
    [fleet, stations, currentYear, leases, activeEffects]
  );

  // Advance Month Simulation
  const handleAdvanceMonth = () => {
    if (activeDecision) {
      setShowDecisionModal(true);
      notify(`Resolve "${activeDecision.title}" on the Chief's Desk before advancing!`, 'error');
      return;
    }

    const res = advanceMonthSimulation({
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
      coverageGapsCount: analytics.coverageGaps.length,
      nextIncidentCooldown,
      activeEffects,
      nextDecisionCooldown,
      lastDecisionId
    });

    if (res.resetAnnualFlags) {
      setBondPitchedThisYear(false);
      setPermitPitchedThisYear(false);
    }
    if (res.refreshedMarket) {
      setMarketListings(res.refreshedMarket);
    }

    setMonthIndex(res.nextMonthIdx);
    setCapitalFund(res.nextCap);
    setOperatingFund(res.nextOp);
    setCouncilApproval(res.nextApproval);
    setStations(res.updatedStations);
    setFleet(res.finalFleet);
    if (Array.isArray(res.newlyRetired) && res.newlyRetired.length > 0) {
      setRetiredFleet((prev) => [...res.newlyRetired, ...prev]);
    }
    setBuildQueue(res.remainingQueue);
    setLeases(res.updatedLeases);
    setGrants(res.updatedGrants);
    setMonthlyOrderedBrands([]);
    setStationCallStats(res.nextStationCallStats);
    setNextIncidentCooldown(res.updatedIncidentCooldown);
    setLastMajorIncident(res.majorIncidentReport);
    setActiveEffects(res.updatedEffects);
    setNextDecisionCooldown(res.updatedDecisionCooldown);

    if (res.triggeredDecision) {
      setActiveDecision(res.triggeredDecision);
      setShowDecisionModal(true);
    }

    if (res.newEvents.length > 0) {
      setLogs((prev) => [
        ...res.newEvents.map((e) => `${res.nextMonthLabel}: ${e}`),
        ...prev
      ].slice(0, 40));
      notify(
        res.newEvents[0],
        res.newEvents[0].includes('CRITICAL') ||
          res.newEvents[0].includes('BREAKDOWN') ||
          res.newEvents[0].includes('Shortfall')
          ? 'error'
          : 'success'
      );
    }
  };

  // Resolve Chief's Desk Interactive Decision
  const handleResolveDecision = (optionId, meta = {}) => {
    if (!activeDecision) return;
    const dec = activeDecision;
    const opt = dec.options.find((o) => o.id === optionId);
    if (!opt) return;

    if (opt.costFund === 'operating' && operatingFund < opt.costAmount) {
      notify(`Insufficient Operating Fund! Need ${fmtMoney(opt.costAmount)}.`, 'error');
      return;
    }
    if (opt.costFund === 'capital' && capitalFund < opt.costAmount) {
      notify(`Insufficient Capital Fund! Need ${fmtMoney(opt.costAmount)}.`, 'error');
      return;
    }

    let outcomeSummary = 'No impact.';
    let tone = 'success';

    switch (dec.id) {
      case 'mutual-aid-loan': {
        if (optionId === 'loan') {
          const reserve =
            fleet.find((u) => u.id === meta.selectedReserveId && u.status === 'Active' && u.role === 'Reserve') ||
            fleet.find((u) => u.status === 'Active' && u.role === 'Reserve');
          if (!reserve) {
            notify('No Active Reserve unit available to loan.', 'error');
            return;
          }
          setFleet((prev) =>
            prev.map((u) =>
              u.id === reserve.id
                ? { ...u, status: 'On Loan', loanMonths: 3, loanedTo: dec.townName }
                : u
            )
          );
          setOperatingFund((o) => o + 45000);
          setCouncilApproval((a) => Math.min(100, a + 4));
          outcomeSummary = `Loaned ${reserve.callsign} to ${dec.townName} (3m) • +$45k Op, +4% Approval`;
        } else {
          outcomeSummary = 'Declined loan; kept reserve at home.';
        }
        break;
      }

      case 'direct-cash-buyout': {
        if (optionId === 'sell') {
          const target = fleet.find((u) => u.id === dec.targetUnitId);
          if (!target) {
            notify('Target apparatus is no longer in the fleet.', 'error');
            return;
          }
          setFleet((prev) => prev.filter((u) => u.id !== target.id));
          setRetiredFleet((prev) => [
            {
              id: target.id,
              callsign: target.callsign,
              year: target.year,
              brand: target.brand,
              model: target.model,
              category: target.category,
              disposition: 'Direct Buyout',
              retiredDate: `${currentMonthName} ${currentYear}`,
              retiredMonthIndex: monthIndex,
              finalMileage: target.mileage || 0,
              finalRuns: estimateUnitRunsFallback(target, currentYear),
              finalCondition: Math.round(target.condition || 0),
              refurbished: Boolean(target.refurbished),
              proceeds: dec.offerAmount,
              buyerOrReason: dec.townName || 'Regional Department'
            },
            ...prev
          ]);
          if (selectedUnitId === target.id) setSelectedUnitId(null);
          setCapitalFund((c) => c + dec.offerAmount);
          outcomeSummary = `Sold ${target.callsign} to ${dec.townName} for +${fmtMoney(dec.offerAmount)} Capital`;
        } else {
          outcomeSummary = `Kept ${dec.targetCallsign} in Northbridge service.`;
        }
        break;
      }

      case 'bulk-equipment-coop': {
        if (optionId === 'join') {
          setOperatingFund((o) => o - 28000);
          setCouncilApproval((a) => Math.min(100, a + 4));
          setActiveEffects((prev) => [
            ...prev,
            {
              id: `eff-coop-${Date.now()}`,
              type: 'coop-iso',
              label: `Regional Equipment Co-Op (+3 ISO)`,
              detail: `Joint hose, TIC & SCBA purchase with ${dec.townName}.`,
              monthsLeft: 12,
              isoBonus: 3
            }
          ]);
          outcomeSummary = `-$28k Op • +4% Approval • +3 ISO Bonus (12m)`;
        } else {
          outcomeSummary = 'Passed on regional equipment co-op.';
        }
        break;
      }

      case 'joint-training-drill': {
        if (optionId === 'cohost') {
          setOperatingFund((o) => o - 12000);
          setCouncilApproval((a) => Math.min(100, a + 5));
          const idSet = new Set(dec.drillUnitIds || []);
          setFleet((prev) =>
            prev.map((u) =>
              idSet.has(u.id) ? { ...u, condition: Math.max(15, +(u.condition - 1).toFixed(1)) } : u
            )
          );
          outcomeSummary = `-$12k Op • -1% Cond on ${(dec.drillCallsigns || []).join(' & ')} • +5% Approval`;
        } else {
          outcomeSummary = 'Declined joint training drill.';
        }
        break;
      }

      case 'oem-supply-crunch': {
        if (optionId === 'retainer') {
          setCapitalFund((c) => c - 35000);
          setActiveEffects((prev) => [
            ...prev,
            {
              id: `eff-retainer-${Date.now()}`,
              type: 'supply-retainer',
              label: 'OEM Dealer Price-Lock Retainer',
              detail: 'Locked in pre-tariff pricing & factory lead times.',
              monthsLeft: 6
            }
          ]);
          outcomeSummary = `-$35k Capital • Protected from Supply Crunch (6m)`;
        } else {
          setActiveEffects((prev) => [
            ...prev,
            {
              id: `eff-crunch-${Date.now()}`,
              type: 'supply-crunch',
              label: 'OEM Supply Chain Crunch (+8% Price / +4m Build)',
              detail: 'Affects new custom OEM orders only; Used/Demo market unaffected.',
              monthsLeft: 6
            }
          ]);
          outcomeSummary = 'Supply Crunch active (+8% price / +4m lead time for 6m)';
          tone = 'error';
        }
        break;
      }

      case 'cancelled-neighbor-order': {
        if (optionId === 'accept') {
          const model = APPARATUS_MODELS.find((m) => m.id === dec.demoModelId) || APPARATUS_MODELS[0];
          const demoListing = buildCancelledDemoListing(dec.demoTown, model, currentYear);
          setMarketListings((prev) => [demoListing, ...prev]);
          outcomeSummary = `Added 10%-off ${model.brand} ${model.model} (${fmtShortMoney(demoListing.price)}) to Used & Demo Market`;
        } else {
          outcomeSummary = 'Passed on dealer cancelled-order allocation.';
        }
        break;
      }

      case 'oem-safety-recall': {
        if (optionId === 'pull') {
          setFleet((prev) =>
            prev.map((u) =>
              u.id === dec.targetUnitId
                ? {
                    ...u,
                    status: 'In Shop',
                    repairMonths: 1,
                    breakdownTitle: 'OEM Safety Recall Retrofit'
                  }
                : u
            )
          );
          setCouncilApproval((a) => Math.min(100, a + 2));
          outcomeSummary = `${dec.targetCallsign} pulled for 1m free retrofit • +2% Approval`;
        } else {
          setActiveEffects((prev) => [
            ...prev,
            {
              id: `eff-recall-${Date.now()}`,
              type: 'recall-risk',
              unitId: dec.targetUnitId,
              callsign: dec.targetCallsign,
              label: `Deferred Recall: ${dec.targetCallsign}`,
              detail: 'Elevated breakdown probability (2.3x) until retrofit expires.',
              monthsLeft: 6,
              breakMult: 2.3
            }
          ]);
          outcomeSummary = `Deferred recall on ${dec.targetCallsign} — elevated breakdown risk (6m)`;
          tone = 'error';
        }
        break;
      }

      case 'upfitter-refurb-slot': {
        if (optionId === 'refurb') {
          const target = fleet.find((u) => u.id === dec.targetUnitId);
          if (!target) {
            notify('Target apparatus is no longer available.', 'error');
            return;
          }
          const targetYear = Math.max(target.year, Math.min(currentYear - 1, target.year + 7));
          setCapitalFund((c) => c - dec.discountedCost);
          setFleet((prev) =>
            prev.map((u) =>
              u.id === target.id
                ? {
                    ...u,
                    status: 'In Shop',
                    repairMonths: 5,
                    breakdownTitle: 'Discounted OEM Refurbishment (25% Off)',
                    pendingShopOutcome: { type: 'refurb', targetCond: 94, targetYear }
                  }
                : u
            )
          );
          outcomeSummary = `${target.callsign} sent for 25%-off Refurb (-${fmtMoney(dec.discountedCost)} Cap, 5m)`;
        } else {
          outcomeSummary = `Passed on discounted refurb slot for ${dec.targetCallsign}.`;
        }
        break;
      }

      case 'budget-squeeze': {
        if (optionId === 'cooperate') {
          setOperatingFund((o) => o - 35000);
          setCouncilApproval((a) => Math.min(100, a + 6));
          outcomeSummary = '-$35k Operating • +6% Council Approval';
        } else {
          setCouncilApproval((a) => Math.max(15, a - 5));
          outcomeSummary = 'Kept $35k Operating • -5% Council Approval';
          tone = 'error';
        }
        break;
      }

      case 'union-grievance': {
        if (optionId === 'fund') {
          setOperatingFund((o) => o - 18000);
          setCouncilApproval((a) => Math.min(100, a + 4));
          setFleet((prev) =>
            prev.map((u) =>
              u.id === dec.targetUnitId
                ? { ...u, condition: Math.min(100, Math.round(u.condition + 8)) }
                : u
            )
          );
          outcomeSummary = `-$18k Op • +8% Cond on ${dec.targetCallsign} • +4% Approval`;
        } else {
          setCouncilApproval((a) => Math.max(15, a - 4));
          outcomeSummary = `Deferred ${dec.targetCallsign} cab upgrades • -4% Approval`;
          tone = 'error';
        }
        break;
      }

      case 'community-open-house': {
        if (optionId === 'host') {
          setOperatingFund((o) => o - 8000);
          setCouncilApproval((a) => Math.min(100, a + 4));
          outcomeSummary = '-$8k Operating • +4% Council Approval';
        } else {
          setCouncilApproval((a) => Math.max(15, a - 2));
          outcomeSummary = 'Declined Open House • -2% Council Approval';
          tone = 'error';
        }
        break;
      }

      case 'fire-marshal-audit': {
        if (optionId === 'expedite') {
          setOperatingFund((o) => o - 15000);
          setCouncilApproval((a) => Math.min(100, a + 4));
          outcomeSummary = '-$15k Operating • Clean Audit Pass (+4% Approval)';
        } else if (analytics.avgCond >= 65) {
          setCouncilApproval((a) => Math.min(100, a + 5));
          outcomeSummary = `Passed Audit on Fleet Merit (${analytics.avgCond}% avg) • +5% Approval`;
        } else {
          setOperatingFund((o) => o - 10000);
          setCouncilApproval((a) => Math.max(15, a - 6));
          outcomeSummary = `Audit Citation (${analytics.avgCond}% avg < 65%) • -6% Approval, -$10k Op`;
          tone = 'error';
        }
        break;
      }

      case 'noreaster-alert': {
        if (optionId === 'winterize') {
          setOperatingFund((o) => o - 20000);
          setCouncilApproval((a) => Math.min(100, a + 2));
          outcomeSummary = '-$20k Operating • Fleet Protected • +2% Approval';
        } else {
          const frontlineActive = fleet.filter((u) => u.status === 'Active' && u.role === 'Frontline');
          if (Math.random() < 0.65 && frontlineActive.length > 0) {
            const hitCount = Math.min(frontlineActive.length, Math.random() < 0.5 ? 1 : 2);
            const shuffled = [...frontlineActive].sort(() => Math.random() - 0.5);
            const victims = shuffled.slice(0, hitCount);
            let stormRepairTotal = 0;
            const victimMap = {};
            victims.forEach((v) => {
              const months = Math.random() < 0.55 ? 1 : 2;
              const cost = (6 + Math.floor(Math.random() * 7)) * 1000;
              stormRepairTotal += cost;
              victimMap[v.id] = { months, cost };
            });
            setOperatingFund((o) => o - stormRepairTotal);
            setFleet((prev) =>
              prev.map((u) =>
                victimMap[u.id]
                  ? {
                      ...u,
                      status: 'In Shop',
                      repairMonths: victimMap[u.id].months,
                      breakdownTitle: "Nor'easter Storm Damage & Freeze Failure",
                      condition: Math.max(15, Math.round(u.condition - 4))
                    }
                  : u
              )
            );
            outcomeSummary = `Storm Breakdown! ${victims.map((v) => v.callsign).join(' & ')} In Shop (-${fmtMoney(stormRepairTotal)} Op)`;
            tone = 'error';
          } else {
            outcomeSummary = 'Northbridge weathered the Nor’easter cleanly with zero breakdowns!';
          }
        }
        break;
      }

      case 'shop-overtime-push': {
        if (optionId === 'overtime') {
          setOperatingFund((o) => o - 10000);
          setFleet((prev) =>
            prev.map((u) =>
              u.id === dec.targetUnitId && u.status === 'In Shop'
                ? { ...u, repairMonths: Math.max(1, (u.repairMonths || 2) - 1) }
                : u
            )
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
            notify('Requires Premium PM or ≥ 72% average frontline condition.', 'error');
            return;
          }
          setOperatingFund((o) => o + 40000);
          setCouncilApproval((a) => Math.min(100, a + 3));
          outcomeSummary = '+$40k Operating Rebate • +3% Council Approval';
        } else {
          setOperatingFund((o) => o + 12000);
          outcomeSummary = '+$12k Operating (Standard Safety Review Rebate)';
        }
        break;
      }

      default:
        break;
    }

    setDecisionHistory((prev) =>
      [
        {
          id: `dh-${Date.now()}`,
          decisionId: dec.id,
          monthLabel: dec.monthLabel || `${currentMonthName} ${currentYear}`,
          title: dec.title,
          townName: dec.townName || null,
          choiceLabel: opt.label,
          outcome: outcomeSummary
        },
        ...prev
      ].slice(0, 40)
    );
    setLastDecisionId(dec.id);
    setActiveDecision(null);
    setShowDecisionModal(false);

    addLog(`CHIEF DECISION — ${dec.title}: ${opt.label} (${outcomeSummary}).`);
    notify(`${dec.title}: ${outcomeSummary}`, tone);
  };

  // Procurement & Fleet Purchase / Replacement Actions
  const handleOpenCustomPurchaseModal = () => {
    if (!builderModelId) {
      notify('Select an apparatus type and brand first.', 'error');
      return;
    }
    setPurchaseRequest({
      kind: 'custom',
      selectedModel,
      builderQuote,
      builderPayment,
      quantity: effectiveBuilderQty,
      preferredReplaceUnitId
    });
  };

  const handleOpenMarketPurchaseModal = (listing) => {
    setPurchaseRequest({
      kind: 'market',
      listing,
      preferredReplaceUnitId: null
    });
  };

  const handleConfirmPurchase = (assignments) => {
    if (!purchaseRequest || !Array.isArray(assignments) || assignments.length === 0) return;

    if (purchaseRequest.kind === 'custom') {
      const model = purchaseRequest.selectedModel;
      const quote = purchaseRequest.builderQuote;
      const payment = purchaseRequest.builderPayment;
      const qty = assignments.length;

      const validation = validatePurchaseAssignments({
        assignments,
        category: model.category,
        stations,
        fleet,
        buildQueue,
        isImmediate: false
      });
      if (!validation.ok) {
        notify(validation.reason, 'error');
        return;
      }

      const upfront = payment === 'lease' ? quote.downPayment : quote.totalCost;
      if (capitalFund < upfront) {
        notify(`Insufficient Capital Fund! Need ${fmtMoney(upfront)} upfront.`, 'error');
        return;
      }

      setCapitalFund((c) => c - upfront);

      const nowTs = Date.now();
      const newOrders = assignments.map((slot, idx) => {
        const target = slot.mode === 'replace' ? fleet.find((u) => u.id === slot.targetUnitId) || null : null;
        return {
          id: `ord-${nowTs}-${idx}`,
          callsign: String(slot.callsign || '').trim(),
          stationId: target ? target.stationId : slot.stationId,
          replacesUnitId: target ? target.id : null,
          replacesCallsign: target ? target.callsign : null,
          replaceDisposition: target ? slot.oldDisposition || 'reserve' : null,
          modelId: model.id,
          brand: model.brand,
          model: model.model,
          category: model.category,
          totalMonths: quote.totalBuildMonths,
          monthsRemaining: quote.totalBuildMonths,
          totalCost: quote.perUnitFinalCost,
          paymentType: payment === 'lease' ? '7-Yr Lease' : 'Outright Capital',
          pumpGpm: model.category === 'ambulance' || isHeavyRescue(model.category) ? undefined : builderPump,
          tankGal: isEngine(model.category) ? builderTank : undefined,
          aerialHeight: model.aerialHeight,
          cabStyle: quote.cabLabel,
          bodyMaterial: quote.bodyLabel,
          durability: quote.durability,
          maintFactor: model.maintFactor
        };
      });

      const orderCallsigns = newOrders.map((o) => o.callsign);

      if (payment === 'lease') {
        const leaseLabel =
          qty > 1
            ? `${orderCallsigns[0]}–${orderCallsigns[orderCallsigns.length - 1]} (${qty}x ${model.brand})`
            : `${orderCallsigns[0] || model.model} (${model.brand})`;
        setLeases((prev) => [
          ...prev,
          {
            id: `ls-${nowTs}`,
            label: leaseLabel,
            annualPayment: quote.annualLeasePayment,
            yearsLeft: 7,
            orderIds: newOrders.map((o) => o.id),
            unitIds: [],
            callsigns: orderCallsigns,
            unitCount: qty
          }
        ]);
      }

      setBuildQueue((q) => [...q, ...newOrders]);

      if (isFireApparatus(model.category)) {
        const brandNorm = normalizeFireBrand(model.brand);
        if (brandNorm) {
          setMonthlyOrderedBrands((prev) => (prev.includes(brandNorm) ? prev : [...prev, brandNorm]));
        }
      }

      const discountNotes = [];
      if (quote.loyaltyDiscountPct > 0 && builderLoyaltyInfo) {
        discountNotes.push(`${builderLoyaltyInfo.tierLabel} -${quote.loyaltyDiscountPct}% OEM loyalty`);
      }
      if (quote.bundleDiscountPct > 0) {
        discountNotes.push(
          qty >= 2 ? '-5% multi-unit bundle' : `-5% same-month ${normalizeFireBrand(model.brand)} bundle`
        );
      }
      const discountSuffix =
        discountNotes.length > 0
          ? ` [${discountNotes.join(' + ')} = -${quote.totalDiscountPct}% / saved ${fmtMoney(quote.totalDiscountAmount)}]`
          : '';

      const replaceSummary = newOrders
        .filter((o) => o.replacesCallsign)
        .map((o) => `replacing ${o.replacesCallsign}`)
        .join(', ');
      const replaceNote = replaceSummary ? ` (${replaceSummary})` : '';

      if (qty > 1) {
        addLog(
          `Multi-unit order: ${qty}x ${model.brand} ${model.model} (${orderCallsigns.join(', ')}) — ${quote.totalBuildMonths}m build${replaceNote}${discountSuffix}.`
        );
        notify(`Factory contract signed for ${qty} units (${orderCallsigns.join(', ')})!`, 'success');
      } else {
        addLog(
          `Ordered new ${model.brand} ${model.model} (${newOrders[0].callsign}) — ${quote.totalBuildMonths}m build${replaceNote}${discountSuffix}.`
        );
        notify(
          newOrders[0].replacesCallsign
            ? `Factory order placed for ${newOrders[0].callsign} (replacing ${newOrders[0].replacesCallsign})!`
            : `Factory order placed for ${newOrders[0].callsign}!`,
          'success'
        );
      }

      setBuilderQuantity(1);
      setPreferredReplaceUnitId(null);
      setPurchaseRequest(null);
      return;
    }

    // Market Purchase (Used Municipal or Stock Demo)
    const listing = purchaseRequest.listing;
    const slot = assignments[0];
    const isImmediate = (listing.deliveryMonths || 0) === 0;

    const validation = validatePurchaseAssignments({
      assignments: [slot],
      category: listing.category,
      stations,
      fleet,
      buildQueue,
      isImmediate
    });
    if (!validation.ok) {
      notify(validation.reason, 'error');
      return;
    }
    if (capitalFund < listing.price) {
      notify(`Need ${fmtMoney(listing.price)} in Capital Fund.`, 'error');
      return;
    }

    const callsign = String(slot.callsign || '').trim() || getNextAvailableCallsign(listing.category, fleet, buildQueue);
    const targetUnit = slot.mode === 'replace' ? fleet.find((u) => u.id === slot.targetUnitId) || null : null;
    const destStationId = targetUnit ? targetUnit.stationId : slot.stationId;
    const destStation = stations.find((s) => s.id === destStationId);

    setMarketListings((prev) => prev.filter((m) => m.id !== listing.id));

    if (!isImmediate) {
      setCapitalFund((c) => c - listing.price);
      setBuildQueue((q) => [
        ...q,
        {
          id: `demo-${Date.now()}`,
          callsign,
          stationId: destStationId,
          replacesUnitId: targetUnit ? targetUnit.id : null,
          replacesCallsign: targetUnit ? targetUnit.callsign : null,
          replaceDisposition: targetUnit ? slot.oldDisposition || 'reserve' : null,
          modelId: listing.modelId,
          brand: listing.brand,
          model: listing.model,
          category: listing.category,
          totalMonths: listing.deliveryMonths,
          monthsRemaining: listing.deliveryMonths,
          totalCost: listing.price,
          paymentType: 'Stock Demo Cash',
          pumpGpm: listing.pumpGpm,
          tankGal: listing.tankGal,
          aerialHeight: listing.aerialHeight,
          cabStyle: listing.cabStyle,
          bodyMaterial: listing.bodyMaterial,
          durability: listing.durability,
          maintFactor: listing.maintFactor
        }
      ]);
      addLog(
        `Purchased ${listing.year} ${listing.brand} ${listing.model} Demo (${callsign}${
          targetUnit ? `, replacing ${targetUnit.callsign}` : ''
        } • ${listing.deliveryMonths}m delivery).`
      );
      notify(
        targetUnit
          ? `Stock Demo ordered (${callsign}) to replace ${targetUnit.callsign} in ${listing.deliveryMonths}m!`
          : `Stock Demo purchased (${callsign})! Arriving in ${listing.deliveryMonths} months.`,
        'success'
      );
      setPurchaseRequest(null);
      return;
    }

    // Immediate Used Municipal Delivery
    const newUnit = {
      id: `u-used-${Date.now()}`,
      callsign,
      stationId: destStationId,
      role: destStation?.isReserveLot
        ? 'Reserve'
        : targetUnit
        ? targetUnit.role
        : 'Frontline',
      status: 'Active',
      repairMonths: 0,
      breakdownTitle: null,
      modelId: listing.modelId,
      brand: listing.brand,
      model: listing.model,
      category: listing.category,
      year: listing.year,
      condition: listing.condition,
      mileage: listing.mileage,
      runs: typeof listing.runs === 'number' ? listing.runs : estimateUnitRunsFallback(listing, currentYear),
      lastMonthRuns: 0,
      pumpGpm: listing.pumpGpm,
      tankGal: listing.tankGal,
      aerialHeight: listing.aerialHeight,
      cabStyle: listing.cabStyle,
      bodyMaterial: listing.bodyMaterial,
      durability: listing.durability,
      maintFactor: listing.maintFactor,
      refurbished: false,
      customLivery: listing.sellerLivery,
      isUsedPaint: true
    };

    if (targetUnit) {
      if (slot.oldDisposition === 'auction') {
        const salvage = getSalvageValue(targetUnit, currentYear);
        setCapitalFund((c) => c - listing.price + salvage);
        setFleet((prev) => [...prev.filter((u) => u.id !== targetUnit.id), newUnit]);
        setRetiredFleet((prev) => [
          {
            id: targetUnit.id,
            callsign: targetUnit.callsign,
            year: targetUnit.year,
            brand: targetUnit.brand,
            model: targetUnit.model,
            category: targetUnit.category,
            disposition: 'Auctioned',
            retiredDate: `${currentMonthName} ${currentYear}`,
            retiredMonthIndex: monthIndex,
            finalMileage: targetUnit.mileage || 0,
            finalRuns: estimateUnitRunsFallback(targetUnit, currentYear),
            finalCondition: Math.round(targetUnit.condition || 0),
            refurbished: Boolean(targetUnit.refurbished),
            proceeds: salvage,
            buyerOrReason: `Replaced by ${newUnit.callsign} (Surplus Auction)`
          },
          ...prev
        ]);
        setActiveEffects((prev) => prev.filter((e) => !(e.type === 'recall-risk' && e.unitId === targetUnit.id)));
        if (selectedUnitId === targetUnit.id) setSelectedUnitId(null);
        addLog(
          `Purchased used ${listing.year} ${listing.brand} ${listing.model} (${newUnit.callsign}) for ${fmtMoney(listing.price)} replacing ${targetUnit.callsign}; old rig auctioned for +${fmtMoney(salvage)}.`
        );
        notify(
          `${newUnit.callsign} replaced ${targetUnit.callsign} at ${destStation?.name}! Old rig auctioned (+${fmtShortMoney(salvage)}).`,
          'success'
        );
      } else {
        const reserveLot = stations.find((s) => s.isReserveLot);
        const sameCs =
          String(newUnit.callsign || '').trim().toLowerCase() ===
          String(targetUnit.callsign || '').trim().toLowerCase();
        const renamedOld = sameCs
          ? getNextAvailableCallsign(targetUnit.category, [...fleet, newUnit], buildQueue)
          : targetUnit.callsign;
        setCapitalFund((c) => c - listing.price);
        setFleet((prev) => [
          ...prev.map((u) =>
            u.id === targetUnit.id
              ? { ...u, stationId: reserveLot ? reserveLot.id : u.stationId, role: 'Reserve', callsign: renamedOld }
              : u
          ),
          newUnit
        ]);
        addLog(
          `Purchased used ${listing.year} ${listing.brand} ${listing.model} (${newUnit.callsign}) for ${fmtMoney(listing.price)} replacing ${targetUnit.callsign}; old rig moved to Reserve Lot${
            renamedOld !== targetUnit.callsign ? ` as ${renamedOld}` : ''
          }.`
        );
        notify(
          `${newUnit.callsign} replaced ${targetUnit.callsign} at ${destStation?.name}! Old rig moved to Reserve Lot${
            renamedOld !== targetUnit.callsign ? ` as ${renamedOld}` : ''
          }.`,
          'success'
        );
      }
    } else {
      setCapitalFund((c) => c - listing.price);
      setFleet((f) => [...f, newUnit]);
      addLog(
        `Purchased used ${listing.year} ${listing.brand} ${listing.model} (${newUnit.callsign}) from ${listing.sellerName} for ${fmtMoney(listing.price)}.`
      );
      notify(`${newUnit.callsign} delivered to ${destStation?.name}!`, 'success');
    }

    setPurchaseRequest(null);
  };

  const handleResetUsedMarket = () => {
    setMarketListings(generateMarketListings(currentYear));
    notify('Used Municipal & Stock Demo Market refreshed with 6 new listings!', 'success');
  };

  // Station Construction, Town Directives & Expansion Permits
  const handleStartStationProject = (stationId, projectType) => {
    const st = stations.find((s) => s.id === stationId);
    const proj = STATION_PROJECTS[projectType];
    if (!st || !proj) return;

    if (st.construction) {
      notify(`${st.name} already has construction underway.`, 'error');
      return;
    }

    const authMap = getAuthorizedProjects(st);
    const auth = authMap[projectType];
    if (!auth) {
      notify('Town Hall authorization required! Complete a Town Directive or request an Expansion Permit first.', 'error');
      return;
    }

    if (projectType === 'upgrade-aerial' && st.aerialBays >= st.bays) {
      notify(`All bays at ${st.name} are already Aerial-Sized.`, 'error');
      return;
    }
    if ((projectType === 'add-standard' || projectType === 'add-aerial') && st.bays >= st.maxBays) {
      notify(`${st.name} has reached its maximum bay expansion limit (${st.maxBays}).`, 'error');
      return;
    }
    if (projectType === 'expand-lot' && st.bays >= st.maxBays) {
      notify(`Reserve Lot has reached maximum capacity (${st.maxBays} spaces).`, 'error');
      return;
    }

    if (proj.disruptedBays > 0) {
      const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
      if (occ.usedBays > st.bays - proj.disruptedBays) {
        notify(`This upgrade closes 1 bay during construction! Move a truck to the Reserve Lot first.`, 'error');
        return;
      }
    }

    if (capitalFund < proj.cost) {
      notify(`Need ${fmtMoney(proj.cost)} in Capital Fund to begin ${proj.label}.`, 'error');
      return;
    }

    setCapitalFund((c) => c - proj.cost);
    if (auth.source === 'permit') {
      setApprovedPermits((prev) => prev.filter((p) => p.id !== auth.permitId));
    }

    setStations((prev) =>
      prev.map((s) =>
        s.id === stationId
          ? {
              ...s,
              construction: {
                projectType,
                label: proj.label,
                totalMonths: proj.months,
                monthsRemaining: proj.months,
                disruptedBays: proj.disruptedBays
              }
            }
          : s
      )
    );
    addLog(`Started ${proj.label} at ${st.name} (${fmtMoney(proj.cost)}, ${proj.months} months).`);
    notify(`Construction started at ${st.name}!`, 'success');
  };

  const handleClaimDirective = (dirId) => {
    const d = directives.find((x) => x.id === dirId);
    if (!d || d.claimed) return;
    const prog = getDirectiveProgressFor(d);
    if (!prog.canClaim) {
      notify('Directive requirements are not yet complete.', 'error');
      return;
    }

    setDirectives((prev) => prev.map((x) => (x.id === dirId ? { ...x, claimed: true } : x)));
    setCapitalFund((c) => c + d.rewardCapital);
    setAnnualOperatingBudget((o) => o + d.rewardOpAnnual);
    setCouncilApproval((a) => Math.min(100, a + d.rewardApproval));
    addLog(`CERTIFIED DIRECTIVE: ${d.title}! Received +${fmtMoney(d.rewardCapital)} Capital & +${fmtShortMoney(d.rewardOpAnnual)}/yr Operating Budget.`);
    notify(`Directive Certified! +${fmtShortMoney(d.rewardCapital)} Capital & +${fmtShortMoney(d.rewardOpAnnual)}/yr Op Budget!`, 'success');
  };

  const handlePetitionPermit = () => {
    if (permitPitchedThisYear) {
      notify('You already petitioned Town Council for a zoning expansion permit this fiscal year.', 'error');
      return;
    }
    const st = stations.find((s) => s.id === permitStationId);
    const proj = STATION_PROJECTS[permitProjectType];
    if (!st || !proj) return;

    if (st.isReserveLot && permitProjectType !== 'expand-lot') {
      notify('For the Reserve Lot, choose Pave Reserve Lot Expansion.', 'error');
      return;
    }
    if (!st.isReserveLot && permitProjectType === 'expand-lot') {
      notify('Pave Reserve Lot Expansion only applies to Station 4 — Reserve Lot.', 'error');
      return;
    }

    setPermitPitchedThisYear(true);
    const odds = Math.min(92, Math.max(30, councilApproval + 5));
    if (Math.random() * 100 < odds) {
      setApprovedPermits((prev) => [
        ...prev,
        { id: `perm-${Date.now()}`, stationId: st.id, projectType: permitProjectType }
      ]);
      addLog(`Town Council APPROVED zoning permit for ${proj.label} at ${st.name}.`);
      notify(`Permit Approved! Open Manage Station on ${st.name.split('—')[0].trim()} to build.`, 'success');
    } else {
      setCouncilApproval((a) => Math.max(20, a - 4));
      addLog(`Town Council tabled your expansion permit request for ${st.name}.`);
      notify('Town Council denied the expansion permit this year.', 'error');
    }
  };

  // Individual Apparatus Management Actions
  const handleMoveStation = (unitId, newStationId) => {
    const u = fleet.find((x) => x.id === unitId);
    const st = stations.find((s) => s.id === newStationId);
    if (!u || !st || u.stationId === newStationId) return;
    if (u.status === 'On Loan') {
      notify(`${u.callsign} is currently On Loan to ${u.loanedTo || 'another department'} and cannot be moved.`, 'error');
      return;
    }
    const capCheck = checkStationCapacity({
      st,
      category: u.category,
      fleet,
      buildQueue,
      excludeUnitId: unitId,
      includeQueue: true
    });
    if (!capCheck.ok) {
      notify(capCheck.reason, 'error');
      return;
    }
    setFleet((prev) =>
      prev.map((x) =>
        x.id === unitId
          ? { ...x, stationId: newStationId, role: st.isReserveLot ? 'Reserve' : x.role }
          : x
      )
    );
    if (st.isReserveLot) {
      notify(`${u.callsign} moved to Reserve Lot and automatically set to Reserve.`, 'success');
    }
  };

  const handleToggleRole = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    const st = stations.find((s) => s.id === u?.stationId);
    if (u?.status === 'On Loan') {
      notify(`${u.callsign} is currently On Loan and cannot change role until it returns.`, 'error');
      return;
    }
    if (st?.isReserveLot && u?.role === 'Reserve') {
      notify('Vehicles in the Reserve Lot stay on Reserve. Move this rig to Stations 1–3 to place it Frontline.', 'error');
      return;
    }
    setFleet((prev) =>
      prev.map((x) => (x.id === unitId ? { ...x, role: x.role === 'Frontline' ? 'Reserve' : 'Frontline' } : x))
    );
  };

  const handleShopOverhaul = (u) => {
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} before sending it to overhaul.`, 'error');
      return;
    }
    const cost = getOverhaulCost(u);
    if (operatingFund < cost) {
      notify(`Need ${fmtMoney(cost)} in Operating Fund for Shop Overhaul.`, 'error');
      return;
    }
    setOperatingFund((o) => o - cost);
    setFleet((prev) =>
      prev.map((x) =>
        x.id === u.id
          ? {
              ...x,
              status: 'In Shop',
              repairMonths: 2,
              breakdownTitle: 'Scheduled Shop Overhaul',
              pendingShopOutcome: { type: 'overhaul', condDelta: 16, maxCond: 92 }
            }
          : x
      )
    );
    addLog(`Sent ${u.callsign} for Shop Overhaul (${fmtMoney(cost)}, 2 months — +16% condition on completion).`);
    notify(`${u.callsign} sent to shop (2m • +16% condition when done).`, 'success');
  };

  const handleRefurbish = (u) => {
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} before refurbishing it.`, 'error');
      return;
    }
    const unitAge = Math.max(0, currentYear - u.year);
    if (unitAge < 5 && u.condition >= 90) {
      notify(`${u.callsign} is too new for an OEM Full Refurbishment.`, 'error');
      return;
    }
    const cost = getRefurbCost(u);
    if (capitalFund < cost) {
      notify(`Need ${fmtMoney(cost)} in Capital Fund for OEM Refurbishment.`, 'error');
      return;
    }
    setCapitalFund((c) => c - cost);
    const targetYear = Math.max(u.year, Math.min(currentYear - 1, u.year + 7));
    setFleet((prev) =>
      prev.map((x) =>
        x.id === u.id
          ? {
              ...x,
              status: 'In Shop',
              repairMonths: 5,
              breakdownTitle: 'OEM Full Refurbishment',
              pendingShopOutcome: { type: 'refurb', targetCond: 94, targetYear }
            }
          : x
      )
    );
    addLog(`Sent ${u.callsign} for OEM Refurbishment (${fmtMoney(cost)}, 5 months — restored to 94% on completion).`);
    notify(`${u.callsign} sent for full OEM refurbishment (5m)!`, 'success');
  };

  const handleRepaintToDept = (u) => {
    const cost = 18000;
    if (operatingFund < cost) {
      notify(`Need ${fmtMoney(cost)} in Operating Fund to repaint ${u.callsign}.`, 'error');
      return;
    }
    setOperatingFund((o) => o - cost);
    setFleet((prev) => prev.map((x) => (x.id === u.id ? { ...x, customLivery: null, isUsedPaint: false } : x)));
    addLog(`Repainted ${u.callsign} into Northbridge Fire-Rescue department livery (${fmtMoney(cost)}).`);
    notify(`${u.callsign} repainted to department colors!`, 'success');
  };

  const getDeptLiveryForCategory = (category) => (category === 'ambulance' ? emsLivery : livery);

  const handleApplyLiveries = ({
    nextFireLivery,
    nextEmsLivery,
    fireChanged,
    emsChanged,
    syncAllDeptRigs = false,
    repaintedRigs,
    totalCost
  }) => {
    if (totalCost > 0 && operatingFund < totalCost) {
      notify(`Need ${fmtMoney(totalCost)} in Operating Fund to repaint ${repaintedRigs} department rigs.`, 'error');
      return;
    }
    if (totalCost > 0) {
      setOperatingFund((o) => o - totalCost);
    }
    if (syncAllDeptRigs) {
      setFleet((prev) => prev.map((x) => (x.isUsedPaint ? x : { ...x, customLivery: null })));
    }
    setLivery(nextFireLivery);
    setEmsLivery(nextEmsLivery);
    setShowLiveryModal(false);

    if (totalCost > 0) {
      const scope =
        fireChanged && emsChanged ? 'Fire & EMS fleets' : fireChanged ? 'Fire fleet' : 'EMS fleet';
      addLog(`Repainted ${repaintedRigs} apparatus in ${scope} (${fmtMoney(totalCost)} Operating).`);
      notify(`Repainted ${repaintedRigs} rigs (${fmtShortMoney(totalCost)} Operating)!`, 'success');
    } else if (syncAllDeptRigs) {
      notify('All department apparatus synced to your Fleet Livery!', 'success');
    } else if (fireChanged || emsChanged) {
      notify('Department livery defaults updated!', 'success');
    } else {
      notify('Display settings saved.', 'success');
    }
  };

  const handleUpdateSingleUnitLivery = (unitId, patch) => {
    setFleet((prev) =>
      prev.map((x) => {
        if (x.id !== unitId) return x;
        const deptBase = getDeptLiveryForCategory(x.category);
        const base = x.customLivery ? { ...deptBase, ...x.customLivery } : { ...deptBase };
        return {
          ...x,
          customLivery: { ...base, ...patch }
        };
      })
    );
  };

  const handleResetSingleUnitLivery = (unitId) => {
    const target = fleet.find((x) => x.id === unitId);
    if (target?.isUsedPaint) {
      notify('Used apparatus require the $18k Repaint button to switch into Northbridge department colors.', 'error');
      return;
    }
    setFleet((prev) =>
      prev.map((x) => (x.id === unitId ? { ...x, customLivery: null } : x))
    );
    notify('Truck reset to Department Fleet Livery.', 'success');
  };

  const handleAuctionUnit = (u) => {
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} before auctioning it.`, 'error');
      return;
    }
    if (u.status === 'On Loan') {
      notify(`Cannot auction ${u.callsign} while it is On Loan (${u.loanMonths}m remaining).`, 'error');
      return;
    }
    if (u.status === 'In Shop') {
      notify(`Cannot auction ${u.callsign} while it is in the shop (${u.repairMonths}m remaining).`, 'error');
      return;
    }
    const val = getSalvageValue(u, currentYear);
    setCapitalFund((c) => c + val);
    setFleet((prev) => prev.filter((x) => x.id !== u.id));
    setRetiredFleet((prev) => [
      {
        id: u.id,
        callsign: u.callsign,
        year: u.year,
        brand: u.brand,
        model: u.model,
        category: u.category,
        disposition: 'Auctioned',
        retiredDate: `${currentMonthName} ${currentYear}`,
        retiredMonthIndex: monthIndex,
        finalMileage: u.mileage || 0,
        finalRuns: estimateUnitRunsFallback(u, currentYear),
        finalCondition: Math.round(u.condition || 0),
        refurbished: Boolean(u.refurbished),
        proceeds: val,
        buyerOrReason: 'Municipal Surplus Auction'
      },
      ...prev
    ]);
    setSelectedUnitId(null);
    addLog(`Retired & auctioned ${u.callsign} (${u.year} ${u.brand}) for ${fmtMoney(val)}.`);
    notify(`${u.callsign} sold at municipal auction for ${fmtMoney(val)}.`, 'success');
  };

  // Finance / Grants / Bond Actions
  const eligibleGrantUnits = useMemo(
    () =>
      fleet.filter(
        (u) =>
          currentYear - u.year >= 14 &&
          !grants.some((g) => g.unitId === u.id && (g.status === 'Pending' || g.status === 'Awarded'))
      ),
    [fleet, currentYear, grants]
  );

  const handleApplyGrant = () => {
    const u = eligibleGrantUnits.find((x) => x.id === grantUnitId) || eligibleGrantUnits[0];
    if (!u) {
      notify('No eligible apparatus (14+ years old) available for FEMA AFG grant.', 'error');
      return;
    }
    const age = currentYear - u.year;
    const estCost = isAerial(u.category)
      ? 1380000
      : isHeavyRescue(u.category)
      ? 1050000
      : u.category === 'ambulance'
      ? 320000
      : 860000;
    const federalShare = Math.round(estCost * 0.9);
    const chance = Math.min(76, Math.max(28, 34 + (age - 14) * 4 + (analytics.isoClass >= 4 ? 8 : 0)));

    setGrants((prev) => [
      {
        id: `gr-${Date.now()}`,
        unitId: u.id,
        targetCallsign: `${u.callsign} (${u.year} ${u.brand})`,
        federalShare,
        chance,
        monthsLeft: 6,
        status: 'Pending'
      },
      ...prev
    ]);
    setGrantUnitId('');
    addLog(`Submitted FEMA AFG Grant to replace ${u.callsign} (${chance}% approval odds, 6m review).`);
    notify(`FEMA AFG Grant submitted for ${u.callsign}!`, 'success');
  };

  const handlePitchBond = () => {
    if (bondPitchedThisYear) {
      notify('You already pitched a Capital Bond Referendum this fiscal year.', 'error');
      return;
    }
    setBondPitchedThisYear(true);
    const odds = Math.min(88, Math.max(20, councilApproval - 5));
    if (Math.random() * 100 < odds) {
      const award = 1200000;
      setCapitalFund((c) => c + award);
      setCouncilApproval((a) => Math.max(40, a - 6));
      addLog(`VOTERS APPROVED Capital Bond Referendum! +${fmtMoney(award)} deposited to Capital Fund.`);
      notify(`Bond Passed! +${fmtMoney(award)} Capital Funding!`, 'success');
    } else {
      setCouncilApproval((a) => Math.max(20, a - 8));
      addLog(`Town Council / Voters rejected the $1.2M Capital Bond proposal.`);
      notify('Bond Referendum failed at Town Council.', 'error');
    }
  };

  const handlePlanReplacement = (category, unitId = null) => {
    setBuilderCategory(category);
    setBuilderModelId(null);
    setBuilderQuantity(1);
    setPreferredReplaceUnitId(unitId || null);
    setActiveTab('procurement');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans pb-16">
      <Header
        currentMonthName={currentMonthName}
        currentYear={currentYear}
        capitalFund={capitalFund}
        operatingFund={operatingFund}
        isoClass={analytics.isoClass}
        lastSavedAt={lastSavedAt}
        activeTab={activeTab}
        buildQueueLength={buildQueue.length}
        hasPendingDecision={Boolean(activeDecision)}
        activeDeskCount={activeEffects.length + analytics.onLoanCount}
        onSelectTab={setActiveTab}
        onOpenSave={() => {
          setConfirmReset(false);
          setShowSaveModal(true);
        }}
        onOpenLivery={() => setShowLiveryModal(true)}
        onAdvanceMonth={handleAdvanceMonth}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-4 space-y-5">
        {/* COVERAGE GAP ALERT */}
        {analytics.coverageGaps.length > 0 && (
          <div className="bg-rose-950/70 border border-rose-500/60 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-100">
            <Icons.Alert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-rose-300">Active Coverage Gaps: </span>
              {analytics.coverageGaps.join(' • ')} — Promote a reserve unit or procure a replacement to protect your ISO Class!
            </div>
          </div>
        )}

        {activeTab === 'stations' && (
          <StationsTab
            fleet={fleet}
            buildQueue={buildQueue}
            stations={stations}
            leases={leases}
            retiredFleet={retiredFleet}
            stationCallStats={stationCallStats}
            lastMajorIncident={lastMajorIncident}
            onDismissMajorIncident={() => setLastMajorIncident(null)}
            stationsViewMode={stationsViewMode}
            setStationsViewMode={setStationsViewMode}
            analytics={analytics}
            pmLevel={pmLevel}
            councilApproval={councilApproval}
            monthIndex={monthIndex}
            currentYear={currentYear}
            livery={livery}
            emsLivery={emsLivery}
            logs={logs}
            getAuthorizedProjects={getAuthorizedProjects}
            onManageStation={setManagingStationId}
            onSelectUnit={setSelectedUnitId}
            onPlanReplacement={handlePlanReplacement}
          />
        )}

        {activeTab === 'procurement' && (
          <ProcurementTab
            fleet={fleet}
            stations={stations}
            buildQueue={buildQueue}
            marketListings={marketListings}
            livery={livery}
            emsLivery={emsLivery}
            currentYear={currentYear}
            standardization={standardization}
            monthlyOrderedBrands={monthlyOrderedBrands}
            activeEffects={activeEffects}
            selectedModel={selectedModel}
            builderQuote={builderQuote}
            builderBundleReason={builderBundleReason}
            builderLoyaltyInfo={builderLoyaltyInfo}
            builderCategory={builderCategory}
            setBuilderCategory={setBuilderCategory}
            builderModelId={builderModelId}
            setBuilderModelId={setBuilderModelId}
            builderCab={builderCab}
            setBuilderCab={setBuilderCab}
            builderPump={builderPump}
            setBuilderPump={setBuilderPump}
            builderTank={builderTank}
            setBuilderTank={setBuilderTank}
            builderBody={builderBody}
            setBuilderBody={setBuilderBody}
            builderQuantity={builderQuantity}
            setBuilderQuantity={setBuilderQuantity}
            builderPayment={builderPayment}
            setBuilderPayment={setBuilderPayment}
            preferredReplaceUnit={
              preferredReplaceUnitId ? fleet.find((u) => u.id === preferredReplaceUnitId) || null : null
            }
            onClearPreferredReplace={() => setPreferredReplaceUnitId(null)}
            onOpenCustomPurchase={handleOpenCustomPurchaseModal}
            onOpenMarketPurchase={handleOpenMarketPurchaseModal}
            onResetUsedMarket={handleResetUsedMarket}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceTab
            monthIndex={monthIndex}
            currentYear={currentYear}
            stations={stations}
            directives={directives}
            approvedPermits={approvedPermits}
            permitPitchedThisYear={permitPitchedThisYear}
            permitStationId={permitStationId}
            setPermitStationId={setPermitStationId}
            permitProjectType={permitProjectType}
            setPermitProjectType={setPermitProjectType}
            councilApproval={councilApproval}
            annualCapitalBudget={annualCapitalBudget}
            annualOperatingBudget={annualOperatingBudget}
            pmLevel={pmLevel}
            setPmLevel={setPmLevel}
            bondPitchedThisYear={bondPitchedThisYear}
            leases={leases}
            grants={grants}
            eligibleGrantUnits={eligibleGrantUnits}
            grantUnitId={grantUnitId}
            setGrantUnitId={setGrantUnitId}
            analytics={analytics}
            getDirectiveProgressFor={getDirectiveProgressFor}
            onManageStation={setManagingStationId}
            onClaimDirective={handleClaimDirective}
            onPetitionPermit={handlePetitionPermit}
            onPitchBond={handlePitchBond}
            onApplyGrant={handleApplyGrant}
          />
        )}
        {activeTab === 'desk' && (
          <ChiefsDeskTab
            activeDecision={activeDecision}
            activeEffects={activeEffects}
            fleet={fleet}
            decisionHistory={decisionHistory}
            onOpenDecisionModal={() => setShowDecisionModal(true)}
          />
        )}
      </main>

      <StationModal
        station={managingStation}
        fleet={fleet}
        buildQueue={buildQueue}
        authMap={managingStation ? getAuthorizedProjects(managingStation) : {}}
        onClose={() => setManagingStationId(null)}
        onOpenTownHall={() => {
          setManagingStationId(null);
          setActiveTab('finance');
        }}
        onStartProject={handleStartStationProject}
        onMoveUnitToReserveLot={(unitId) => handleMoveStation(unitId, 'st4')}
      />

      <UnitModal
        unit={selectedUnit}
        livery={livery}
        emsLivery={emsLivery}
        currentYear={currentYear}
        stations={stations}
        isDecisionTarget={Boolean(selectedUnit && activeDecision?.targetUnitId === selectedUnit.id)}
        incomingReplacement={
          selectedUnit ? buildQueue.find((b) => b.replacesUnitId === selectedUnit.id) || null : null
        }
        showUnitLiveryEditor={showUnitLiveryEditor}
        setShowUnitLiveryEditor={setShowUnitLiveryEditor}
        onClose={() => setSelectedUnitId(null)}
        onChangeCallsign={(unitId, value) =>
          setFleet((prev) => prev.map((x) => (x.id === unitId ? { ...x, callsign: value } : x)))
        }
        onChangeCabStyle={(unitId, value) =>
          setFleet((prev) => prev.map((x) => (x.id === unitId ? { ...x, cabStyle: value } : x)))
        }
        onMoveStation={handleMoveStation}
        onToggleRole={handleToggleRole}
        onUpdateUnitLivery={handleUpdateSingleUnitLivery}
        onResetUnitLivery={handleResetSingleUnitLivery}
        onRepaintToDept={handleRepaintToDept}
        onShopOverhaul={handleShopOverhaul}
        onRefurbish={handleRefurbish}
        onAuctionUnit={handleAuctionUnit}
      />

      <LiveryModal
        isOpen={showLiveryModal}
        livery={livery}
        emsLivery={emsLivery}
        fleet={fleet}
        operatingFund={operatingFund}
        currentYear={currentYear}
        onApplyLiveries={handleApplyLiveries}
        onClose={() => setShowLiveryModal(false)}
      />

      <DecisionModal
        decision={activeDecision}
        isOpen={showDecisionModal}
        fleet={fleet}
        capitalFund={capitalFund}
        operatingFund={operatingFund}
        onResolve={handleResolveDecision}
        onMinimize={() => setShowDecisionModal(false)}
      />

      <PurchaseAssignmentModal
        request={purchaseRequest}
        fleet={fleet}
        buildQueue={buildQueue}
        stations={stations}
        capitalFund={capitalFund}
        currentYear={currentYear}
        livery={livery}
        emsLivery={emsLivery}
        onClose={() => setPurchaseRequest(null)}
        onConfirm={handleConfirmPurchase}
      />

      <SaveModal
        isOpen={showSaveModal}
        currentMonthName={currentMonthName}
        currentYear={currentYear}
        fleetLength={fleet.length}
        lastSavedAt={lastSavedAt}
        exportedSaveCode={exportedSaveCode}
        saveCodeInput={saveCodeInput}
        setSaveCodeInput={setSaveCodeInput}
        confirmReset={confirmReset}
        setConfirmReset={setConfirmReset}
        onManualSave={handleManualSave}
        onCopySaveCode={handleCopySaveCode}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onLoadSaveCode={handleLoadSaveCode}
        onResetCareer={handleResetCareer}
        onClose={() => setShowSaveModal(false)}
      />
    </div>
  );
}

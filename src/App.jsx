import React, { useState, useMemo, useEffect, useRef } from 'react';

import { INITIAL_LOG_MESSAGE, MONTHS, SAVE_STORAGE_KEY } from './data/constants.js';
import { INITIAL_DIRECTIVES, INITIAL_STATIONS, STATION_PROJECTS } from './data/stations.js';
import { DEFAULT_LIVERY } from './data/liveries.js';
import { APPARATUS_MODELS } from './data/apparatus.js';
import { INITIAL_FLEET } from './data/initialFleet.js';

import {
  fmtMoney,
  fmtShortMoney,
  isAerial,
  isBrush,
  isCommandSuv,
  isEngine,
  isHazMat,
  isHeavyRescue,
  isTanker
} from './utils/format.js';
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
  isDirectiveUnlocked,
  validatePurchaseAssignments
} from './utils/fleet.js';
import {
  COLD_STORAGE_PREP_FEE,
  DONOR_STRIP_MONTHS,
  RECOMMISSION_MONTHS,
  YARD_STATION_ID,
  computeInHouseBayQuote,
  getBrokenAuctionValue,
  getDealerOutsourceCost,
  getOpenYardBayIndex,
  isUnitBlockedByAerialLift
} from './utils/yard.js';
import {
  computeOemStandardization,
  isOemStandardizable,
  normalizeFireBrand
} from './utils/standardization.js';
import {
  INITIAL_STATION_CALL_STATS,
  estimateUnitRunsFallback,
  rollInitialIncidentCooldown
} from './utils/incidents.js';
import {
  resolveChiefDecisionOutcome,
  rollInitialDecisionCooldown
} from './utils/decisions.js';
import {
  INITIAL_YEARLY_METRICS,
  clampStance,
  generateBudgetHearing,
  resolveBudgetVote
} from './utils/budgetHearing.js';
import {
  HALL_OF_FAME_CAP,
  INITIAL_CAREER_STATS,
  buildRetiredSnapshot,
  evaluateTrophies
} from './utils/career.js';
import { advanceMonthSimulation } from './utils/simulation.js';
import { decodeSaveCode, encodeSaveCode, hydrateSavePayload } from './utils/saveSystem.js';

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
import BudgetHearingModal from './components/BudgetHearingModal.jsx';

export default function App() {
  // Core Simulation State
  const [monthIndex, setMonthIndex] = useState(0); // 0 = Jan 2026
  const [capitalFund, setCapitalFund] = useState(1150000);
  const [operatingFund, setOperatingFund] = useState(340000);
  const [annualCapitalBudget, setAnnualCapitalBudget] = useState(650000);
  const [annualOperatingBudget, setAnnualOperatingBudget] = useState(420000);
  const [pmLevel, setPmLevel] = useState('standard'); // minimal | standard | premium
  const [councilApproval, setCouncilApproval] = useState(70);
  const [bondPitchedThisYear, setBondPitchedThisYear] = useState(false);

  const [stations, setStations] = useState(INITIAL_STATIONS);
  const [directives, setDirectives] = useState(INITIAL_DIRECTIVES);
  const [approvedPermits, setApprovedPermits] = useState([]);
  const [lastPermitYear, setLastPermitYear] = useState(null);
  const [permitStationId, setPermitStationId] = useState('st2');
  const [permitProjectType, setPermitProjectType] = useState('add-standard');

  const [fleet, setFleet] = useState(INITIAL_FLEET);
  const [retiredFleet, setRetiredFleet] = useState([]);
  const [donorPartsKits, setDonorPartsKits] = useState({});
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
  const [activeBudgetHearing, setActiveBudgetHearing] = useState(null);
  const [showBudgetHearingModal, setShowBudgetHearingModal] = useState(false);
  const [budgetHearingHistory, setBudgetHearingHistory] = useState([]);
  const [yearlyMetrics, setYearlyMetrics] = useState(INITIAL_YEARLY_METRICS);
  const [careerStats, setCareerStats] = useState(INITIAL_CAREER_STATS);
  const [unlockedTrophies, setUnlockedTrophies] = useState({});
  const [unreadTrophyCount, setUnreadTrophyCount] = useState(0);
  const [hallOfFameLegends, setHallOfFameLegends] = useState([]);
  const [marketListings, setMarketListings] = useState(() => generateMarketListings(2026));
  const [livery, setLivery] = useState(DEFAULT_LIVERY);
  const [emsLivery, setEmsLivery] = useState(DEFAULT_LIVERY);

  // UI Navigation & Modal State
  const [activeTab, setActiveTab] = useState('stations'); // stations | procurement | finance | desk
  const [stationsViewMode, setStationsViewMode] = useState('stations'); // stations | timeline
  const [deskViewMode, setDeskViewMode] = useState('desk'); // desk | career
  const suppressTrophyPopupsRef = useRef(true);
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
  const [builderUpfit, setBuilderUpfit] = useState('standard');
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
    annualCapitalBudget,
    annualOperatingBudget,
    pmLevel,
    councilApproval,
    bondPitchedThisYear,
    stations,
    directives,
    approvedPermits,
    lastPermitYear,
    fleet,
    retiredFleet,
    donorPartsKits,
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
    activeBudgetHearing,
    budgetHearingHistory,
    yearlyMetrics,
    careerStats,
    unlockedTrophies,
    hallOfFameLegends,
    marketListings,
    livery,
    emsLivery,
    logs
  });

  const applySavePayload = (data) => {
    const s = hydrateSavePayload(data);
    suppressTrophyPopupsRef.current = true;
    setMonthIndex(s.monthIndex);
    setCapitalFund(s.capitalFund);
    setOperatingFund(s.operatingFund);
    setAnnualCapitalBudget(s.annualCapitalBudget);
    setAnnualOperatingBudget(s.annualOperatingBudget);
    setPmLevel(s.pmLevel);
    setCouncilApproval(s.councilApproval);
    setBondPitchedThisYear(s.bondPitchedThisYear);
    setStations(s.stations);
    setDirectives(s.directives);
    setApprovedPermits(s.approvedPermits);
    setLastPermitYear(s.lastPermitYear);
    setFleet(s.fleet);
    setBuildQueue(s.buildQueue);
    setRetiredFleet(s.retiredFleet);
    setDonorPartsKits(s.donorPartsKits);
    setLeases(s.leases);
    setGrants(s.grants);
    setMonthlyOrderedBrands(s.monthlyOrderedBrands);
    setStationCallStats(s.stationCallStats);
    setNextIncidentCooldown(s.nextIncidentCooldown);
    setLastMajorIncident(s.lastMajorIncident);
    setActiveDecision(s.activeDecision);
    setShowDecisionModal(false);
    setNextDecisionCooldown(s.nextDecisionCooldown);
    setLastDecisionId(s.lastDecisionId);
    setDecisionHistory(s.decisionHistory);
    setActiveEffects(s.activeEffects);
    setActiveBudgetHearing(s.activeBudgetHearing);
    setShowBudgetHearingModal(false);
    setBudgetHearingHistory(s.budgetHearingHistory);
    setYearlyMetrics(s.yearlyMetrics);
    setCareerStats(s.careerStats);
    setUnlockedTrophies(s.unlockedTrophies);
    setUnreadTrophyCount(0);
    setHallOfFameLegends(s.hallOfFameLegends);
    setMarketListings(s.marketListings);
    setLivery(s.livery);
    setEmsLivery(s.emsLivery);
    setLogs(s.logs);
    setSelectedUnitId(null);
    setManagingStationId(null);
    setPurchaseRequest(null);
    setPreferredReplaceUnitId(null);
    setLastSavedAt(s.savedAt);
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
    annualCapitalBudget,
    annualOperatingBudget,
    pmLevel,
    councilApproval,
    bondPitchedThisYear,
    stations,
    directives,
    approvedPermits,
    lastPermitYear,
    fleet,
    retiredFleet,
    donorPartsKits,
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
    activeBudgetHearing,
    budgetHearingHistory,
    yearlyMetrics,
    careerStats,
    unlockedTrophies,
    hallOfFameLegends,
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
    setAnnualCapitalBudget(650000);
    setAnnualOperatingBudget(420000);
    setPmLevel('standard');
    setCouncilApproval(70);
    setBondPitchedThisYear(false);
    setStations(INITIAL_STATIONS);
    setDirectives(INITIAL_DIRECTIVES);
    setApprovedPermits([]);
    setLastPermitYear(null);
    setFleet(INITIAL_FLEET);
    setRetiredFleet([]);
    setDonorPartsKits({});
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
    setActiveBudgetHearing(null);
    setShowBudgetHearingModal(false);
    setBudgetHearingHistory([]);
    setYearlyMetrics(INITIAL_YEARLY_METRICS);
    setCareerStats(INITIAL_CAREER_STATS);
    setUnlockedTrophies({});
    setUnreadTrophyCount(0);
    setHallOfFameLegends([]);
    setDeskViewMode('desk');
    suppressTrophyPopupsRef.current = false;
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
    getAuthorizedProjectsForStation({ st, directives, approvedPermits, monthIndex, fleet, stations });

  const getDirectiveProgressFor = (directive) =>
    getDirectiveProgress({ directive, stations, fleet });

  const isDirectiveUnlockedFor = (directive) =>
    isDirectiveUnlocked({ directive, monthIndex, fleet, stations });

  // OEM Standardization & Multi-Unit Checkout Computations
  const standardization = useMemo(() => computeOemStandardization(fleet), [fleet]);
  const isSelectedStandardizable = isOemStandardizable(selectedModel.category);
  const effectiveBuilderQty = isSelectedStandardizable ? builderQuantity : 1;
  const selectedBrandNorm = isSelectedStandardizable ? normalizeFireBrand(selectedModel.brand) : null;
  const builderLoyaltyInfo = isSelectedStandardizable ? standardization.getBrandInfo(selectedBrandNorm) : null;
  const isSameMonthBrandBundle = isSelectedStandardizable && monthlyOrderedBrands.includes(selectedBrandNorm);
  const builderBundleDiscountPct =
    isSelectedStandardizable && (effectiveBuilderQty >= 2 || isSameMonthBrandBundle) ? 5 : 0;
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
        builderUpfit,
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
      builderUpfit,
      effectiveBuilderQty,
      builderLoyaltyInfo,
      builderBundleDiscountPct,
      supplyCrunchActive
    ]
  );

  // Fleet Coverage, Reserve Backfilling, Town Mandates & ISO Calculation
  const analytics = useMemo(
    () => computeFleetAnalytics({ fleet, stations, currentYear, monthIndex, leases, activeEffects }),
    [fleet, stations, currentYear, monthIndex, leases, activeEffects]
  );

  // Sync peak career metrics (Best ISO Class, Peak Approval, Peak Fleet Size)
  useEffect(() => {
    if (!saveHydrated) return;
    setCareerStats((prev) => {
      const curIso = analytics.isoClass || 6;
      const isoImproved = curIso < (prev.bestIsoClass || 6);
      const approvalImproved = councilApproval > (prev.peakApproval || 70);
      const fleetImproved = fleet.length > (prev.peakFleetSize || 8);
      if (!isoImproved && !approvalImproved && !fleetImproved) return prev;
      return {
        ...prev,
        bestIsoClass: isoImproved ? curIso : prev.bestIsoClass,
        bestIsoDate: isoImproved ? `${currentMonthName} ${currentYear}` : prev.bestIsoDate,
        peakApproval: Math.max(prev.peakApproval || 70, councilApproval),
        peakFleetSize: Math.max(prev.peakFleetSize || 8, fleet.length)
      };
    });
  }, [saveHydrated, analytics.isoClass, councilApproval, fleet.length, currentMonthName, currentYear]);

  // Live Department Trophy Evaluation (+1% Council Approval celebration bonus per newly earned plaque)
  useEffect(() => {
    if (!saveHydrated) return;
    const { nextUnlocked, newlyUnlocked } = evaluateTrophies({
      unlockedTrophies,
      monthLabel: `${currentMonthName} ${currentYear}`,
      careerStats,
      fleet,
      stations,
      analytics,
      standardization
    });
    if (newlyUnlocked.length > 0) {
      setUnlockedTrophies(nextUnlocked);
      if (!suppressTrophyPopupsRef.current) {
        setCouncilApproval((a) => Math.min(100, a + newlyUnlocked.length));
        setUnreadTrophyCount((c) => c + newlyUnlocked.length);
        newlyUnlocked.forEach((t) => {
          setLogs((prev) =>
            [
              `${currentMonthName} ${currentYear}: TROPHY UNLOCKED — ${t.title} (${t.tier.toUpperCase()})! +1% Council Approval.`,
              ...prev
            ].slice(0, 40)
          );
        });
        if (newlyUnlocked.length === 1) {
          notify(`Trophy Unlocked: ${newlyUnlocked[0].title}! (+1% Approval)`, 'success');
        } else {
          notify(
            `${newlyUnlocked.length} Trophies Unlocked (${newlyUnlocked.map((t) => t.title).join(', ')})! (+${newlyUnlocked.length}% Approval)`,
            'success'
          );
        }
      }
    }
    if (suppressTrophyPopupsRef.current) {
      suppressTrophyPopupsRef.current = false;
    }
  }, [
    saveHydrated,
    unlockedTrophies,
    careerStats,
    fleet,
    stations,
    analytics,
    standardization,
    currentMonthName,
    currentYear
  ]);

  // Clear unread trophy badge once user opens Career & Trophy Room
  useEffect(() => {
    if (activeTab === 'desk' && deskViewMode === 'career' && unreadTrophyCount > 0) {
      setUnreadTrophyCount(0);
    }
  }, [activeTab, deskViewMode, unreadTrophyCount]);

  // Advance Month & Fast-Forward Simulation
  const runSimulationSteps = (maxMonths = 1) => {
    if (activeBudgetHearing) {
      setShowBudgetHearingModal(true);
      notify(`Complete the FY ${activeBudgetHearing.fiscalYear} Town Council Budget Hearing before advancing!`, 'error');
      return;
    }
    if (activeDecision) {
      setShowDecisionModal(true);
      notify(`Resolve "${activeDecision.title}" on the Chief's Desk before advancing!`, 'error');
      return;
    }

    let curMonthIdx = monthIndex;
    let curCap = capitalFund;
    let curOp = operatingFund;
    let curApproval = councilApproval;
    let curStations = stations;
    let curFleet = fleet;
    let curDonorKits = donorPartsKits;
    let curNewlyRetired = [];
    let curQueue = buildQueue;
    let curLeases = leases;
    let curGrants = grants;
    let curCallStats = stationCallStats;
    let curIncCooldown = nextIncidentCooldown;
    let curEffects = activeEffects;
    let curDecCooldown = nextDecisionCooldown;
    let curYearlyMetrics = yearlyMetrics;
    let curCareerStats = careerStats;
    let curMarket = null;
    let resetFlags = false;
    let latestMajorIncident = null;
    let triggeredDecision = null;
    let createdHearing = null;
    let lastMonthLabel = `${currentMonthName} ${currentYear}`;
    let lastStopReasons = [];
    const collectedLogs = [];
    let monthsStepped = 0;

    for (let step = 0; step < maxMonths; step++) {
      const stepYear = 2026 + Math.floor(curMonthIdx / 12);
      const stepAnalytics = computeFleetAnalytics({
        fleet: curFleet,
        stations: curStations,
        currentYear: stepYear,
        monthIndex: curMonthIdx,
        leases: curLeases,
        activeEffects: curEffects
      });

      const res = advanceMonthSimulation({
        monthIndex: curMonthIdx,
        capitalFund: curCap,
        operatingFund: curOp,
        annualCapitalBudget,
        annualOperatingBudget,
        pmLevel,
        councilApproval: curApproval,
        stations: curStations,
        directives,
        fleet: curFleet,
        buildQueue: curQueue,
        leases: curLeases,
        grants: curGrants,
        coverageGapsCount: stepAnalytics.coverageGaps.length,
        isoClass: stepAnalytics.isoClass,
        nextIncidentCooldown: curIncCooldown,
        activeEffects: curEffects,
        nextDecisionCooldown: curDecCooldown,
        lastDecisionId,
        yearlyMetrics: curYearlyMetrics,
        donorPartsKits: curDonorKits,
        careerStats: curCareerStats
      });

      monthsStepped += 1;
      curMonthIdx = res.nextMonthIdx;
      lastMonthLabel = res.nextMonthLabel;
      curCap = res.nextCap;
      curOp = res.nextOp;
      curApproval = res.nextApproval;
      curStations = res.updatedStations;
      curFleet = res.finalFleet;
      if (res.updatedDonorPartsKits) curDonorKits = res.updatedDonorPartsKits;
      if (Array.isArray(res.newlyRetired) && res.newlyRetired.length > 0) {
        curNewlyRetired = [...res.newlyRetired, ...curNewlyRetired];
      }
      curQueue = res.remainingQueue;
      curLeases = res.updatedLeases;
      curGrants = res.updatedGrants;
      curCallStats = res.nextStationCallStats;
      curIncCooldown = res.updatedIncidentCooldown;
      curEffects = res.updatedEffects;
      curDecCooldown = res.updatedDecisionCooldown;
      curYearlyMetrics = res.nextYearlyMetrics;
      if (res.nextCareerStats) curCareerStats = res.nextCareerStats;
      if (res.resetAnnualFlags) resetFlags = true;
      if (res.refreshedMarket) curMarket = res.refreshedMarket;
      if (res.majorIncidentReport) latestMajorIncident = res.majorIncidentReport;
      if (res.triggeredDecision) triggeredDecision = res.triggeredDecision;

      if (res.newEvents.length > 0) {
        collectedLogs.unshift(...res.newEvents.map((e) => `${res.nextMonthLabel}: ${e}`));
      }

      if (res.triggerBudgetHearing) {
        const postAnalytics = computeFleetAnalytics({
          fleet: curFleet,
          stations: curStations,
          currentYear: res.nextYear,
          monthIndex: res.nextMonthIdx,
          leases: curLeases,
          activeEffects: curEffects
        });
        createdHearing = generateBudgetHearing({
          fiscalYear: res.nextYear,
          fleet: curFleet,
          buildQueue: curQueue,
          leases: curLeases,
          operatingFund: curOp,
          capitalFund: curCap,
          annualCapitalBudget,
          annualOperatingBudget,
          pmLevel,
          councilApproval: curApproval,
          analytics: postAnalytics,
          yearlyMetrics: curYearlyMetrics
        });
        lastStopReasons = res.stopReasons;
        break;
      }

      if (res.triggeredDecision || (Array.isArray(res.stopReasons) && res.stopReasons.length > 0)) {
        lastStopReasons = res.stopReasons || [];
        break;
      }
    }

    if (resetFlags) {
      setBondPitchedThisYear(false);
    }
    if (curMarket) {
      setMarketListings(curMarket);
    }

    setMonthIndex(curMonthIdx);
    setCapitalFund(curCap);
    setOperatingFund(curOp);
    setCouncilApproval(curApproval);
    setStations(curStations);
    setFleet(curFleet);
    setDonorPartsKits(curDonorKits);
    if (curNewlyRetired.length > 0) {
      setRetiredFleet((prev) => [...curNewlyRetired, ...prev]);
    }
    setBuildQueue(curQueue);
    setLeases(curLeases);
    setGrants(curGrants);
    setMonthlyOrderedBrands([]);
    setStationCallStats(curCallStats);
    setNextIncidentCooldown(curIncCooldown);
    setLastMajorIncident(latestMajorIncident);
    setActiveEffects(curEffects);
    setNextDecisionCooldown(curDecCooldown);
    setYearlyMetrics(curYearlyMetrics);
    setCareerStats(curCareerStats);

    if (createdHearing) {
      setActiveBudgetHearing(createdHearing);
      setShowBudgetHearingModal(true);
    } else if (triggeredDecision) {
      setActiveDecision(triggeredDecision);
      setShowDecisionModal(true);
    }

    if (collectedLogs.length > 0) {
      setLogs((prev) => [...collectedLogs, ...prev].slice(0, 40));
    }

    if (maxMonths > 1) {
      if (lastStopReasons.length > 0) {
        notify(
          `Skipped ${monthsStepped}m to ${lastMonthLabel} — Stopped: ${lastStopReasons[0]}`,
          lastStopReasons[0].includes('Breakdown') ||
            lastStopReasons[0].includes('Catastrophic') ||
            lastStopReasons[0].includes('Deficit')
            ? 'error'
            : 'success'
        );
      } else {
        notify(`Fast-forwarded ${monthsStepped} quiet months to ${lastMonthLabel}.`, 'info');
      }
    } else if (collectedLogs.length > 0) {
      const topEvent = collectedLogs[0].replace(/^[^:]+:\s*/, '');
      notify(
        topEvent,
        topEvent.includes('CRITICAL') || topEvent.includes('BREAKDOWN') || topEvent.includes('Shortfall')
          ? 'error'
          : 'success'
      );
    }
  };

  const handleAdvanceMonth = () => runSimulationSteps(1);
  const handleFastForward = () => runSimulationSteps(6);

  // Annual Town Council Budget Hearing Handlers
  const handleUpdateBudgetHearing = (patch) => {
    setActiveBudgetHearing((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleAnswerBudgetQuestion = (option) => {
    setActiveBudgetHearing((prev) => {
      if (!prev || prev.phase !== 'qa') return prev;
      const qIdx = prev.questionIndex;
      if (prev.qaLog[qIdx]) return prev;
      const nextStances = { ...prev.stances };
      Object.entries(option.shifts || {}).forEach(([cid, delta]) => {
        nextStances[cid] = clampStance((nextStances[cid] ?? 0) + delta);
      });
      const nextQaLog = [...prev.qaLog];
      nextQaLog[qIdx] = {
        questionId: prev.questions[qIdx]?.id,
        optionId: option.id,
        optionLabel: option.label,
        shifts: option.shifts || {},
        reaction: option.reaction
      };
      return {
        ...prev,
        stances: nextStances,
        qaLog: nextQaLog
      };
    });
  };

  const handleNextBudgetQuestion = () => {
    setActiveBudgetHearing((prev) => {
      if (!prev || prev.phase !== 'qa') return prev;
      if (prev.questionIndex + 1 < prev.questions.length) {
        return { ...prev, questionIndex: prev.questionIndex + 1 };
      }
      return { ...prev, phase: 'proposal' };
    });
  };

  const handleCallBudgetVote = () => {
    setActiveBudgetHearing((prev) => {
      if (!prev || prev.phase !== 'proposal') return prev;
      const result = resolveBudgetVote({
        stances: prev.stances,
        tierId: prev.selectedTierId,
        splitId: prev.selectedSplitId,
        annualCapitalBudget,
        annualOperatingBudget
      });
      return {
        ...prev,
        phase: 'result',
        voteResult: result
      };
    });
  };

  const handleFinalizeBudgetHearing = () => {
    if (!activeBudgetHearing?.voteResult) return;
    const h = activeBudgetHearing;
    const res = h.voteResult;

    const leaseDue = leases.reduce((s, l) => s + (l.annualPayment || 0), 0);
    setCapitalFund((c) => c + res.capitalAward - leaseDue);
    setOperatingFund((o) => o + res.operatingAward);
    if (res.permanentCapRaise > 0) {
      setAnnualCapitalBudget((b) => b + res.permanentCapRaise);
    }
    if (leases.length > 0) {
      setLeases((prev) =>
        prev.map((l) => ({ ...l, yearsLeft: l.yearsLeft - 1 })).filter((l) => l.yearsLeft > 0)
      );
    }
    setCouncilApproval((a) => Math.max(15, Math.min(100, a + res.approvalDelta)));

    setBudgetHearingHistory((prev) =>
      [
        {
          id: h.id,
          fiscalYear: h.fiscalYear,
          yesCount: res.yesCount,
          noCount: res.noCount,
          outcome: res.outcome,
          tierLabel: res.tierLabel,
          splitLabel: res.splitLabel,
          capitalAward: res.capitalAward,
          operatingAward: res.operatingAward,
          permanentCapRaise: res.permanentCapRaise,
          unanimousBonusCapital: res.unanimousBonusCapital,
          approvalDelta: res.approvalDelta,
          summary: res.summary
        },
        ...prev
      ].slice(0, 25)
    );

    setYearlyMetrics({
      ...INITIAL_YEARLY_METRICS,
      startingIsoClass: analytics.isoClass
    });
    setCareerStats((prev) => {
      const nextPassStreak = res.passed ? (prev.budgetPassStreak || 0) + 1 : 0;
      return {
        ...prev,
        budgetHearingsTotal: (prev.budgetHearingsTotal || 0) + 1,
        budgetHearingsPassed: (prev.budgetHearingsPassed || 0) + (res.passed ? 1 : 0),
        budgetHearingsUnanimous: (prev.budgetHearingsUnanimous || 0) + (res.yesCount === 5 ? 1 : 0),
        budgetPassStreak: nextPassStreak,
        bestBudgetPassStreak: Math.max(prev.bestBudgetPassStreak || 0, nextPassStreak)
      };
    });

    const leaseLog = leaseDue > 0 ? ` Paid ${fmtMoney(leaseDue)} in annual leases.` : '';
    addLog(
      `FY ${h.fiscalYear} BUDGET HEARING (${res.yesCount}–${res.noCount}): +${fmtShortMoney(res.capitalAward)} Cap, +${fmtShortMoney(res.operatingAward)} Op${
        res.permanentCapRaise > 0 ? `, +${fmtShortMoney(res.permanentCapRaise)}/yr base` : ''
      }.${leaseLog}`
    );
    notify(res.summary, res.passed ? 'success' : 'error');

    setActiveBudgetHearing(null);
    setShowBudgetHearingModal(false);
  };

  // Resolve Chief's Desk Interactive Decision
  const handleResolveDecision = (optionId, meta = {}) => {
    if (!activeDecision) return;
    const dec = activeDecision;
    const res = resolveChiefDecisionOutcome({
      decision: dec,
      optionId,
      meta,
      fleet,
      stations,
      capitalFund,
      operatingFund,
      councilApproval,
      avgFrontlineCond: analytics.avgCond,
      currentMonthName,
      currentYear,
      monthIndex
    });
    if (res.error) {
      notify(res.error, 'error');
      return;
    }

    if (res.capDelta) setCapitalFund((c) => c + res.capDelta);
    if (res.opDelta) setOperatingFund((o) => o + res.opDelta);
    if (res.nextApproval !== councilApproval) setCouncilApproval(res.nextApproval);
    if (res.nextFleet) setFleet(res.nextFleet);
    if (res.newRetiredRecord) setRetiredFleet((prev) => [res.newRetiredRecord, ...prev]);
    if (res.removedUnitId) {
      if (selectedUnitId === res.removedUnitId) setSelectedUnitId(null);
      setActiveEffects((prev) => prev.filter((e) => !(e.type === 'recall-risk' && e.unitId === res.removedUnitId)));
      setBuildQueue((prev) =>
        prev.map((ord) =>
          ord.replacesUnitId === res.removedUnitId
            ? { ...ord, replacesUnitId: null, replacesCallsign: null, replaceDisposition: null }
            : ord
        )
      );
    }
    if (res.addedEffect) setActiveEffects((prev) => [...prev, res.addedEffect]);
    if (res.addedMarketListing) setMarketListings((prev) => [res.addedMarketListing, ...prev]);
    if (res.mutualAidDelta) {
      setCareerStats((prev) => ({
        ...prev,
        mutualAidActionsCompleted: (prev.mutualAidActionsCompleted || 0) + res.mutualAidDelta
      }));
    }

    setDecisionHistory((prev) =>
      [
        {
          id: `dh-${Date.now()}`,
          decisionId: dec.id,
          monthLabel: dec.monthLabel || `${currentMonthName} ${currentYear}`,
          title: dec.title,
          townName: dec.townName || null,
          choiceLabel: res.choiceLabel,
          outcome: res.outcomeSummary
        },
        ...prev
      ].slice(0, 40)
    );
    setLastDecisionId(dec.id);
    setActiveDecision(null);
    setShowDecisionModal(false);

    addLog(`CHIEF DECISION — ${dec.title}: ${res.choiceLabel} (${res.outcomeSummary}).`);
    notify(`${dec.title}: ${res.outcomeSummary}`, res.tone);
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
      builderUpfit,
      builderTank,
      builderPump,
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
      setCareerStats((prev) => ({
        ...prev,
        totalCapitalSpent: (prev.totalCapitalSpent || 0) + (quote.totalCost || upfront)
      }));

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
          pumpGpm:
            model.category === 'ambulance' ||
            isHeavyRescue(model.category) ||
            isHazMat(model.category) ||
            isCommandSuv(model.category)
              ? undefined
              : isBrush(model.category)
              ? model.defaultPump
              : builderPump,
          tankGal:
            isEngine(model.category) || isBrush(model.category) || isTanker(model.category)
              ? builderTank
              : undefined,
          aerialHeight: model.aerialHeight,
          upfitOption:
            isBrush(model.category) || isHazMat(model.category) || isCommandSuv(model.category)
              ? purchaseRequest.builderUpfit || 'standard'
              : 'standard',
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

      if (isOemStandardizable(model.category)) {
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
      setCareerStats((prev) => ({
        ...prev,
        unitsPurchasedUsed: (prev.unitsPurchasedUsed || 0) + 1,
        totalCapitalSpent: (prev.totalCapitalSpent || 0) + (listing.price || 0)
      }));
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
          upfitOption: listing.upfitOption || 'standard',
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
      upfitOption: listing.upfitOption || 'standard',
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
          buildRetiredSnapshot(targetUnit, {
            disposition: 'Auctioned',
            retiredDate: `${currentMonthName} ${currentYear}`,
            retiredMonthIndex: monthIndex,
            finalMileage: targetUnit.mileage || 0,
            finalRuns: estimateUnitRunsFallback(targetUnit, currentYear),
            finalCondition: Math.round(targetUnit.condition || 0),
            proceeds: salvage,
            buyerOrReason: `Replaced by ${newUnit.callsign} (Surplus Auction)`
          }),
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
          `Purchased used ${listing.year} ${listing.brand} ${listing.model} (${newUnit.callsign}) for ${fmtMoney(listing.price)} replacing ${targetUnit.callsign}; old rig moved to The Yard (Ready-Line)${
            renamedOld !== targetUnit.callsign ? ` as ${renamedOld}` : ''
          }.`
        );
        notify(
          `${newUnit.callsign} replaced ${targetUnit.callsign} at ${destStation?.name}! Old rig moved to The Yard${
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

    setCareerStats((prev) => ({
      ...prev,
      unitsPurchasedUsed: (prev.unitsPurchasedUsed || 0) + 1,
      totalCapitalSpent: (prev.totalCapitalSpent || 0) + (listing.price || 0)
    }));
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

    const otherActiveBuild = stations.find((s) => s.construction);
    if (otherActiveBuild) {
      notify(
        otherActiveBuild.id === st.id
          ? `${st.name} already has construction underway.`
          : `Only 1 station project can run town-wide at a time (${otherActiveBuild.name.split('—')[0].trim()} has ${otherActiveBuild.construction.monthsRemaining}m left).`,
        'error'
      );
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
    if (projectType === 'yard-aerial-lift' && st.hasAerialLift) {
      notify('The Yard already has the Heavy Aerial Lift & Pit installed.', 'error');
      return;
    }
    if (projectType === 'yard-bay3' && (st.maintenanceBays || 2) >= (st.maxMaintenanceBays || 3)) {
      notify('The Yard already operates all 3 Heavy Maintenance Bays.', 'error');
      return;
    }

    if (proj.disruptedBays > 0) {
      const occ = getStationOccupancy({ st, fleet, buildQueue, includeQueue: true });
      if (occ.usedBays > st.bays - proj.disruptedBays) {
        notify(`This upgrade closes 1 bay during construction! Move a truck to The Yard first.`, 'error');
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

  const permitCooldownActive = lastPermitYear !== null && currentYear - lastPermitYear < 2;
  const nextPermitAvailableYear = lastPermitYear !== null ? lastPermitYear + 2 : currentYear;

  const handlePetitionPermit = () => {
    if (permitCooldownActive) {
      notify(`Zoning expansion permits can only be petitioned once every 2 fiscal years (next available in FY ${nextPermitAvailableYear}).`, 'error');
      return;
    }
    const st = stations.find((s) => s.id === permitStationId);
    const proj = STATION_PROJECTS[permitProjectType];
    if (!st || !proj) return;

    if (st.isReserveLot) {
      notify('Upgrades at The Yard (Heavy Aerial Lift & Bay 3 Expansion) are unlocked via Town Council Capital Directives.', 'error');
      return;
    }

    setLastPermitYear(currentYear);
    const odds = Math.min(86, Math.max(25, councilApproval));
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

  // Individual Apparatus Management & The Yard Triage Actions
  const handleMoveStation = (unitId, newStationId) => {
    const u = fleet.find((x) => x.id === unitId);
    const st = stations.find((s) => s.id === newStationId);
    if (!u || !st || u.stationId === newStationId) return;
    if (u.status === 'On Loan') {
      notify(`${u.callsign} is currently On Loan to ${u.loanedTo || 'another department'} and cannot be moved.`, 'error');
      return;
    }
    if (u.status === 'Parts Donor') {
      notify(`${u.callsign} is locked in The Yard as an irreversible Parts Donor (${u.donorMonths || 1}m left).`, 'error');
      return;
    }
    if (u.status === 'Cold Storage') {
      notify(`${u.callsign} is mothballed in Cold Storage — recommission it (1m prep) before deploying to a station.`, 'error');
      return;
    }
    if (u.status === 'Recommissioning') {
      notify(`${u.callsign} is recommissioning from Cold Storage (${u.recommissionMonths || 1}m left).`, 'error');
      return;
    }
    if (u.status === 'In Shop') {
      notify(`${u.callsign} is currently in active repair/refurbishment and cannot be reassigned until work completes.`, 'error');
      return;
    }
    if (u.status === 'Pending Repair' && !st.isReserveLot) {
      notify(`${u.callsign} is awaiting repair — you can move it to The Yard (to strip or store) or complete repairs before deploying to a station.`, 'error');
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
    const leavingYard = u.stationId === YARD_STATION_ID && !st.isReserveLot;
    setFleet((prev) =>
      prev.map((x) =>
        x.id === unitId
          ? {
              ...x,
              stationId: newStationId,
              role: st.isReserveLot ? 'Reserve' : leavingYard ? 'Frontline' : x.role
            }
          : x
      )
    );
    // Keep any incoming replacement order synced to the truck's new station
    setBuildQueue((prev) =>
      prev.some((ord) => ord.replacesUnitId === unitId)
        ? prev.map((ord) =>
            ord.replacesUnitId === unitId ? { ...ord, stationId: newStationId } : ord
          )
        : prev
    );
    if (st.isReserveLot) {
      notify(
        `${u.callsign} moved to The Yard (${u.status === 'Pending Repair' ? 'Pending Repair' : 'Ready-Line Reserve'}).`,
        'success'
      );
    } else if (leavingYard) {
      notify(`${u.callsign} deployed from The Yard to ${st.name.split('—')[0].trim()} (Frontline).`, 'success');
    }
  };

  const handleToggleRole = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    const st = stations.find((s) => s.id === u?.stationId);
    if (!u) return;
    if (u.status === 'On Loan') {
      notify(`${u.callsign} is currently On Loan and cannot change role until it returns.`, 'error');
      return;
    }
    if (u.status === 'Parts Donor' || u.status === 'Cold Storage' || u.status === 'Recommissioning') {
      notify(`${u.callsign} cannot switch role while in ${u.status}.`, 'error');
      return;
    }
    if (st?.isReserveLot && u.role === 'Reserve') {
      notify('Vehicles parked at The Yard stay on Reserve. Move this rig to Stations 1–3 to place it Frontline.', 'error');
      return;
    }
    setFleet((prev) =>
      prev.map((x) => (x.id === unitId ? { ...x, role: x.role === 'Frontline' ? 'Reserve' : 'Frontline' } : x))
    );
  };

  // The Yard: Maintenance Bay Intake, Swap to Lift & OEM Dealer Outsourcing
  const consumeDonorKit = (brand) => {
    setDonorPartsKits((prev) => {
      const cur = Number(prev?.[brand]) || 0;
      if (cur <= 1) {
        const next = { ...(prev || {}) };
        delete next[brand];
        return next;
      }
      return { ...(prev || {}), [brand]: cur - 1 };
    });
    setCareerStats((prev) => ({
      ...prev,
      donorKitsUsed: (prev.donorKitsUsed || 0) + 1
    }));
  };

  const handleAssignToYardBay = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    if (!u || u.status !== 'Pending Repair') return;

    if (isUnitBlockedByAerialLift(u, stations)) {
      notify(
        `${u.callsign} is an Aerial/Tower — install the Heavy Aerial Lift & Pit at The Yard or Outsource to OEM Dealer.`,
        'error'
      );
      return;
    }

    const openBay = getOpenYardBayIndex(fleet, stations);
    if (!openBay) {
      notify('All Yard Maintenance Bays are occupied — use Swap to Lift or Outsource to OEM Dealer.', 'error');
      return;
    }

    const quote = computeInHouseBayQuote({
      unit: u,
      baseCost: u.shopBaseCost || 0,
      baseMonths: u.repairMonths || 1,
      donorPartsKits,
      standardization,
      alreadyPaid: Boolean(u.shopPaid),
      alreadyAppliedDonorKit: Boolean(u.donorKitApplied)
    });

    const fund = u.shopCostFund || 'operating';
    if (quote.finalCost > 0) {
      if (fund === 'capital') {
        if (capitalFund < quote.finalCost) {
          notify(`Need ${fmtMoney(quote.finalCost)} in Capital Fund to start ${u.callsign}'s refurbishment.`, 'error');
          return;
        }
        setCapitalFund((c) => c - quote.finalCost);
      } else {
        if (u.shopJobType !== 'breakdown' && operatingFund < quote.finalCost) {
          notify(`Need ${fmtMoney(quote.finalCost)} in Operating Fund to start ${u.callsign}'s shop work.`, 'error');
          return;
        }
        setOperatingFund((o) => o - quote.finalCost);
      }
    }

    if (quote.usesDonorKit) {
      consumeDonorKit(u.brand);
    }

    setFleet((prev) =>
      prev.map((x) =>
        x.id === u.id
          ? {
              ...x,
              status: 'In Shop',
              shopLocation: 'yard-bay',
              shopBayIndex: openBay,
              repairMonths: quote.finalMonths,
              repairTotalMonths: x.shopPaid ? x.repairTotalMonths || quote.finalMonths : quote.finalMonths,
              shopPaid: true,
              donorKitApplied: Boolean(x.donorKitApplied) || quote.usesDonorKit
            }
          : x
      )
    );

    const perkNotes = [];
    if (quote.usesDonorKit) perkNotes.push(`${u.brand} Donor Kit (-25% / -1m)`);
    if (quote.tier2SavedMonths > 0) perkNotes.push(`Tier 2 ${u.brand} parts (-${quote.tier2SavedMonths}m)`);
    const perkSuffix = perkNotes.length > 0 ? ` [${perkNotes.join(' + ')}]` : '';
    const costLabel = u.shopPaid
      ? 'Resumed (already paid)'
      : quote.finalCost === 0
      ? 'Free'
      : `${fmtMoney(quote.finalCost)} ${fund === 'capital' ? 'Cap' : 'Op'}`;

    addLog(
      `THE YARD BAY ${openBay}: Assigned ${u.callsign} (${u.breakdownTitle || 'Maintenance'}) — ${costLabel}, ${quote.finalMonths}m${perkSuffix}.`
    );
    notify(
      `${u.callsign} rolled into Yard Bay ${openBay} (${quote.finalMonths}m)${perkSuffix}!`,
      'success'
    );
  };

  const handleSwapToLift = (queuedUnitId, bumpBayUnitId) => {
    const queued = fleet.find((x) => x.id === queuedUnitId);
    const bayRig = fleet.find((x) => x.id === bumpBayUnitId);
    if (!queued || queued.status !== 'Pending Repair') return;
    if (!bayRig || bayRig.status !== 'In Shop' || bayRig.shopLocation !== 'yard-bay') return;

    if (isUnitBlockedByAerialLift(queued, stations)) {
      notify(
        `${queued.callsign} requires the Heavy Aerial Lift & Pit at The Yard — Outsource to OEM Dealer instead.`,
        'error'
      );
      return;
    }

    const targetBayIdx = bayRig.shopBayIndex || 1;
    const quote = computeInHouseBayQuote({
      unit: queued,
      baseCost: queued.shopBaseCost || 0,
      baseMonths: queued.repairMonths || 1,
      donorPartsKits,
      standardization,
      alreadyPaid: Boolean(queued.shopPaid),
      alreadyAppliedDonorKit: Boolean(queued.donorKitApplied)
    });

    const fund = queued.shopCostFund || 'operating';
    if (quote.finalCost > 0) {
      if (fund === 'capital') {
        if (capitalFund < quote.finalCost) {
          notify(`Need ${fmtMoney(quote.finalCost)} in Capital Fund to swap ${queued.callsign} onto Bay ${targetBayIdx}.`, 'error');
          return;
        }
        setCapitalFund((c) => c - quote.finalCost);
      } else {
        if (queued.shopJobType !== 'breakdown' && operatingFund < quote.finalCost) {
          notify(`Need ${fmtMoney(quote.finalCost)} in Operating Fund to swap ${queued.callsign} onto Bay ${targetBayIdx}.`, 'error');
          return;
        }
        setOperatingFund((o) => o - quote.finalCost);
      }
    }

    if (quote.usesDonorKit) {
      consumeDonorKit(queued.brand);
    }

    setFleet((prev) =>
      prev.map((x) => {
        if (x.id === bayRig.id) {
          return {
            ...x,
            status: 'Pending Repair',
            shopLocation: null,
            shopBayIndex: null,
            shopPaid: true
          };
        }
        if (x.id === queued.id) {
          return {
            ...x,
            status: 'In Shop',
            shopLocation: 'yard-bay',
            shopBayIndex: targetBayIdx,
            repairMonths: quote.finalMonths,
            repairTotalMonths: x.shopPaid ? x.repairTotalMonths || quote.finalMonths : quote.finalMonths,
            shopPaid: true,
            donorKitApplied: Boolean(x.donorKitApplied) || quote.usesDonorKit
          };
        }
        return x;
      })
    );

    const kitNote = quote.usesDonorKit ? ` (used ${queued.brand} Donor Kit!)` : '';
    addLog(
      `SWAP TO LIFT (Bay ${targetBayIdx}): Promoted ${queued.callsign} (${quote.finalMonths}m)${kitNote}; bumped ${bayRig.callsign} to Pending Queue (${bayRig.repairMonths}m preserved).`
    );
    notify(
      `Swapped ${queued.callsign} onto Bay ${targetBayIdx}; ${bayRig.callsign} paused in queue (${bayRig.repairMonths}m left).`,
      'success'
    );
  };

  const handleOutsourceToDealer = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    if (!u || u.status !== 'Pending Repair') return;

    const dealerCost = getDealerOutsourceCost(u.shopBaseCost || 0, Boolean(u.shopPaid));
    const fund = u.shopCostFund || 'operating';

    if (dealerCost > 0) {
      if (fund === 'capital') {
        if (capitalFund < dealerCost) {
          notify(`Need ${fmtMoney(dealerCost)} in Capital Fund to outsource ${u.callsign} to ${u.brand} OEM Dealer.`, 'error');
          return;
        }
        setCapitalFund((c) => c - dealerCost);
      } else {
        if (operatingFund < dealerCost) {
          notify(`Need ${fmtMoney(dealerCost)} in Operating Fund to outsource ${u.callsign} to ${u.brand} OEM Dealer.`, 'error');
          return;
        }
        setOperatingFund((o) => o - dealerCost);
      }
    }

    setFleet((prev) =>
      prev.map((x) =>
        x.id === u.id
          ? {
              ...x,
              status: 'In Shop',
              shopLocation: 'dealer',
              shopBayIndex: null,
              shopPaid: true,
              repairTotalMonths: x.repairTotalMonths || x.repairMonths || 1
            }
          : x
      )
    );

    addLog(
      `OUTSOURCED TO DEALER: Sent ${u.callsign} (${u.breakdownTitle || 'Maintenance'}) to ${u.brand} OEM Dealer for ${
        dealerCost === 0 ? 'Free (Recall)' : fmtMoney(dealerCost)
      } (${u.repairMonths}m).`
    );
    notify(
      `${u.callsign} outsourced to ${u.brand} OEM Dealer (${u.repairMonths}m • ${
        dealerCost === 0 ? 'Free' : fmtShortMoney(dealerCost)
      }).`,
      'success'
    );
  };

  // The Yard: Reserve Stall Modes (Cold Storage, Recommissioning, Parts Donor)
  const handleEnterColdStorage = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    if (!u) return;
    if (u.stationId !== YARD_STATION_ID) {
      notify('Move this truck into one of The Yard’s 6 Reserve Stalls before placing it in Cold Storage.', 'error');
      return;
    }
    if (u.status !== 'Active') {
      notify(`${u.callsign} must be Active (Ready-Line) to enter Cold Storage.`, 'error');
      return;
    }
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} first.`, 'error');
      return;
    }
    if (operatingFund < COLD_STORAGE_PREP_FEE) {
      notify(`Need ${fmtMoney(COLD_STORAGE_PREP_FEE)} in Operating Fund for Cold Storage mothballing prep.`, 'error');
      return;
    }
    setOperatingFund((o) => o - COLD_STORAGE_PREP_FEE);
    setFleet((prev) =>
      prev.map((x) => (x.id === u.id ? { ...x, status: 'Cold Storage', role: 'Reserve' } : x))
    );
    addLog(`THE YARD: Placed ${u.callsign} into Cold Storage (-${fmtMoney(COLD_STORAGE_PREP_FEE)} Op prep fee; $0/mo PM).`);
    notify(`${u.callsign} mothballed in Cold Storage ($0/mo PM).`, 'success');
  };

  const handleRecommissionUnit = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    if (!u || u.status !== 'Cold Storage') return;
    setFleet((prev) =>
      prev.map((x) =>
        x.id === u.id
          ? { ...x, status: 'Recommissioning', recommissionMonths: RECOMMISSION_MONTHS }
          : x
      )
    );
    addLog(`THE YARD: Started ${RECOMMISSION_MONTHS}-month recommissioning prep on ${u.callsign} from Cold Storage.`);
    notify(`${u.callsign} recommissioning from Cold Storage (${RECOMMISSION_MONTHS}m prep).`, 'success');
  };

  const handleDesignatePartsDonor = (unitId) => {
    const u = fleet.find((x) => x.id === unitId);
    if (!u) return;
    if (u.stationId !== YARD_STATION_ID) {
      notify('Park this truck in one of The Yard’s 6 Reserve Stalls before designating it as a Parts Donor.', 'error');
      return;
    }
    if (u.status !== 'Active' && u.status !== 'Pending Repair' && u.status !== 'Cold Storage') {
      notify(`${u.callsign} cannot be designated as a Parts Donor while ${u.status}.`, 'error');
      return;
    }
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} first.`, 'error');
      return;
    }
    const incomingRep = buildQueue.find((b) => b.replacesUnitId === u.id);
    if (incomingRep) {
      notify(`${u.callsign} is scheduled to be replaced by incoming ${incomingRep.callsign} and cannot be stripped early.`, 'error');
      return;
    }
    setFleet((prev) =>
      prev.map((x) =>
        x.id === u.id
          ? {
              ...x,
              role: 'Reserve',
              status: 'Parts Donor',
              donorMonths: DONOR_STRIP_MONTHS,
              donorTotalMonths: DONOR_STRIP_MONTHS,
              repairMonths: 0,
              repairTotalMonths: 0,
              breakdownTitle: null,
              shopLocation: null,
              shopBayIndex: null,
              shopJobType: null,
              shopBaseCost: 0,
              shopPaid: false,
              pendingShopOutcome: null
            }
          : x
      )
    );
    setActiveEffects((prev) => prev.filter((e) => !(e.type === 'recall-risk' && e.unitId === u.id)));
    addLog(
      `THE YARD: Designated ${u.callsign} (${u.year} ${u.brand}) as an irreversible Parts Donor (${DONOR_STRIP_MONTHS}m strip → scrap + 1 ${u.brand} Donor Parts Kit).`
    );
    notify(
      `${u.callsign} locked as Parts Donor (${DONOR_STRIP_MONTHS}m strip → +1 ${u.brand} Donor Kit).`,
      'success'
    );
  };

  const handleShopOverhaul = (u, mode = 'yard') => {
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} before sending it to overhaul.`, 'error');
      return;
    }
    if (u.status !== 'Active') {
      notify(`${u.callsign} must be Active to begin a Shop Overhaul.`, 'error');
      return;
    }
    const baseCost = getOverhaulCost(u);
    const aerialBlocked = isUnitBlockedByAerialLift(u, stations);

    if (mode === 'dealer') {
      const dealerCost = getDealerOutsourceCost(baseCost, false);
      if (operatingFund < dealerCost) {
        notify(`Need ${fmtMoney(dealerCost)} in Operating Fund to outsource ${u.callsign}'s Overhaul to ${u.brand} Dealer.`, 'error');
        return;
      }
      setOperatingFund((o) => o - dealerCost);
      setFleet((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? {
                ...x,
                status: 'In Shop',
                shopLocation: 'dealer',
                shopBayIndex: null,
                shopJobType: 'overhaul',
                repairMonths: 2,
                repairTotalMonths: 2,
                shopBaseCost: baseCost,
                shopPaid: true,
                shopCostFund: 'operating',
                donorKitApplied: false,
                breakdownTitle: 'OEM Dealer Shop Overhaul',
                pendingShopOutcome: { type: 'overhaul', condDelta: 16, maxCond: 92 }
              }
            : x
        )
      );
      addLog(`OUTSOURCED OVERHAUL: Sent ${u.callsign} to ${u.brand} OEM Dealer (${fmtMoney(dealerCost)} Op, 2m — +16% condition).`);
      notify(`${u.callsign} outsourced to ${u.brand} Dealer for Overhaul (2m)!`, 'success');
      return;
    }

    if (aerialBlocked) {
      notify('Aerials require the Heavy Aerial Lift & Pit at The Yard — use Outsource to Dealer instead.', 'error');
      return;
    }

    const openBay = getOpenYardBayIndex(fleet, stations);
    if (openBay) {
      const quote = computeInHouseBayQuote({
        unit: u,
        baseCost,
        baseMonths: 2,
        donorPartsKits,
        standardization,
        alreadyPaid: false
      });
      if (operatingFund < quote.finalCost) {
        notify(`Need ${fmtMoney(quote.finalCost)} in Operating Fund for Shop Overhaul.`, 'error');
        return;
      }
      setOperatingFund((o) => o - quote.finalCost);
      if (quote.usesDonorKit) consumeDonorKit(u.brand);
      setFleet((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? {
                ...x,
                status: 'In Shop',
                shopLocation: 'yard-bay',
                shopBayIndex: openBay,
                shopJobType: 'overhaul',
                repairMonths: quote.finalMonths,
                repairTotalMonths: quote.finalMonths,
                shopBaseCost: baseCost,
                shopPaid: true,
                shopCostFund: 'operating',
                donorKitApplied: quote.usesDonorKit,
                breakdownTitle: 'Scheduled Shop Overhaul',
                pendingShopOutcome: { type: 'overhaul', condDelta: 16, maxCond: 92 }
              }
            : x
        )
      );
      const kitNote = quote.usesDonorKit ? ` [${u.brand} Donor Kit: -25%, -1m]` : '';
      addLog(
        `THE YARD BAY ${openBay}: Sent ${u.callsign} for Shop Overhaul (${fmtMoney(quote.finalCost)} Op, ${quote.finalMonths}m — +16% cond)${kitNote}.`
      );
      notify(`${u.callsign} rolled into Yard Bay ${openBay} for Overhaul (${quote.finalMonths}m)${kitNote}!`, 'success');
    } else {
      // Queue in Pending Repair at $0 upfront
      setFleet((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? {
                ...x,
                status: 'Pending Repair',
                shopLocation: null,
                shopBayIndex: null,
                shopJobType: 'overhaul',
                repairMonths: 2,
                repairTotalMonths: 2,
                shopBaseCost: baseCost,
                shopPaid: false,
                shopCostFund: 'operating',
                donorKitApplied: false,
                breakdownTitle: 'Scheduled Shop Overhaul',
                pendingShopOutcome: { type: 'overhaul', condDelta: 16, maxCond: 92 }
              }
            : x
        )
      );
      addLog(`THE YARD QUEUE: Queued ${u.callsign} for Shop Overhaul (bays full — triage in The Yard).`);
      notify(`${u.callsign} added to The Yard Pending Repair Queue (all bays full).`, 'info');
    }
  };

  const handleRefurbish = (u, mode = 'yard') => {
    if (activeDecision?.targetUnitId === u.id) {
      notify(`Resolve the pending Chief's Desk decision involving ${u.callsign} before refurbishing it.`, 'error');
      return;
    }
    if (u.status !== 'Active') {
      notify(`${u.callsign} must be Active to begin Full Refurbishment.`, 'error');
      return;
    }
    const unitAge = Math.max(0, currentYear - u.year);
    if (unitAge < 5 && u.condition >= 90) {
      notify(`${u.callsign} is too new for an OEM Full Refurbishment.`, 'error');
      return;
    }
    const baseCost = getRefurbCost(u);
    const targetYear = Math.max(u.year, Math.min(currentYear - 1, u.year + 7));
    const aerialBlocked = isUnitBlockedByAerialLift(u, stations);

    if (mode === 'dealer') {
      const dealerCost = getDealerOutsourceCost(baseCost, false);
      if (capitalFund < dealerCost) {
        notify(`Need ${fmtMoney(dealerCost)} in Capital Fund to outsource ${u.callsign}'s Refurbishment to ${u.brand} Dealer.`, 'error');
        return;
      }
      setCapitalFund((c) => c - dealerCost);
      setFleet((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? {
                ...x,
                status: 'In Shop',
                shopLocation: 'dealer',
                shopBayIndex: null,
                shopJobType: 'refurb',
                repairMonths: 5,
                repairTotalMonths: 5,
                shopBaseCost: baseCost,
                shopPaid: true,
                shopCostFund: 'capital',
                donorKitApplied: false,
                breakdownTitle: 'OEM Dealer Full Refurbishment',
                pendingShopOutcome: { type: 'refurb', targetCond: 94, targetYear }
              }
            : x
        )
      );
      addLog(`OUTSOURCED REFURB: Sent ${u.callsign} to ${u.brand} OEM Dealer (${fmtMoney(dealerCost)} Cap, 5m — 94% cond on completion).`);
      notify(`${u.callsign} outsourced to ${u.brand} Dealer for Full Refurbishment (5m)!`, 'success');
      return;
    }

    if (aerialBlocked) {
      notify('Aerials require the Heavy Aerial Lift & Pit at The Yard — use Outsource to Dealer instead.', 'error');
      return;
    }

    const openBay = getOpenYardBayIndex(fleet, stations);
    if (openBay) {
      const quote = computeInHouseBayQuote({
        unit: u,
        baseCost,
        baseMonths: 5,
        donorPartsKits,
        standardization,
        alreadyPaid: false
      });
      if (capitalFund < quote.finalCost) {
        notify(`Need ${fmtMoney(quote.finalCost)} in Capital Fund for In-House Refurbishment.`, 'error');
        return;
      }
      setCapitalFund((c) => c - quote.finalCost);
      if (quote.usesDonorKit) consumeDonorKit(u.brand);
      setFleet((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? {
                ...x,
                status: 'In Shop',
                shopLocation: 'yard-bay',
                shopBayIndex: openBay,
                shopJobType: 'refurb',
                repairMonths: quote.finalMonths,
                repairTotalMonths: quote.finalMonths,
                shopBaseCost: baseCost,
                shopPaid: true,
                shopCostFund: 'capital',
                donorKitApplied: quote.usesDonorKit,
                breakdownTitle: 'In-House Full Refurbishment',
                pendingShopOutcome: { type: 'refurb', targetCond: 94, targetYear }
              }
            : x
        )
      );
      const kitNote = quote.usesDonorKit ? ` [${u.brand} Donor Kit: -25%, -1m]` : '';
      addLog(
        `THE YARD BAY ${openBay}: Started Full Refurbishment on ${u.callsign} (${fmtMoney(quote.finalCost)} Cap, ${quote.finalMonths}m)${kitNote}.`
      );
      notify(`${u.callsign} rolled into Yard Bay ${openBay} for Refurbishment (${quote.finalMonths}m)${kitNote}!`, 'success');
    } else {
      setFleet((prev) =>
        prev.map((x) =>
          x.id === u.id
            ? {
                ...x,
                status: 'Pending Repair',
                shopLocation: null,
                shopBayIndex: null,
                shopJobType: 'refurb',
                repairMonths: 5,
                repairTotalMonths: 5,
                shopBaseCost: baseCost,
                shopPaid: false,
                shopCostFund: 'capital',
                donorKitApplied: false,
                breakdownTitle: 'In-House Full Refurbishment',
                pendingShopOutcome: { type: 'refurb', targetCond: 94, targetYear }
              }
            : x
        )
      );
      addLog(`THE YARD QUEUE: Queued ${u.callsign} for Full Refurbishment (bays full — triage in The Yard).`);
      notify(`${u.callsign} added to The Yard Pending Repair Queue (all bays full).`, 'info');
    }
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
      notify(`Cannot auction ${u.callsign} while it is in active repair (${u.repairMonths}m remaining).`, 'error');
      return;
    }
    if (u.status === 'Parts Donor') {
      notify(`${u.callsign} is locked as an irreversible Parts Donor (${u.donorMonths || 1}m remaining).`, 'error');
      return;
    }
    if (u.status === 'Recommissioning') {
      notify(`Cannot auction ${u.callsign} while recommissioning from Cold Storage (${u.recommissionMonths || 1}m remaining).`, 'error');
      return;
    }
    const isBrokenAuction = u.status === 'Pending Repair';
    const val = isBrokenAuction ? getBrokenAuctionValue(u, currentYear) : getSalvageValue(u, currentYear);
    setCapitalFund((c) => c + val);
    setFleet((prev) => prev.filter((x) => x.id !== u.id));
    setRetiredFleet((prev) => [
      buildRetiredSnapshot(u, {
        disposition: 'Auctioned',
        retiredDate: `${currentMonthName} ${currentYear}`,
        retiredMonthIndex: monthIndex,
        finalMileage: u.mileage || 0,
        finalRuns: estimateUnitRunsFallback(u, currentYear),
        finalCondition: Math.round(u.condition || 0),
        proceeds: val,
        buyerOrReason: isBrokenAuction
          ? `As-Is Surplus Auction (${u.breakdownTitle || 'Pending Repair'})`
          : 'Municipal Surplus Auction'
      }),
      ...prev
    ]);
    setActiveEffects((prev) => prev.filter((e) => !(e.type === 'recall-risk' && e.unitId === u.id)));
    setBuildQueue((prev) =>
      prev.map((ord) =>
        ord.replacesUnitId === u.id
          ? { ...ord, replacesUnitId: null, replacesCallsign: null, replaceDisposition: null }
          : ord
      )
    );
    setSelectedUnitId(null);
    addLog(
      `Retired & auctioned ${u.callsign} (${u.year} ${u.brand}${isBrokenAuction ? ', as-is broken' : ''}) for ${fmtMoney(val)}.`
    );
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
      : isHazMat(u.category)
      ? 1050000
      : isHeavyRescue(u.category)
      ? 1050000
      : isTanker(u.category)
      ? 680000
      : isBrush(u.category)
      ? 280000
      : isCommandSuv(u.category)
      ? 105000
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

  // Apparatus Hall of Fame (Manual Legend Pinning — up to 6 Retired Rigs)
  const handleToggleHallOfFame = (retiredRecord) => {
    if (!retiredRecord) return;
    const key = `${retiredRecord.id}-${retiredRecord.retiredMonthIndex ?? 0}`;
    const alreadyPinned = hallOfFameLegends.some((l) => l.key === key);
    if (alreadyPinned) {
      setHallOfFameLegends((prev) => prev.filter((l) => l.key !== key));
      notify(`Removed ${retiredRecord.callsign} from Apparatus Hall of Fame.`, 'info');
      return;
    }
    if (hallOfFameLegends.length >= HALL_OF_FAME_CAP) {
      notify(`Hall of Fame holds up to ${HALL_OF_FAME_CAP} inducted legends. Remove one to pin another.`, 'error');
      return;
    }
    setHallOfFameLegends((prev) => [
      ...prev,
      {
        key,
        retiredId: retiredRecord.id,
        retiredMonthIndex: retiredRecord.retiredMonthIndex ?? 0,
        caption: `Honored for faithful Northbridge Fire-Rescue service (${retiredRecord.retiredDate}).`
      }
    ]);
    notify(`Inducted ${retiredRecord.callsign} into the Apparatus Hall of Fame!`, 'success');
  };

  const handleUpdateLegendCaption = (key, caption) => {
    setHallOfFameLegends((prev) =>
      prev.map((l) => (l.key === key ? { ...l, caption: String(caption || '').slice(0, 90) } : l))
    );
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
        pendingRepairCount={analytics.pendingRepairCount}
        hasPendingDecision={Boolean(activeDecision)}
        hasPendingBudgetHearing={Boolean(activeBudgetHearing)}
        unreadTrophyCount={unreadTrophyCount}
        activeDeskCount={activeEffects.length + analytics.onLoanCount}
        onSelectTab={setActiveTab}
        onOpenSave={() => {
          setConfirmReset(false);
          setShowSaveModal(true);
        }}
        onOpenLivery={() => setShowLiveryModal(true)}
        onAdvanceMonth={handleAdvanceMonth}
        onFastForward={handleFastForward}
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
            hallOfFameLegends={hallOfFameLegends}
            onToggleHallOfFame={handleToggleHallOfFame}
            donorPartsKits={donorPartsKits}
            standardization={standardization}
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
            onAssignToYardBay={handleAssignToYardBay}
            onSwapToLift={handleSwapToLift}
            onOutsourceToDealer={handleOutsourceToDealer}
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
            builderUpfit={builderUpfit}
            setBuilderUpfit={setBuilderUpfit}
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
            permitCooldownActive={permitCooldownActive}
            nextPermitAvailableYear={nextPermitAvailableYear}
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
            isDirectiveUnlockedFor={isDirectiveUnlockedFor}
            onManageStation={setManagingStationId}
            onClaimDirective={handleClaimDirective}
            onPetitionPermit={handlePetitionPermit}
            onPitchBond={handlePitchBond}
            onApplyGrant={handleApplyGrant}
            activeBudgetHearing={activeBudgetHearing}
            budgetHearingHistory={budgetHearingHistory}
            onOpenBudgetHearing={() => setShowBudgetHearingModal(true)}
          />
        )}
        {activeTab === 'desk' && (
          <ChiefsDeskTab
            deskViewMode={deskViewMode}
            setDeskViewMode={setDeskViewMode}
            activeDecision={activeDecision}
            activeEffects={activeEffects}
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
            unreadTrophyCount={unreadTrophyCount}
            hallOfFameLegends={hallOfFameLegends}
            livery={livery}
            emsLivery={emsLivery}
            onOpenDecisionModal={() => setShowDecisionModal(true)}
            onToggleHallOfFame={handleToggleHallOfFame}
            onUpdateLegendCaption={handleUpdateLegendCaption}
          />
        )}
      </main>

      <StationModal
        station={managingStation}
        stations={stations}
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
        fleet={fleet}
        livery={livery}
        emsLivery={emsLivery}
        currentYear={currentYear}
        stations={stations}
        donorPartsKits={donorPartsKits}
        standardization={standardization}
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
        onAssignToYardBay={handleAssignToYardBay}
        onOutsourceToDealer={handleOutsourceToDealer}
        onEnterColdStorage={handleEnterColdStorage}
        onRecommissionUnit={handleRecommissionUnit}
        onDesignatePartsDonor={handleDesignatePartsDonor}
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

      <BudgetHearingModal
        hearing={activeBudgetHearing}
        isOpen={showBudgetHearingModal}
        annualCapitalBudget={annualCapitalBudget}
        annualOperatingBudget={annualOperatingBudget}
        leases={leases}
        onUpdateHearing={handleUpdateBudgetHearing}
        onAnswerQuestion={handleAnswerBudgetQuestion}
        onNextQuestion={handleNextBudgetQuestion}
        onCallVote={handleCallBudgetVote}
        onFinalizeHearing={handleFinalizeBudgetHearing}
        onMinimize={() => setShowBudgetHearingModal(false)}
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

import { I18nManager } from './core/i18n.js?v=1.47.41';
import {
  state,
  PROVIDER_METHODS_CATALOG,
  savePreferences,
  saveSymbolsToStorage,
  saveDrawings,
  saveLastOpenedSymbol,
  saveOpenTabs,
  saveOpenTabsToStorage,
  saveActiveTabId,
  saveLocalByokKeys,
  savePanelLayout,
  safeLocalStorageSet,
  escapeHtml,
  sanitizeSymbolCode,
  getCachedOrAggregatedCandles,
  mergeCandlesIdempotent,
  saveCandlesToCache,
  resetColorsToDefault,
  resetAlgoParamsToDefault,
  resetAllPreferencesToDefault,
  registerAutoSyncCallback,
  INDICATOR_FLAG_KEYS,
  syncIndicatorsAcrossTabsAndPrefs,
  getIndicatorColorPalette,
  normalizeHexForWeb,
  setIndicatorCustomColor,
  resetSingleIndicatorColor,
  setChartAppearanceColor,
  resetIndicatorColorsToDefault,
  isProviderEnabled,
  isFocusPullSuspended,
  isChronosForecastMatchingTab,
  clearTabChronosForecast,
  invalidateTabChronosIfStale,
  reconcileTabChronosStateOnRender,
  isStructuralForecastMatchingTab,
  isPinnedPreviousForecastMatchingTab,
  evaluateOnChartForecastProgress,
  buildChartForecastPayloadFromLedgerEntry,
  pinCurrentForecastAsPrevious,
  clearTabPinnedForecasts,
  clearTabStructuralForecast,
  invalidateTabStructuralForecastIfStale,
  reconcileTabStructuralForecastOnRender,
  isCandleKeyHydratedFromServer,
} from './core/store.js?v=1.47.41';
import {
  syncServerAuthStatus,
  fetchSystemStatus,
  uploadWorkspaceSync,
  downloadWorkspaceSync,
  uploadForecastLedgerSync,
  saveForecastSession,
  readForecastArchive,
  readForecastSessionCandles,
  downloadForecastLedgerSync,
  loginOrRegisterOwner,
  updateOwnerEmailOnServer,
  updateOwnerPasswordOnServer,
  requestPasswordResetCode,
  confirmPasswordResetCode,
  logoutOwnerOnServer,
  syncSymbolNow,
  syncAllWatchlistSymbols,
  fetchLiveQuote,
  fetchGapReport,
  exportEncryptedBackup,
  restoreEncryptedBackup,
  fetchSymbolIntel,
  uploadHistoricalImport,
  fetchImportBatches,
  clearChronos2TimerForTab,
  fetchAdminUsers,
  createAdminUser,
  updateAdminUser,
  revokeAdminUserSessions,
  deleteAdminUser,
} from './services/apiService.js?v=1.47.41';
import { requestStructuralForecastForTab } from './services/structuralForecastService.js?v=1.47.41';
import { computeStructuralForecast } from './algorithms/structuralForecastEngine.js?v=1.47.41';
import { PriceFormatter } from './algorithms/priceFormatter.js?v=1.47.41';
import { GapDetector } from './algorithms/gapDetector.js?v=1.47.41';
import { DrawingGeometry, PHASE2_DRAWING_TOOLS } from './algorithms/drawingGeometry.js?v=1.47.41';
import { parseHistoricalBytes, buildManualCandle, isImageBytesOrFilename } from './algorithms/candleImport.js?v=1.47.41';
import {
  DEFAULT_STRATEGY_CONFIG,
  CLASSICAL_STRATEGY_REGISTRY,
  MINIMUM_REQUIRED_RR,
  enforceMinimumRequiredRR,
} from './algorithms/strategySimulator.js?v=1.47.41';
import { renderCandlestickCanvas } from './components/chartRenderer.js?v=1.47.41';
import { renderLoginScreen } from './views/loginView.js?v=1.47.41';
import {
  renderTopHeaderBar,
  renderBottomChartBar,
  renderIndicatorsModal,
} from './views/headerView.js?v=1.47.41';
import { renderObjectTreeModal } from './views/objectTreeView.js?v=1.47.41';
import { renderStrategyLabModal, getCachedStrategySignalById } from './views/strategyLabView.js?v=1.47.41';
import { renderLeftToolRail, renderMobileBottomSheet } from './views/toolRailView.js?v=1.47.41';
import {
  renderRightSplitPanel,
  renderSymbolOverviewModal,
  renderSymbolBadge,
} from './views/watchlistView.js?v=1.47.41';
import { renderSettingsModal } from './views/settingsView.js?v=1.47.41';
import { createLiveForecastSession, mountForecastSessionArchive, mountForecastComparison, renderForecastStudioFanCanvas, bindForecastCanvasHover, renderOverviewPanel, buildForecastForTab, renderBacktestPanel, renderLedgerPanel, renderModelsPanel, runHistoricalForecastReplay, resolveHigherTimeframe, buildLedgerOverlayPayload } from './views/forecastView.js?v=1.47.41';
import { adaptNativeModelTrajectory, sha256Hex } from './forecast/forecastContract.js?v=1.47.41';
import { resolveLowerTimeframeInfo } from './forecast/forecastEngine.js?v=1.47.41';
import { defaultForecastRegistry } from './forecast/modelRegistry.js?v=1.47.41';
import { defaultForecastLedger } from './forecast/forecastLedger.js?v=1.47.41';
import { computeSmcPrediction } from './forecast/smcPredictionEngine.js?v=1.47.41';

const i18n = new I18nManager();
let countdownIntervalId = null;
let forecastReplayPlaybackIntervalId = null;

function stopForecastReplayPlayback() {
  if (forecastReplayPlaybackIntervalId !== null) {
    window.clearInterval(forecastReplayPlaybackIntervalId);
    forecastReplayPlaybackIntervalId = null;
  }
  state._forecastReplayPlaying = false;
}
let canvasResizeObserver = null;
let lastColorInputInteractMs = 0;

registerAutoSyncCallback(() => {
  if (state.isAuthenticated) {
    uploadWorkspaceSync().catch(() => {});
  }
});

function applyTheme() {
  const mode = state.isDarkTheme ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', mode);
  if (document.body) {
    document.body.classList.toggle('theme-dark', state.isDarkTheme);
    document.body.classList.toggle('theme-light', !state.isDarkTheme);
  }
  safeLocalStorageSet('ci_theme_dark', state.isDarkTheme ? 'true' : 'false');
}

let pendingForecastSession = null;
let forecastSessionStorageKey = '';

function restorePendingForecastSession(token) {
  const key = token ? `ci_pending_forecast_${sha256Hex(token)}` : '';
  if (key === forecastSessionStorageKey) return;
  forecastSessionStorageKey = key;
  pendingForecastSession = null;
  try {
    const session = key && JSON.parse(sessionStorage.getItem(key) || 'null');
    if (session?.sessionId) pendingForecastSession = { token, session };
  } catch {
    // The current page can still retry in memory when storage is disabled.
  }
}

function persistPendingForecastSession(session) {
  if (!forecastSessionStorageKey) return;
  try {
    if (session) sessionStorage.setItem(forecastSessionStorageKey, JSON.stringify(session));
    else sessionStorage.removeItem(forecastSessionStorageKey);
  } catch {
    // Keep the in-memory request available for retry if browser storage is full.
  }
}
let forecastSessionStage = '';
let forecastSessionAttempt = 0;
let lastForecastSession = null;
let forecastSessionMessage = '';

function getActiveTab() {
  return state.openTabs.find((t) => t.tabId === state.activeTabId) || state.openTabs[0] || null;
}

function invalidateForecastAfterModelConfigChange(tab, changedModelId = '') {
  if (!tab) return;
  const selectedNativeModel = (tab.structuralForecastModel || 'structural_wave_js') !== 'structural_wave_js';
  if (selectedNativeModel && (!changedModelId || changedModelId === tab.structuralForecastModel || tab.structuralForecastModel === 'AUTO' || tab.structuralForecastModel === 'ensemble')) {
    tab.showStructuralForecast = false;
    clearTabStructuralForecast(tab);
  }
  saveOpenTabsToStorage();
}

function resolveMtfContextForTab(tab) {
  if (!tab) return { higherTimeframe: '', higherCandles: [], lowerTimeframe: '', lowerCandles: [] };
  const tf = String(tab.timeframe || 'M15').trim().toUpperCase();
  const higherTimeframe = tf === 'M30' ? 'H1' : resolveHigherTimeframe(tf);
  const higherCandles = higherTimeframe
    ? getCachedOrAggregatedCandles(tab.symbolCode, tab.provider, higherTimeframe)
    : [];
  const lowerInfo = resolveLowerTimeframeInfo(tf);
  const lowerTimeframe = lowerInfo ? lowerInfo.timeframe : '';
  const lowerCandles = lowerTimeframe
    ? getCachedOrAggregatedCandles(tab.symbolCode, tab.provider, lowerTimeframe)
    : [];
  return {
    higherTimeframe: higherTimeframe || '',
    higherCandles: Array.isArray(higherCandles) ? higherCandles : [],
    lowerTimeframe: lowerTimeframe || '',
    lowerCandles: Array.isArray(lowerCandles) ? lowerCandles : [],
  };
}

function applyNativeModelForecastToTab(tab, modelId = 'naive_persistence', opts = {}) {
  if (!tab) return false;
  const preserveActiveOnInsufficient = Boolean(opts?.preserveActiveOnInsufficient);
  const requestedModelId = String(modelId || 'AUTO');
  const coordMode = state.forecastCoordView === 'coordinated' ? 'coordinated' : 'independent';
  const renderMode = String(tab.forecastRenderMode || state.chartPreferences.forecastRenderMode || 'FAN_CHART');
  const clampedHorizon = Math.max(10, Math.min(60, Number(tab.structuralForecastHorizonBars || tab.forecastHorizonBars || 30)));
  const built = buildForecastForTab(tab, {
    horizonBars: clampedHorizon,
    selectedModelId: requestedModelId,
    renderMode,
    workerUrl: '',
  });
  const resolvedModelId = requestedModelId === 'AUTO'
    ? String(built?.result?.selectedChartModelId || 'naive_persistence')
    : requestedModelId;
  const candles = Array.isArray(tab.candles) ? tab.candles : [];
  let trajectory = (built?.result?.modelTrajectories || []).find((item) => item.modelId === resolvedModelId);
  let directSmcResult = null;
  if (!trajectory && resolvedModelId === 'smc_prediction_js' && candles.length >= 40) {
    const mtfCtx = resolveMtfContextForTab(tab);
    directSmcResult = computeSmcPrediction(candles, null, clampedHorizon, {
      timeframe: tab.timeframe || 'M15',
      higherTimeframe: mtfCtx.higherTimeframe,
      higherCandles: mtfCtx.higherCandles,
      lowerTimeframe: mtfCtx.lowerTimeframe,
      lowerCandles: mtfCtx.lowerCandles,
    });
    if (directSmcResult?.status === 'SUCCESS' && Array.isArray(directSmcResult.points) && directSmcResult.points.length > 0) {
      trajectory = {
        modelId: 'smc_prediction_js',
        modelName: directSmcResult.modelName || 'SMC Prediction Engine',
        status: 'SUCCESS',
        points: directSmcResult.points,
        turningPoints: directSmcResult.turningPoints || [],
      };
    }
  }
  const lastClosed = [...candles].reverse().find((c) => {
    const ms = Number(c?.open_time_utc_ms || 0);
    return ms > 0 && c?.is_closed !== false && PriceFormatter.isCandleClosed(ms, tab.timeframe || 'M15', Date.now(), tab.symbolCode || 'XAUUSD');
  });
  const adapted = adaptNativeModelTrajectory(trajectory, {
    symbolCode: tab.symbolCode,
    provider: tab.provider,
    timeframe: tab.timeframe,
    horizonBars: built?.result?.horizonBars || clampedHorizon,
    originOpenTimeUtcMs: lastClosed?.open_time_utc_ms,
    lastClosedPrice: lastClosed?.close,
    forecastStatus: directSmcResult ? 'PROVISIONAL' : built?.result?.status,
    inputHash: built?.result?.inputHash,
    walkForward: built?.result?.walkForward,
    experimentalOnly: Boolean(defaultForecastRegistry.getPlugin(resolvedModelId)?.experimentalOnly),
    requestedModelId,
    renderMode,
    coordMode,
    coordinatedPoints: built?.result?.mtfCoordination?.coordinatedPoints,
    selectionMode: directSmcResult ? 'DIRECT_SMC' : built?.result?.selectionMode,
    regime: directSmcResult?.meta?.structureBias || built?.result?.regime,
    oodStatus: built?.result?.uncertainty?.oodStatus,
    edgeGateState: built?.result?.noEdgeGate?.gateState,
    keyZones: directSmcResult?.smcZones || built?.result?.keyZones,
  });
  if (adapted && Array.isArray(built?.result?.modelTrajectories)) {
    adapted.comparisonTrajectories = built.result.modelTrajectories
      .filter((item) => item.status === 'SUCCESS' && item.modelId !== modelId && item.modelId !== resolvedModelId && Array.isArray(item.points) && item.points.length === adapted.forecast.length)
      .map((item) => ({
        modelId: String(item.modelId || ''),
        modelName: String(item.modelName || item.modelId || 'Model'),
        points: item.points.map((point) => ({
          step: Number(point.step),
          q50_median: Number(point.q50),
        })).filter((point) => Number.isFinite(point.q50_median) && point.q50_median > 0),
      }))
      .filter((item) => item.modelId && item.points.length === adapted.forecast.length);
  }
  if (!adapted) {
    tab.structuralForecast = null;
    if (preserveActiveOnInsufficient) {
      tab.showStructuralForecast = true;
      tab.structuralForecastStatus = opts?.stillSyncing ? 'COMPUTING' : 'INSUFFICIENT_EVIDENCE';
      tab.structuralForecastError = opts?.stillSyncing
        ? ''
        : `${resolvedModelId} has no complete trajectory for the current closed-candle series.`;
    } else {
      tab.showStructuralForecast = false;
      tab.structuralForecastStatus = 'INSUFFICIENT_EVIDENCE';
      tab.structuralForecastError = `${resolvedModelId} has no complete trajectory for the current closed-candle series.`;
    }
    return false;
  }
  tab.forecastHorizonBars = built?.result?.horizonBars || clampedHorizon;
  tab.structuralForecastHorizonBars = built?.result?.horizonBars || clampedHorizon;
  tab.structuralForecastModel = requestedModelId;
  tab.selectedForecastModelId = requestedModelId;
  tab.structuralForecast = adapted;
  tab.structuralForecastStatus = 'READY';
  tab.structuralForecastError = '';
  tab.showStructuralForecast = true;
  tab.showFutureProjection = false;
  tab.showChronosForecast = false;
  clearTabChronosForecast(tab);
  return true;
}

function recomputeActiveTabForecast(tab, { preserveActiveOnInsufficient = false, stillSyncing = false } = {}) {
  if (!tab || !tab.showStructuralForecast) return;
  const candles = Array.isArray(tab.candles) ? tab.candles : [];
  if (tab.structuralForecast?.isLedgerSnapshotReplay && tab.structuralForecast.ledgerHash) {
    const ledgerEntry = defaultForecastLedger
      .loadEntries()
      .find((e) => e.forecastHash === tab.structuralForecast.ledgerHash);
    if (ledgerEntry && candles.length > 0) {
      const builtReplay = buildChartForecastPayloadFromLedgerEntry(ledgerEntry, {
        candles,
        symbolCode: tab.symbolCode,
        timeframe: tab.timeframe,
        provider: tab.provider,
        visibleCount: tab.visibleCount || 48,
        renderMode: tab.forecastRenderMode || state.chartPreferences.forecastRenderMode || 'FAN_CHART',
      });
      if (builtReplay && builtReplay.payload) {
        const hadOriginBefore = Number(tab.structuralForecast._resolvedOriginIdx ?? -1) >= 0;
        builtReplay.payload._resolvedOriginIdx = builtReplay.originIdx;
        tab.structuralForecast = builtReplay.payload;
        tab.structuralForecastStatus = 'READY';
        tab.structuralForecastError = '';
        if (!hadOriginBefore && builtReplay.originIdx >= 0) {
          tab.scrollOffset = builtReplay.scrollOffset;
        }
        saveOpenTabsToStorage();
        renderApp();
        redrawActiveCanvas();
        return;
      }
    }
  }
  const activeModel = String(tab.structuralForecastModel || tab.selectedForecastModelId || 'structural_wave_js');
  if (candles.length < 40) {
    tab.structuralForecast = null;
    if (preserveActiveOnInsufficient) {
      tab.structuralForecastStatus = stillSyncing ? 'COMPUTING' : 'INSUFFICIENT_EVIDENCE';
      tab.structuralForecastError = '';
    } else {
      tab.structuralForecastStatus = 'INSUFFICIENT_EVIDENCE';
    }
    renderApp();
    redrawActiveCanvas();
    return;
  }
  if (activeModel !== 'structural_wave_js') {
    applyNativeModelForecastToTab(tab, activeModel, { preserveActiveOnInsufficient, stillSyncing });
    saveOpenTabsToStorage();
    renderApp();
    redrawActiveCanvas();
  } else {
    tab.structuralForecastStatus = 'COMPUTING';
    tab.structuralForecastError = '';
    requestStructuralForecastForTab(tab, () => {
      renderApp();
      redrawActiveCanvas();
    }).catch((err) => {
      tab.structuralForecast = null;
      tab.structuralForecastStatus = 'ERROR';
      tab.structuralForecastError = (err && err.message) || 'Structural forecast execution failed';
      renderApp();
      redrawActiveCanvas();
    });
  }
}

function ensureInitialTabs(forceHydrate = false) {
  if (state.openTabs && state.openTabs.length > 0) {
    if (state._tabsHydrated && !forceHydrate) {
      if (!state.activeTabId || !state.openTabs.some((t) => t.tabId === state.activeTabId)) {
        const preferred = state.openTabs.find((t) => t.symbolCode === state.lastOpenedSymbolCode);
        state.activeTabId = preferred ? preferred.tabId : state.openTabs[0].tabId;
        saveActiveTabId(state.activeTabId);
      }
      return;
    }
    // Determine active indicator state from chartPreferences (or fallback to openTabs on initial cold boot)
    const effectiveIndicators = {};
    for (const k of INDICATOR_FLAG_KEYS) {
      effectiveIndicators[k] = forceHydrate
        ? Boolean(state.chartPreferences[k])
        : Boolean(state.chartPreferences[k]) ||
          state.openTabs.some((t) => Boolean(t && t[k]));
      state.chartPreferences[k] = effectiveIndicators[k];
    }

    state.openTabs.forEach((tab) => {
      const sym = state.symbols.find((s) => s.symbolCode === tab.symbolCode);
      const requestedProvider = tab.provider || (sym ? sym.activeProvider : 'tvdatafeed');
      const prov = isProviderEnabled(requestedProvider) ? String(requestedProvider).toLowerCase() : 'tvdatafeed';
      tab.provider = prov;
      const tf =
        prov === 'eia_brent_spot'
          ? 'D1'
          : prov === 'stooq' && tab.timeframe !== 'W1'
            ? 'D1'
            : tab.timeframe || 'M15';
      tab.timeframe = tf;
      tab.chartId = `${tab.symbolCode}_${tf}`;
      if (!Array.isArray(tab.candles) || tab.candles.length === 0 || forceHydrate) {
        const cached = getCachedOrAggregatedCandles(tab.symbolCode, prov, tf);
        tab.candles = cached.length > 0 ? cached : (sym && sym.candles) || [];
      }
      tab.drawings = state.drawingsByChartId[tab.chartId] || tab.drawings || [];
      for (const k of INDICATOR_FLAG_KEYS) {
        tab[k] = effectiveIndicators[k];
      }
      tab.volumePaneRatio = Math.max(
        0.12,
        Math.min(
          0.35,
          Number(tab.volumePaneRatio || state.chartPreferences.volumePaneRatio || 0.22)
        )
      );
      const fallbackColor =
        tab.activeDrawingColorHex ||
        tab.activeDrawingColor ||
        state.chartPreferences.defaultDrawingColorHex ||
        '#2962FF';
      tab.activeDrawingColorHex = fallbackColor;
      tab.activeDrawingColor = fallbackColor;
      tab.activeDrawingWidthPx = Number(
        tab.activeDrawingWidthPx || state.chartPreferences.defaultDrawingWidthPx || 2.0
      );
    });
    if (!state.activeTabId || !state.openTabs.some((t) => t.tabId === state.activeTabId)) {
      const preferred = state.openTabs.find((t) => t.symbolCode === state.lastOpenedSymbolCode);
      state.activeTabId = preferred ? preferred.tabId : state.openTabs[0].tabId;
      saveActiveTabId(state.activeTabId);
    }
    state._tabsHydrated = true;
    return;
  }
  const watchlist = state.symbols.filter((s) => s.inWatchlist);
  const listToOpen = watchlist.length > 0 ? watchlist.slice(0, 2) : state.symbols.slice(0, 2);

  listToOpen.forEach((sym) => {
    const tf =
      sym.activeProvider === 'eia_brent_spot' || sym.activeProvider === 'stooq'
        ? 'D1'
        : sym.timeframe || 'M15';
    const tabId = `tab_${sym.symbolCode}_${tf}`;
    const drawKey = `${sym.symbolCode}_${tf}`;
    const cached = getCachedOrAggregatedCandles(sym.symbolCode, sym.activeProvider, tf);
    const tabObj = {
      tabId,
      chartId: drawKey,
      symbolCode: sym.symbolCode,
      provider: sym.activeProvider,
      timeframe: tf,
      decimals: sym.decimals,
      candles: cached.length > 0 ? cached : sym.candles || [],
      chartType: 'candles',
      showVolume: true,
      volumePaneRatio: Math.max(
        0.12,
        Math.min(0.35, Number(state.chartPreferences.volumePaneRatio || 0.22))
      ),
      isLogScale: Boolean(state.chartPreferences.isLogScale),
      selectedRangePreset: null,
      visibleCount: 48,
      scrollOffset: 0,
      priceScaleFactor: 1.0,
      verticalPriceOffset: 0.0,
      hoverIndex: null,
      hoverY: null,
      activeTool: 'cursor',
      activeDrawingColorHex: state.chartPreferences.defaultDrawingColorHex || '#2962FF',
      activeDrawingWidthPx: Number(state.chartPreferences.defaultDrawingWidthPx || 2.0),
      selectedDrawingId: null,
      pendingTrendStart: null,
      drawings: state.drawingsByChartId[drawKey] || [],
    };
    for (const k of INDICATOR_FLAG_KEYS) {
      tabObj[k] = Boolean(state.chartPreferences[k]);
    }
    tabObj.pivotType = String(state.chartPreferences.pivotType || 'STANDARD').toUpperCase();
    tabObj.msbZScoreThreshold = Number(state.chartPreferences.msbZScoreThreshold ?? 0.5);
    tabObj.msbShowSessions = state.chartPreferences.msbShowSessions !== false;
    tabObj.msbShowDashboard = state.chartPreferences.msbShowDashboard !== false;
    state.openTabs.push(tabObj);
  });

  if (state.openTabs.length > 0) {
    const preferred = state.openTabs.find((t) => t.symbolCode === state.lastOpenedSymbolCode);
    state.activeTabId = preferred ? preferred.tabId : state.openTabs[0].tabId;
    saveActiveTabId(state.activeTabId);
  }
  saveOpenTabs(true);
}

function openOrFocusSymbolTab(symbolCode, requestedTf) {
  const sym = state.symbols.find((s) => s.symbolCode === symbolCode);
  if (!sym) return;
  saveLastOpenedSymbol(symbolCode);

  const provider = isProviderEnabled(sym.activeProvider) ? String(sym.activeProvider).toLowerCase() : 'tvdatafeed';
  sym.activeProvider = provider;
  const curActive = getActiveTab();
  let existing = state.openTabs.find((t) => t.symbolCode === symbolCode);
  const rawTf = requestedTf || (existing ? existing.timeframe : sym.timeframe || 'M15');
  const tf =
    provider === 'eia_brent_spot'
      ? 'D1'
      : provider === 'stooq' && rawTf !== 'W1'
        ? 'D1'
        : rawTf;

  const cached = getCachedOrAggregatedCandles(symbolCode, provider, tf);
  const drawKey = `${symbolCode}_${tf}`;
  if (existing) {
    const prevTf = existing.timeframe;
    const prevProv = existing.provider;
    const isSameTabContext = Boolean(
      curActive &&
        curActive.tabId === existing.tabId &&
        prevTf === tf &&
        prevProv === provider
    );
    existing.timeframe = tf;
    existing.chartId = drawKey;
    existing.provider = provider;
    existing.candles = cached.length > 0 ? cached : sym.candles || [];
    existing.drawings = state.drawingsByChartId[drawKey] || existing.drawings || [];
    for (const k of INDICATOR_FLAG_KEYS) {
      existing[k] = Boolean(curActive ? curActive[k] : state.chartPreferences[k]);
    }
    existing.pivotType = String(
      (curActive && curActive.pivotType) || existing.pivotType || state.chartPreferences.pivotType || 'STANDARD'
    ).toUpperCase();
    existing.msbZScoreThreshold = Number(
      (curActive && curActive.msbZScoreThreshold) ?? existing.msbZScoreThreshold ?? state.chartPreferences.msbZScoreThreshold ?? 0.5
    );
    existing.msbShowSessions = curActive ? curActive.msbShowSessions !== false : state.chartPreferences.msbShowSessions !== false;
    existing.msbShowDashboard = curActive ? curActive.msbShowDashboard !== false : state.chartPreferences.msbShowDashboard !== false;
    existing.chronosHorizonBars = Number(
      (curActive && curActive.chronosHorizonBars) || existing.chronosHorizonBars || state.chartPreferences.chronosHorizonBars || 30
    );
    existing.forecastHorizonBars = Number(
      (curActive && curActive.forecastHorizonBars) || existing.forecastHorizonBars || state.chartPreferences.forecastHorizonBars || 30
    );
    if (!isSameTabContext && !isChronosForecastMatchingTab(existing, existing.chronosForecast)) {
      clearTabChronosForecast(existing);
      existing.showChronosForecast = false;
    } else if (existing.chronosForecast && !isChronosForecastMatchingTab(existing, existing.chronosForecast)) {
      clearTabChronosForecast(existing);
      existing.showChronosForecast = false;
    }
    if (!isSameTabContext && !isStructuralForecastMatchingTab(existing, existing.structuralForecast)) {
      clearTabStructuralForecast(existing, { clearPinned: true });
      existing.showStructuralForecast = false;
    } else if (existing.structuralForecast && !isStructuralForecastMatchingTab(existing, existing.structuralForecast)) {
      clearTabStructuralForecast(existing);
      existing.showStructuralForecast = false;
    }
    state.activeTabId = existing.tabId;
    saveActiveTabId(state.activeTabId);
    syncIndicatorsAcrossTabsAndPrefs(existing, true);
  } else {
    const tabId = `tab_${symbolCode}_${Date.now()}`;
    const newTab = {
      tabId,
      chartId: drawKey,
      symbolCode: sym.symbolCode,
      provider: provider,
      timeframe: tf,
      decimals: sym.decimals,
      candles: cached.length > 0 ? cached : sym.candles || [],
      chartType: curActive ? curActive.chartType || 'candles' : 'candles',
      showVolume: curActive ? curActive.showVolume !== false : true,
      volumePaneRatio: Math.max(
        0.12,
        Math.min(
          0.35,
          Number(
            (curActive && curActive.volumePaneRatio) ||
              state.chartPreferences.volumePaneRatio ||
              0.22
          )
        )
      ),
      isMagnetMode: curActive ? Boolean(curActive.isMagnetMode) : false,
      isLogScale: Boolean(state.chartPreferences.isLogScale),
      selectedRangePreset: null,
      visibleCount: 48,
      scrollOffset: 0,
      priceScaleFactor: 1.0,
      verticalPriceOffset: 0.0,
      hoverIndex: null,
      hoverY: null,
      activeTool: 'cursor',
      activeDrawingColorHex: curActive
        ? curActive.activeDrawingColorHex || state.chartPreferences.defaultDrawingColorHex || '#2962FF'
        : state.chartPreferences.defaultDrawingColorHex || '#2962FF',
      activeDrawingColor: curActive
        ? curActive.activeDrawingColor || state.chartPreferences.defaultDrawingColorHex || '#2962FF'
        : state.chartPreferences.defaultDrawingColorHex || '#2962FF',
      activeDrawingWidthPx: Number(
        (curActive && curActive.activeDrawingWidthPx) || state.chartPreferences.defaultDrawingWidthPx || 2.0
      ),
      selectedDrawingId: null,
      pendingTrendStart: null,
      drawings: state.drawingsByChartId[drawKey] || [],
    };
    for (const k of INDICATOR_FLAG_KEYS) {
      newTab[k] = Boolean(curActive ? curActive[k] : state.chartPreferences[k]);
    }
    newTab.pivotType = String(
      (curActive && curActive.pivotType) || state.chartPreferences.pivotType || 'STANDARD'
    ).toUpperCase();
    newTab.msbZScoreThreshold = Number(
      (curActive && curActive.msbZScoreThreshold) ?? state.chartPreferences.msbZScoreThreshold ?? 0.5
    );
    newTab.msbShowSessions = curActive ? curActive.msbShowSessions !== false : state.chartPreferences.msbShowSessions !== false;
    newTab.msbShowDashboard = curActive ? curActive.msbShowDashboard !== false : state.chartPreferences.msbShowDashboard !== false;
    newTab.chronosHorizonBars = Number(
      (curActive && curActive.chronosHorizonBars) || state.chartPreferences.chronosHorizonBars || 30
    );
    newTab.showChronosForecast = false;
    newTab.chronosForecast = null;
    newTab.chronosStatus = 'IDLE';
    newTab.chronosError = '';
    newTab.forecastHorizonBars = Number(
      (curActive && curActive.forecastHorizonBars) || state.chartPreferences.forecastHorizonBars || 30
    );
    newTab.showForecastBand = curActive ? curActive.showForecastBand !== false : state.chartPreferences.showForecastBand !== false;
    newTab.showStructuralForecast = false;
    newTab.structuralForecast = null;
    newTab.structuralForecastStatus = 'IDLE';
    newTab.structuralForecastError = '';
    newTab.pinnedPreviousForecasts = [];
    state.openTabs.push(newTab);
    state.activeTabId = tabId;
    saveActiveTabId(state.activeTabId);
    syncIndicatorsAcrossTabsAndPrefs(newTab, true);
  }

  saveOpenTabs();
  const needsFullBackfill = !cached || cached.length < 30;
  syncSymbolNow(symbolCode, tf, renderApp, needsFullBackfill);
}

function computePresetBarCount(candles, rk) {
  const fallbackMap = {
    '1D': 64,
    '5D': 85,
    '1W': 120,
    '1M': 125,
    '3M': 66,
    '6M': 132,
    '9M': 198,
    YTD: 210,
    '1Y': 260,
    '5Y': 260,
    All: 320,
  };
  if (!candles || candles.length === 0) return fallbackMap[rk] || 64;
  if (rk === 'All') return Math.min(5000, Math.max(24, candles.length));

  const lastC = candles[candles.length - 1];
  const lastMs =
    Number(lastC.open_time_utc_ms) ||
    Number(lastC.openTimeSec || 0) * 1000 ||
    Date.parse(lastC.open_time_utc || '') ||
    Date.now();

  let cutoffMs = lastMs - 86400000 * 7;
  if (rk === '1D') cutoffMs = lastMs - 86400000 * 1.5;
  else if (rk === '5D') cutoffMs = lastMs - 86400000 * 5.5;
  else if (rk === '1W') cutoffMs = lastMs - 86400000 * 7.5;
  else if (rk === '1M') cutoffMs = lastMs - 86400000 * 31;
  else if (rk === '3M') cutoffMs = lastMs - 86400000 * 92;
  else if (rk === '6M') cutoffMs = lastMs - 86400000 * 183;
  else if (rk === '9M') cutoffMs = lastMs - 86400000 * 274;
  else if (rk === 'YTD') {
    const yr = new Date(lastMs).getUTCFullYear();
    cutoffMs = Date.UTC(yr, 0, 1, 0, 0, 0);
  } else if (rk === '1Y') cutoffMs = lastMs - 86400000 * 366;
  else if (rk === '5Y') cutoffMs = lastMs - 86400000 * 365 * 5;

  let count = 0;
  for (let i = candles.length - 1; i >= 0; i--) {
    const c = candles[i];
    const ms =
      Number(c.open_time_utc_ms) ||
      Number(c.openTimeSec || 0) * 1000 ||
      Date.parse(c.open_time_utc || '') ||
      0;
    if (ms >= cutoffMs) {
      count++;
    } else {
      break;
    }
  }

  if (count < 15) {
    count = Math.min(candles.length, fallbackMap[rk] || 64);
  }
  return Math.max(15, Math.min(5000, count));
}

function renderOhlcvOverlay(activeTab) {
  if (!activeTab || !activeTab.candles || activeTab.candles.length === 0) return '';
  const visibleCount = Math.max(15, Math.min(5000, Math.round(activeTab.visibleCount || 48)));
  const maxOffset = Math.max(0, activeTab.candles.length - 5);
  const offset = Math.max(0, Math.min(maxOffset, Math.round(activeTab.scrollOffset || 0)));
  const endIdx = Math.max(1, activeTab.candles.length - offset);
  const startIdx = Math.max(0, endIdx - visibleCount);
  const visible = activeTab.candles.slice(startIdx, endIdx);

  const c =
    activeTab.hoverIndex !== null && visible[activeTab.hoverIndex]
      ? visible[activeTab.hoverIndex]
      : activeTab.candles[activeTab.candles.length - 1];
  if (!c) return '';

  const sym = state.symbols.find((s) => s.symbolCode === activeTab.symbolCode);
  const title = sym ? sym.customTitle || i18n.t('symbol_' + sym.symbolCode) || sym.symbolCode : activeTab.symbolCode;
  const dec = activeTab.decimals;
  const isBull = Number(c.close) >= Number(c.open);
  const col = isBull ? 'var(--bull)' : 'var(--bear)';
  const diff = Number(c.close) - Number(c.open);
  const pct = Number(c.open) > 0 ? PriceFormatter.formatSignedPct(c.open, c.close) : '+0.00%';

  const pal = getIndicatorColorPalette(state.chartPreferences);
  const indPills = [];
  const pushPill = (flag, color, label, action) => {
    if (flag) {
      indPills.push(
        `<span class="tv-ind-pill" style="--pill-accent: ${color};"><span class="tv-ind-pill-dot" style="background:${color};"></span><span>${label}</span><span class="tv-ind-pill-close" data-action="${action}">✕</span></span>`
      );
    }
  };
  pushPill(activeTab.showSma20, pal.sma20, 'SMA 20', 'toggle-sma20');
  pushPill(activeTab.showSma50, pal.sma50, 'SMA 50', 'toggle-sma50');
  pushPill(activeTab.showSma200, pal.sma200, 'SMA 200', 'toggle-sma200');
  pushPill(activeTab.showEma20, pal.ema20, 'EMA 20', 'toggle-ema20');
  pushPill(activeTab.showEma50, pal.ema50, 'EMA 50', 'toggle-ema50');
  pushPill(activeTab.showEma200, pal.ema200, 'EMA 200', 'toggle-ema200');
  pushPill(activeTab.showMtfEma, pal.mtfEma, 'MTF EMA 20', 'toggle-mtf-ema');
  const bbP = Number(state.chartPreferences.bollingerPeriod || 20);
  const bbS = Number(state.chartPreferences.bollingerStdDev || 2.0);
  pushPill(activeTab.showBollinger, pal.bollinger, `BB (${bbP},${bbS})`, 'toggle-bollinger');
  pushPill(activeTab.showKeltner, pal.keltner, 'Keltner', 'toggle-keltner');
  pushPill(activeTab.showDonchian, pal.donchian, 'Donchian', 'toggle-donchian');
  pushPill(activeTab.showVwap, pal.vwap, 'VWAP', 'toggle-vwap');
  const pivShortMap = { STANDARD: 'STD', FIBONACCI: 'FIB', CAMARILLA: 'CAM', WOODIE: 'WOD' };
  const pivShort = pivShortMap[String(activeTab.pivotType || state.chartPreferences.pivotType || 'STANDARD').toUpperCase()] || 'STD';
  pushPill(activeTab.showPivotPoints, pal.pivotP, `Pivots (${pivShort})`, 'toggle-pivot-points');
  pushPill(activeTab.showSrZones, '#10B981', 'S/R Zones', 'toggle-sr-zones');
  pushPill(activeTab.showVolumeProfile, pal.vrvpPoc, 'VP (POC)', 'toggle-volume-profile');
  pushPill(activeTab.showSupertrend, pal.supertrend, 'Supertrend', 'toggle-supertrend');
  pushPill(activeTab.showPsar, pal.psar, 'PSAR', 'toggle-psar');
  pushPill(activeTab.showIchimoku, pal.ichimoku, 'Ichimoku', 'toggle-ichimoku');
  pushPill(activeTab.showOverlayMacd, pal.overlayMacd, 'MACD Overlay', 'toggle-overlay-macd');
  pushPill(activeTab.showSmcStructure, pal.smcStructure, 'SMC (BOS)', 'toggle-smc-structure');
  const msbZTag = Number(activeTab.msbZScoreThreshold ?? state.chartPreferences.msbZScoreThreshold ?? 0.5).toFixed(1);
  pushPill(activeTab.showMsbOb, pal.msbOb, `MSB & OB (Z≥${msbZTag})`, 'toggle-msb-ob');
  pushPill(activeTab.showFvg, pal.fvg, 'FVG', 'toggle-fvg');
  pushPill(activeTab.showCandlePatterns, '#F59E0B', 'Patterns', 'toggle-candle-patterns');
  pushPill(activeTab.showKillzones, pal.killzones, 'Killzones', 'toggle-killzones');
  pushPill(activeTab.showRsi14, pal.rsi14, 'RSI 14', 'toggle-rsi14');
  pushPill(activeTab.showMacd, pal.macd, 'MACD', 'toggle-macd');
  pushPill(activeTab.showAtr14, pal.atr14, 'ATR 14', 'toggle-atr14');
  pushPill(activeTab.showAdx14, pal.adx14, 'ADX 14', 'toggle-adx14');
  pushPill(activeTab.showStoch14, pal.stoch14, 'Stoch 14', 'toggle-stoch14');
  pushPill(activeTab.showCci20, pal.cci20, 'CCI 20', 'toggle-cci20');
  pushPill(activeTab.showWillR14, pal.willr14, 'Will %R', 'toggle-willr14');
  pushPill(activeTab.showObv, pal.obv, 'OBV', 'toggle-obv');
  pushPill(activeTab.showCmf20, pal.cmf20, 'CMF 20', 'toggle-cmf20');
  pushPill(activeTab.showRoc12, pal.roc12, 'ROC 12', 'toggle-roc12');
  if (activeTab.showStrategySignal && activeTab.activeStrategySignal && activeTab.activeStrategySignal.status === 'valid') {
    const s = activeTab.activeStrategySignal;
    const sCol = s.side === 'long' ? '#10B981' : '#EF4444';
    const sLabel = `${s.side === 'long' ? '▲ LONG' : '▼ SHORT'} · 1:${Number(s.risk_reward?.net_rr || 0).toFixed(2)}R`;
    pushPill(true, sCol, sLabel, 'strategy-sim-clear-chart-signal');
  }
  if (activeTab.showStructuralForecast) {
    const fCol = pal.structuralForecastPath || '#8B5CF6';
    const isFa = i18n.getCurrentLanguage() === 'fa';
    if (isStructuralForecastMatchingTab(activeTab, activeTab.structuralForecast)) {
      const fPayload = activeTab.structuralForecast;
      const hLen = fPayload.forecast.length;
      const bandTag = activeTab.showForecastBand !== false ? ' · Band' : '';
      const rawBias = fPayload.engine?.params?.structure_bias || fPayload.structure?.trend_bias || '';
      const bias =
        rawBias === 'BULLISH_STRUCTURE'
          ? 'Bullish'
          : rawBias === 'BEARISH_STRUCTURE'
            ? 'Bearish'
            : rawBias === 'ROTATIONAL_RANGE'
              ? 'Range'
              : rawBias;
      const biasTag = bias ? ` · ${bias}` : '';
      const modelLabel =
        fPayload.engine?.engine_id === 'native_model_adapter'
          ? String(fPayload.model?.name || fPayload.model?.id || 'Forecast').slice(0, 20)
          : String(activeTab.structuralForecastModel || '') === 'empirical_analogs'
            ? 'Analogs'
            : 'Forecast';
      const liveProg = evaluateOnChartForecastProgress(
        activeTab.candles,
        fPayload,
        activeTab.timeframe,
        activeTab.symbolCode
      );
      const liveStatHtml =
        liveProg && liveProg.evaluatedBars > 0
          ? `<span class="tv-ind-pill-live-stat">${escapeHtml(
              isFa
                ? `+${liveProg.elapsedBars} کندل · ${liveProg.inBandCount}/${liveProg.evaluatedBars} در بازه (${Math.round(liveProg.hitRatePct || 0)}%)`
                : `+${liveProg.elapsedBars} bars · ${liveProg.inBandCount}/${liveProg.evaluatedBars} in-band (${Math.round(liveProg.hitRatePct || 0)}%)`
            )}</span>`
          : '';
      const refreshBtnTitle = isFa
        ? 'دریافت کندل جدید و رسم پیش‌بینی اصلاح‌شده با حفظ پیش‌بینی قبلی روی چارت'
        : 'Sync latest candle & plot updated forecast while keeping previous forecast on chart';
      const refreshBtnLabel = isFa ? '↻ رفرش (حفظ قبلی)' : '↻ Refresh (Keep Prev)';
      indPills.push(
        `<span class="tv-ind-pill tv-ind-pill-forecast" style="border-color:${escapeHtml(fCol)}88">
          <span class="tv-ind-pill-dot" style="background:${escapeHtml(fCol)}"></span>
          <span>${escapeHtml(`${modelLabel} (+${hLen}${bandTag}${biasTag})`)}</span>
          ${liveStatHtml}
          <button type="button" class="tv-ind-pill-btn tv-ind-pill-refresh" data-action="refresh-forecast-keep-previous" title="${escapeHtml(refreshBtnTitle)}">${escapeHtml(refreshBtnLabel)}</button>
          <button type="button" class="tv-ind-pill-close" data-action="toggle-structural-forecast" title="Remove">✕</button>
        </span>`
      );
    } else if (activeTab.structuralForecastStatus === 'COMPUTING') {
      pushPill(
        true,
        fCol,
        isFa ? 'پیش‌بینی: در حال تحلیل...' : 'Forecast: Analyzing...',
        'toggle-structural-forecast'
      );
    } else if (
      activeTab.structuralForecastStatus === 'INSUFFICIENT_EVIDENCE' ||
      activeTab.structuralForecastStatus === 'ERROR'
    ) {
      const rawErr = String(activeTab.structuralForecastError || '').trim();
      const shortErr = rawErr.length > 56 ? rawErr.slice(0, 53) + '...' : rawErr;
      pushPill(
        true,
        '#F59E0B',
        shortErr
          ? `Forecast: ${shortErr}`
          : isFa
            ? 'پیش‌بینی: داده کافی نیست'
            : 'Forecast: Insufficient Evidence',
        'toggle-structural-forecast'
      );
    } else {
      pushPill(true, fCol, 'Forecast (Structural JS)', 'toggle-structural-forecast');
    }
  }
  const validPinnedForecasts = (Array.isArray(activeTab.pinnedPreviousForecasts)
    ? activeTab.pinnedPreviousForecasts
    : []
  ).filter((item) => isPinnedPreviousForecastMatchingTab(activeTab, item));
  if (validPinnedForecasts.length > 0) {
    const isFa = i18n.getCurrentLanguage() === 'fa';
    const latestPinProg = evaluateOnChartForecastProgress(
      activeTab.candles,
      validPinnedForecasts[0],
      activeTab.timeframe,
      activeTab.symbolCode
    );
    const pinStat =
      latestPinProg && latestPinProg.evaluatedBars > 0
        ? ` · ${latestPinProg.inBandCount}/${latestPinProg.evaluatedBars} ✓`
        : '';
    const pinLabel = isFa
      ? `پیش‌بینی قبلی (${validPinnedForecasts.length})${pinStat}`
      : `Prev Forecast (${validPinnedForecasts.length})${pinStat}`;
    indPills.push(
      `<span class="tv-ind-pill tv-ind-pill-prev" style="border-color:#F59E0B88">
        <span class="tv-ind-pill-dot" style="background:#F59E0B"></span>
        <span>${escapeHtml(pinLabel)}</span>
        <button type="button" class="tv-ind-pill-close" data-action="clear-pinned-forecasts" title="${escapeHtml(isFa ? 'پاک کردن پیش‌بینی‌های قبلی' : 'Clear previous forecasts')}">✕</button>
      </span>`
    );
  }
  if (activeTab.showChronosForecast) {
    const cCol = pal.chronosQ50 || '#A855F7';
    const isFa = i18n.getCurrentLanguage() === 'fa';
    if (isChronosForecastMatchingTab(activeTab, activeTab.chronosForecast)) {
      const hLen = activeTab.chronosForecast.forecast.length;
      const bandTag = activeTab.showChronosBand !== false ? ' · Q25–Q75' : '';
      pushPill(true, cCol, `Chronos-2 Q50 (+${hLen}${bandTag})`, 'toggle-chronos-forecast');
    } else if (activeTab.chronosStatus === 'PROCESSING') {
      pushPill(
        true,
        cCol,
        isFa ? 'Chronos-2: در حال پردازش...' : 'Chronos-2: Running...',
        'toggle-chronos-forecast'
      );
    } else if (activeTab.chronosStatus === 'ERROR') {
      const rawErr = String(activeTab.chronosError || '').trim();
      const shortErr = rawErr.length > 56 ? rawErr.slice(0, 53) + '...' : rawErr;
      pushPill(
        true,
        '#EF5350',
        shortErr
          ? `Chronos-2 Error: ${shortErr}`
          : isFa
            ? 'Chronos-2: خطا در اجرای مدل'
            : 'Chronos-2: Execution failed',
        'toggle-chronos-forecast'
      );
    } else {
      pushPill(true, cCol, 'Chronos-2 Q50', 'toggle-chronos-forecast');
    }
  }

  const gapInfo =
    activeTab.candles && activeTab.candles.length >= 2
      ? GapDetector.detectGaps(activeTab.candles, activeTab.timeframe, activeTab.symbolCode)
      : activeTab.gapSummary || (sym && sym.gapSummary) || null;
  activeTab.gapSummary = gapInfo;
  if (sym && sym.timeframe === activeTab.timeframe) {
    sym.gapSummary = gapInfo;
  }
  const gapCount = gapInfo ? Number(gapInfo.gaps_found ?? gapInfo.gap_count ?? 0) : 0;
  if (gapCount > 0) {
    indPills.push(
      `<span class="tv-ind-pill" style="color: #F59E0B; border-color: rgba(245,158,11,0.45);" title="Detected missing trading bars in feed history">⚠ Gaps: ${gapCount}</span>`
    );
  }

  return `
    <div class="tv-ohlc-overlay ltr-num" dir="ltr">
      <div class="tv-ohlc-main-line">
        <span class="tv-ohlc-symbol-title">
          <span style="width: 8px; height: 8px; border-radius: 50%; background: var(--bull); display: inline-block;"></span>
          <span>${escapeHtml(title)}</span>
          <span style="color: var(--text-muted); font-weight: 600;">· ${escapeHtml(PriceFormatter.displayTimeframeLabel(activeTab.timeframe))}</span>
        </span>
        <span>O<strong style="color: ${col}; margin-left: 2px;">${PriceFormatter.formatPrice(c.open, dec)}</strong></span>
        <span>H<strong style="color: var(--bull); margin-left: 2px;">${PriceFormatter.formatPrice(c.high, dec)}</strong></span>
        <span>L<strong style="color: var(--bear); margin-left: 2px;">${PriceFormatter.formatPrice(c.low, dec)}</strong></span>
        <span>C<strong style="color: ${col}; margin-left: 2px;">${PriceFormatter.formatPrice(c.close, dec)}</strong></span>
        <span style="color: ${col}; font-weight: 700;">${diff >= 0 ? '+' : ''}${PriceFormatter.formatPrice(diff, dec)} (${pct})</span>
        <span style="color: var(--text-muted);">Vol <strong style="color: var(--text);">${PriceFormatter.formatVolume(c.volume)}</strong></span>
      </div>
      ${
        indPills.length > 0
          ? `<div class="tv-ohlc-indicators-line">${indPills.join('')}</div>`
          : ''
      }
    </div>
  `;
}

function renderAddSymbolModal() {
  if (!state.isAddSymbolModalOpen) return '';
  const catalogRows = state.symbols
    .map((s) => {
      const rawTitle = s.customTitle || i18n.t('symbol_' + s.symbolCode) || s.symbolCode;
      const cleanTitle = rawTitle.replace(/\s*\([A-Z0-9_]+\)\s*/g, '').trim() || rawTitle;
      const safeCode = escapeHtml(s.symbolCode);
      const safeCleanTitle = escapeHtml(cleanTitle);
      return `
        <div class="tv-settings-symbol-row" style="padding: 8px 10px; margin-bottom: 6px;">
          <div class="tv-settings-symbol-left">
            ${renderSymbolBadge(s.symbolCode, 28)}
            <div>
              <div style="font-size: 12.5px; font-weight: 700; color: var(--text-strong);">${safeCode}</div>
              <div style="font-size: 11px; color: var(--text-muted);">${safeCleanTitle}</div>
            </div>
          </div>
          <label class="tv-toggle-label">
            <input
              type="checkbox"
              class="tv-toggle-input"
              data-action="toggle-watchlist"
              data-symbol="${safeCode}"
              ${s.inWatchlist ? 'checked' : ''}
            />
            <span class="tv-toggle-slider"></span>
          </label>
        </div>
      `;
    })
    .join('');

  return `
    <div class="modal-backdrop" data-action="close-add-symbol-modal">
      <div class="modal-card" style="max-width: 480px;">
        <div class="tv-modal-header">
          <div class="tv-modal-title">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>${i18n.t('settings_add_custom_symbol')}</span>
          </div>
          <button type="button" class="btn btn-sm btn-icon" data-action="close-add-symbol-modal">✕</button>
        </div>
        <div class="tv-modal-body">
          <div style="margin-bottom: 14px;">
            <div style="font-size: 12px; font-weight: 700; color: var(--text-strong); margin-bottom: 8px;">
              ${i18n.t('settings_symbols_section')}
            </div>
            ${catalogRows}
          </div>

          <div class="card-subtle">
            <div style="font-size: 12px; font-weight: 700; color: var(--text-strong); margin-bottom: 8px;">
              + ${i18n.t('settings_add_custom_symbol')}
            </div>
            <form id="add-symbol-form" style="display: flex; flex-direction: column; gap: 10px;">
              <div>
                <label class="tv-input-label">${i18n.t('settings_custom_symbol_code_hint')}</label>
                <input class="input-field ltr-num" type="text" name="symbol_code" placeholder="e.g. BTCUSD, USOIL" required />
              </div>
              <div>
                <label class="tv-input-label">${i18n.t('settings_custom_symbol_title_hint')}</label>
                <input class="input-field" type="text" name="symbol_title" placeholder="${i18n.t('settings_custom_symbol_title_hint')}" required />
              </div>
              <div>
                <label class="tv-input-label">${i18n.t('label_active_source')}</label>
                <select class="input-field ltr-num" name="provider">
                  <option value="tvdatafeed" selected>TradingView (tvdatafeed) — ✓ ${i18n.getCurrentLanguage() === 'fa' ? 'فعال' : 'Active'}</option>
                  <option value="biquote" disabled>🔒 biquote Feed (${i18n.getCurrentLanguage() === 'fa' ? 'غیرفعال — توسعه آینده' : 'Disabled — Future Release'})</option>
                  <option value="twelve_data" disabled>🔒 Twelve Data (${i18n.getCurrentLanguage() === 'fa' ? 'غیرفعال — توسعه آینده' : 'Disabled — Future Release'})</option>
                  <option value="dukascopy" disabled>🔒 Dukascopy (${i18n.getCurrentLanguage() === 'fa' ? 'غیرفعال — توسعه آینده' : 'Disabled — Future Release'})</option>
                  <option value="yahoo_finance" disabled>🔒 Yahoo Finance (${i18n.getCurrentLanguage() === 'fa' ? 'غیرفعال — توسعه آینده' : 'Disabled — Future Release'})</option>
                  <option value="stooq" disabled>🔒 Stooq EOD (${i18n.getCurrentLanguage() === 'fa' ? 'غیرفعال — توسعه آینده' : 'Disabled — Future Release'})</option>
                </select>
              </div>
              <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 4px; min-height: 36px;">
                ${i18n.t('settings_custom_symbol_save')}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderFallbackErrorBoundary(err) {
  const root = document.getElementById('app') || document.getElementById('app-root');
  if (!root) return;
  const msg = err && err.message ? err.message : 'Unknown UI Error';
  root.innerHTML = `
    <div class="tv-auth-screen" dir="rtl">
      <div class="tv-auth-card" style="text-align: center; max-width: 460px;">
        <div class="tv-auth-emblem" style="background: linear-gradient(135deg, #EF5350, #B71C1C); color: #fff;">!</div>
        <h2 class="tv-auth-title" style="color: var(--bear); font-size: 18px;">بازیابی خودکار محیط کاری</h2>
        <div class="tv-auth-sub" style="margin-top: 8px;">
          یک خطای غیرمنتظره در رندرینگ شناسایی شد، اما تنظیمات و داده‌های شما در حافظه امن مرورگر حفظ شده‌اند.
        </div>
        <div style="margin: 14px 0; background: var(--bg); border: 1px solid var(--border); padding: 10px; border-radius: 8px; font-family: monospace; font-size: 11px; color: var(--text-muted); text-align: left; direction: ltr; overflow-x: auto;">
          ${escapeHtml(msg)}
        </div>
        <div style="display: flex; gap: 8px; justify-content: center; margin-top: 16px;">
          <button class="tv-auth-submit" style="margin: 0; width: auto; padding: 0 20px;" onclick="location.reload(true);">
            بارگذاری مجدد
          </button>
          <button class="tv-auth-submit" style="margin: 0; width: auto; padding: 0 20px; background: var(--surface-elevated); color: var(--text-strong); border: 1px solid var(--border);" onclick="localStorage.removeItem('ci_theme_dark'); location.reload();">
            بازنشانی تنظیمات
          </button>
        </div>
      </div>
    </div>
  `;
}


let showAdvancedForecast = false;

function renderSimpleForecast(activeTab, isFa, choices) {
  const label = (fa, en) => isFa ? fa : en;
  const archive = state.forecastStudioTab === 'ledger';
  const recent = lastForecastSession?.token === localStorage.getItem('ci_session_token') ? lastForecastSession.session : null;
  const session = recent?.symbol === activeTab?.symbolCode && recent?.timeframe === activeTab?.timeframe &&
    recent?.provider === (activeTab?.provider || 'tvdatafeed') ? recent : null;
  const selectedModel = state.chartPreferences.forecastSimpleModel || 'all';
  const horizon = Number(state.chartPreferences.forecastSimpleHorizon || 15);
  return `
    <section class="ci-forecast-studio" data-forecast-simple>
      <div class="ci-fc-card" style="display:flex;flex-wrap:wrap;gap:12px;align-items:end">
        <strong class="ltr-num">${escapeHtml(activeTab?.symbolCode || '')} · ${escapeHtml(activeTab?.timeframe || '')}</strong>
        <label style="display:grid;gap:4px">${label('مدل','Model')}
          <select data-action="set-simple-forecast-model" aria-label="${label('مدل','Model')}" ${forecastSessionStage ? 'disabled' : ''}>
            <option value="all">${label('همهٔ مدل‌ها برای مقایسه','All models for comparison')}</option>
            ${choices.map(({id,name}) => `<option value="${escapeHtml(id)}" ${id === selectedModel ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}
          </select>
        </label>
        <label style="display:grid;gap:4px">${label('چند کندل جلوتر؟','Candles ahead')}
          <select data-action="set-simple-forecast-horizon" ${forecastSessionStage ? 'disabled' : ''}>
            ${[15,30,60].map((n) => `<option value="${n}" ${n === horizon ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <button type="button" class="btn btn-primary" data-action="run-save-forecast-session" ${!activeTab || forecastSessionStage || pendingForecastSession ? 'disabled' : ''}>${label('اجرا و ذخیره','Run & Save')}</button>
        <button type="button" class="chip ${!archive ? 'active' : ''}" data-action="set-forecast-subtab" data-tab="overview">${label('مقایسه','Compare')}</button>
        <button type="button" class="chip ${archive ? 'active' : ''}" data-action="set-forecast-subtab" data-tab="ledger">${label('آرشیو','Archive')}</button>
        <button type="button" class="chip" data-action="set-forecast-ux-mode" data-ux-mode="research">${label('پیشرفته','Advanced')}</button>
        ${forecastSessionStage === 'preparing' ? `<button type="button" class="chip" data-action="cancel-forecast-session">${label('لغو','Cancel')}</button>` : ''}
        ${pendingForecastSession && !forecastSessionStage ? `<button type="button" class="chip" data-action="retry-save-forecast-session">${label('تلاش دوباره برای ذخیره','Retry Save')}</button>` : ''}
        <span role="status" data-forecast-session-status>${escapeHtml(forecastSessionMessage)}</span>
      </div>
      ${archive ? '<div data-forecast-session-archive></div>' : session
        ? '<div data-simple-forecast-comparison></div>'
        : `<div class="ci-fc-card"><p>${label('بازهٔ زمانی را از بالای صفحه انتخاب کن، سپس «اجرا و ذخیره» را بزن.', 'Choose the timeframe at the top, then select Run & Save.')}</p></div>`}
    </section>`;
}

function renderForecastWorkspaceContent(activeTab) {
  restorePendingForecastSession(localStorage.getItem('ci_session_token'));
  const isFa = i18n.getCurrentLanguage() === 'fa';
  defaultForecastRegistry.applyConfig(state.chartPreferences.forecastPluginConfig);
  const activeCode = activeTab?.symbolCode || state.symbols.find((s) => s.inWatchlist)?.symbolCode || 'SPOTBRENT';
  const decimals = Number(activeTab?.decimals || 2);
  const forecastUxMode = showAdvancedForecast ? 'research' : 'simple';
  const currentModel = String(activeTab?.structuralForecastModel || 'structural_wave_js');
  const nativeModelChoices = defaultForecastRegistry.list();
  if (forecastUxMode === 'simple') {
    return renderSimpleForecast(activeTab, isFa, [
      { id: 'structural_wave_js', name: 'Structural JS' },
      { id: 'smc_prediction_js', name: 'SMC' },
      { id: 'empirical_analogs', name: isFa ? 'الگوهای تاریخی' : 'Historical Analogs' },
      { id: 'ensemble', name: isFa ? 'ترکیب مدل‌ها' : 'Ensemble' },
      ...nativeModelChoices.filter((model) => model.enabled && Number(model.weight) > 0),
    ]);
  }
  const nativeModelButtons = [
    { id: 'smc_prediction_js', name: isFa ? 'موتور نقدینگی SMC' : 'SMC Prediction Engine', enabled: true, weight: 1, experimentalOnly: false },
    { id: 'AUTO', name: isFa ? 'خودکار (بهترین OOS)' : 'Auto (OOS Best)', enabled: true, weight: 1, experimentalOnly: false },
    ...nativeModelChoices,
    { id: 'empirical_analogs', name: isFa ? 'آنالوگ‌های تاریخی علّی' : 'Causal Historical Analogs', enabled: true, weight: 1, experimentalOnly: false },
    { id: 'ensemble', name: 'Calibrated Ensemble (V2)', enabled: true, weight: 1, experimentalOnly: false },
  ].map((model) => {
    const available = model.enabled && Number(model.weight) > 0;
    const label = `${model.name}${model.experimentalOnly ? ' · Research-only / Experimental' : ''}${available ? '' : ' · Disabled'}`;
    return `<button type="button" class="chip ${currentModel === model.id ? 'active' : ''}" data-action="set-structural-forecast-model" data-model="${escapeHtml(model.id)}" ${available ? '' : 'disabled'}>${escapeHtml(label)}</button>`;
  }).join('');
  const isNativeModelSelected = currentModel !== 'structural_wave_js';
  const selected = 'structural';
  const usesNativeEvaluation = selected === 'structural' && isNativeModelSelected;
  const rawHorizon = Number(activeTab?.structuralForecastHorizonBars || state.chartPreferences.structuralForecastHorizonBars || activeTab?.forecastHorizonBars || 30);
  const horizon = isNativeModelSelected
    ? Math.max(10, Math.min(60, rawHorizon))
    : Math.max(15, Math.min(120, rawHorizon));
  const nativeModelId = isNativeModelSelected ? currentModel : String(activeTab?.selectedForecastModelId || state.chartPreferences.selectedForecastModelId || 'AUTO');
  const rawNativeTab = ['overview', 'models', 'backtest', 'ledger'].includes(state.forecastStudioTab) ? state.forecastStudioTab : 'overview';
  const nativeTab = rawNativeTab;
  const needsNativeEvaluation = usesNativeEvaluation || nativeTab !== 'overview';
  const nativeBuild = (selected === 'structural' || needsNativeEvaluation)
    ? buildForecastForTab(activeTab, {
        horizonBars: Math.max(10, Math.min(60, horizon)),
        selectedModelId: nativeModelId,
        skipBootstrap: !usesNativeEvaluation && nativeTab === 'overview',
        workerUrl: '',
      })
    : null;
  const nativeEvaluation = nativeBuild?.result;
  const activeCompareExcludeId = isNativeModelSelected ? nativeEvaluation?.selectedChartModelId : 'structural_wave_js';
  const comparisonCandidates = (nativeEvaluation?.modelTrajectories || []).filter((model) => model.status === 'SUCCESS' && Array.isArray(model.points) && model.modelId !== activeCompareExcludeId);
  const savedCompareIds = state.chartPreferences.forecastCompareModelIds;
  const visibleCompareIds = Array.isArray(savedCompareIds) ? savedCompareIds : comparisonCandidates.map((model) => model.modelId);
  const effectiveVisibleCompareIds = visibleCompareIds;
  state._forecastComparisonBuild = nativeBuild;
  if (nativeEvaluation) {
    nativeEvaluation.visibleComparisonModelIds = effectiveVisibleCompareIds;
    state._lastForecastResult = nativeEvaluation;
  }
  const previewCandles = activeTab
    ? (Array.isArray(activeTab.candles) && activeTab.candles.length > 0
        ? activeTab.candles
        : getCachedOrAggregatedCandles(activeTab.symbolCode, activeTab.provider, activeTab.timeframe))
    : [];
  if (activeTab && previewCandles.length > 0 && defaultForecastLedger.loadEntries().length > 0) {
    defaultForecastLedger.evaluateMaturedForecasts(previewCandles, activeTab.symbolCode, activeTab.timeframe);
  }
  const structuralForecast = activeTab?.structuralForecast;
  let structuralForecastForPreview =
    structuralForecast?.status === 'READY' &&
    structuralForecast?.engine?.engine_id === 'structural_wave_js' &&
    isStructuralForecastMatchingTab(activeTab, structuralForecast)
      ? structuralForecast
      : null;
  const previewMtfCtx = resolveMtfContextForTab(activeTab);
  const lastHigherPrevBar = previewMtfCtx.higherCandles.length > 0 ? previewMtfCtx.higherCandles[previewMtfCtx.higherCandles.length - 1] : null;
  const lastLowerPrevBar = previewMtfCtx.lowerCandles.length > 0 ? previewMtfCtx.lowerCandles[previewMtfCtx.lowerCandles.length - 1] : null;
  if (!usesNativeEvaluation && !structuralForecastForPreview && activeTab) {
    const lastPrevBar = previewCandles.length > 0 ? previewCandles[previewCandles.length - 1] : null;
    const structMemoKey = [
      activeCode,
      activeTab.provider || 'tvdatafeed',
      activeTab.timeframe || 'M15',
      horizon,
      previewCandles.length,
      lastPrevBar?.open_time_utc_ms || 0,
      lastPrevBar?.close || 0,
      previewMtfCtx.higherTimeframe,
      previewMtfCtx.higherCandles.length,
      lastHigherPrevBar?.open_time_utc_ms || 0,
      previewMtfCtx.lowerTimeframe,
      previewMtfCtx.lowerCandles.length,
      lastLowerPrevBar?.open_time_utc_ms || 0,
    ].join('|');
    if (state._structuralPreviewMemo && state._structuralPreviewMemo.key === structMemoKey) {
      structuralForecastForPreview = state._structuralPreviewMemo.value;
    } else if (previewCandles.length >= 40) {
      const computed = computeStructuralForecast({
        candles: previewCandles,
        symbolCode: activeCode,
        provider: activeTab.provider || 'tvdatafeed',
        timeframe: activeTab.timeframe || 'M15',
        horizonBars: horizon,
        higherTimeframe: previewMtfCtx.higherTimeframe,
        higherCandles: previewMtfCtx.higherCandles,
        lowerTimeframe: previewMtfCtx.lowerTimeframe,
        lowerCandles: previewMtfCtx.lowerCandles,
      });
      state._structuralPreviewMemo = { key: structMemoKey, value: computed };
      if (computed?.status === 'READY') structuralForecastForPreview = computed;
    }
  }
  const structuralPreview = !usesNativeEvaluation && structuralForecastForPreview?.status === 'READY' && Array.isArray(structuralForecastForPreview.forecast)
    ? {
        points: structuralForecastForPreview.forecast.map((point) => ({
          ...point,
          q50: Number(point.q50_median),
        })),
        turningPoints: Array.isArray(structuralForecastForPreview.turning_points)
          ? structuralForecastForPreview.turning_points
          : [],
        renderMode: activeTab?.forecastRenderMode || state.chartPreferences.forecastRenderMode || 'FAN_CHART',
        selectedChartModelId: 'structural_wave_js',
        selectedChartModelName: 'Structural JS',
        smcPoc: structuralForecastForPreview.engine?.params?.smc_poc ?? null,
        smcZones: Array.isArray(structuralForecastForPreview.smc_liquidity_zones)
          ? structuralForecastForPreview.smc_liquidity_zones
          : [],
        keyZones: nativeEvaluation?.keyZones || [],
        representativePaths: (structuralForecastForPreview.model_paths || []).map((path) => ({
          id: path.path_id || 'ANALOG',
          label: path.label || 'Historical Analog',
          closes: (path.points || []).map((point) => Number(point.price)),
        })),
        modelTrajectories: nativeEvaluation?.modelTrajectories || [],
        visibleComparisonModelIds: effectiveVisibleCompareIds,
      }
    : null;
  let smcDirectPreview = null;
  if (
    currentModel === 'smc_prediction_js' &&
    (!nativeEvaluation || nativeEvaluation.status === 'DATA_NOT_READY') &&
    previewCandles.length >= 40
  ) {
    const smcComputed = computeSmcPrediction(previewCandles, null, horizon, {
      timeframe: activeTab?.timeframe || 'M15',
      higherTimeframe: previewMtfCtx.higherTimeframe,
      higherCandles: previewMtfCtx.higherCandles,
      lowerTimeframe: previewMtfCtx.lowerTimeframe,
      lowerCandles: previewMtfCtx.lowerCandles,
    });
    if (smcComputed?.status === 'SUCCESS' && Array.isArray(smcComputed.points) && smcComputed.points.length > 0) {
      smcDirectPreview = {
        points: smcComputed.points,
        turningPoints: smcComputed.turningPoints || [],
        renderMode: activeTab?.forecastRenderMode || state.chartPreferences.forecastRenderMode || 'FAN_CHART',
        selectedChartModelId: 'smc_prediction_js',
        selectedChartModelName: 'SMC Prediction Engine',
        smcPoc: smcComputed.meta?.pocPrice ?? null,
        smcZones: smcComputed.smcZones || [],
        keyZones: smcComputed.smcZones || [],
        modelTrajectories: [],
        visibleComparisonModelIds: [],
        meta: smcComputed.meta || {},
      };
    }
  }
  const directEnginePreview = structuralPreview || smcDirectPreview || null;
  state._forecastCanvasPayload = structuralPreview || smcDirectPreview || nativeEvaluation || null;
  const activeStructMeta = structuralForecastForPreview || structuralForecast;
  const structZonesCount = Number(activeStructMeta?.engine?.params?.structural_zones_count || 0);
  const structAgreeScore = activeStructMeta?.engine?.params?.analog_agreement_score;
  const structPocVal = activeStructMeta?.engine?.params?.smc_poc;
  const structFvgCount = Number(activeStructMeta?.engine?.params?.active_fvg_count || 0);
  const structMtfMeta = activeStructMeta?.mtf_meta || activeStructMeta?.engine?.params?.mtf_meta || null;
  const structRefH = Number(activeStructMeta?.engine?.params?.reference_horizon || structMtfMeta?.referenceHorizon || 0);
  const structuralBannerHtml = forecastUxMode === 'research' && !usesNativeEvaluation && nativeTab === 'overview'
    ? `<div class="ci-fc-card" style="margin-bottom:12px;border-color:rgba(139,92,246,0.45);">
        <div class="row-between" style="gap:10px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:13px;">${isFa ? 'موتور موج ساختاری (Structural JS)' : 'Structural Wave JS Engine'}</strong>
            <div class="ltr-num" style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">
              ${escapeHtml(activeStructMeta?.status || activeTab?.structuralForecastStatus || 'IDLE')}${activeStructMeta?.engine?.params?.structure_bias ? ' · ' + escapeHtml(activeStructMeta.engine.params.structure_bias) : ''}${activeStructMeta?.engine?.params?.volatility_regime ? ' · ' + escapeHtml(activeStructMeta.engine.params.volatility_regime) : ''}${structZonesCount > 0 ? ' · ' + structZonesCount + ' S/R zones' : ''}${Number.isFinite(Number(structPocVal)) && Number(structPocVal) > 0 ? ' · POC ' + PriceFormatter.formatPrice(Number(structPocVal), decimals) : ''}${structFvgCount > 0 ? ' · ' + structFvgCount + ' FVG' : ''}${structAgreeScore != null ? ' · Analog Sync ' + Math.round(Number(structAgreeScore) * 100) + '%' : ''}${structMtfMeta?.mode ? ' · MTF ' + escapeHtml(structMtfMeta.mode) : ''}${structRefH > 0 ? ' · H_ref=' + structRefH : ''}${structuralPreview ? ' · ' + structuralPreview.points.length + ' bars ready' : ''}
            </div>
            ${activeTab?.structuralForecastError ? `<div style="color:var(--bear);font-size:11.5px;margin-top:4px;">${escapeHtml(activeTab.structuralForecastError)}</div>` : ''}
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-action="toggle-structural-forecast">${activeTab?.showStructuralForecast && structuralForecast?.engine?.engine_id === 'structural_wave_js' ? (isFa ? '✓ موج ساختاری روی چارت فعال است' : '✓ Structural JS on Chart') : (isFa ? 'اجرا و رسم موج ساختاری روی چارت' : 'Run & Plot Structural JS on Chart')}</button>
        </div>
      </div>`
    : '';
  const directPreviewCanvasCardHtml =
    directEnginePreview && (!nativeEvaluation || nativeEvaluation.status === 'DATA_NOT_READY')
      ? `<div class="ci-fc-card" style="margin-bottom:12px;">
          <div class="row-between" style="gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <strong style="font-size:12.5px;">${currentModel === 'smc_prediction_js' ? (isFa ? 'پیش‌نمایش مستقیم موتور نقدینگی SMC' : 'SMC Prediction Engine Live Preview') : (isFa ? 'پیش‌نمایش مستقیم موج ساختاری (Structural JS)' : 'Structural Wave JS Live Preview')}</strong>
            <span class="ci-fc-family-tag ltr-num">${directEnginePreview.points.length} bars · ${previewCandles.length} closed bars loaded</span>
          </div>
          <canvas id="forecast-studio-canvas" class="ci-fc-preview-canvas"></canvas>
        </div>`
      : '';
  const overviewContent = nativeEvaluation
    ? structuralBannerHtml + directPreviewCanvasCardHtml + renderOverviewPanel(nativeEvaluation, activeTab, decimals, isFa, state.forecastCoordView || 'independent', forecastUxMode)
    : structuralBannerHtml + '<div class="ci-fc-card"><canvas id="forecast-studio-canvas" class="ci-fc-preview-canvas"></canvas></div>';
  const nativePanel = nativeTab === 'overview'
    ? overviewContent
    : nativeTab === 'models'
      ? `<div data-forecast-comparison></div><details class="ci-fc-card"><summary>${isFa ? 'مدل‌ها و تنظیمات' : 'Models & Configuration'}</summary>${renderModelsPanel(nativeEvaluation, Number(activeTab?.decimals || 2), isFa)}</details>`
      : nativeTab === 'backtest'
        ? renderBacktestPanel(nativeEvaluation, Number(activeTab?.decimals || 2), isFa)
        : `<div data-forecast-session-archive></div>${renderLedgerPanel(Number(activeTab?.decimals || 2), isFa)}`;
  const nativeTabs = [['overview', isFa ? 'نمای پیش‌بینی' : 'Forecast'], ['models', isFa ? 'مقایسه' : 'Compare'], ['backtest', isFa ? 'دقت' : 'Accuracy'], ['ledger', isFa ? 'آرشیو' : 'Archive']];
  const nativeTabNav = nativeTabs.map(([id, label]) => '<button type="button" class="ci-fc-subtab ' + (nativeTab === id ? 'active' : '') + '" data-action="set-forecast-subtab" data-tab="' + id + '">' + label + '</button>').join('');
  const modes = [
    ['FAN_CHART', isFa ? 'ابری کوانتایل (Fan)' : 'Quantile Fan'],
    ['HYBRID', isFa ? 'ترکیبی (Fan + Bars)' : 'Hybrid (Fan + Bars)'],
    ['GHOST_CANDLES', isFa ? 'میله‌های کوانتایل' : 'Quantile Bars'],
  ];
  const activeMode = activeTab?.forecastRenderMode || state.chartPreferences.forecastRenderMode || 'FAN_CHART';
  const coordView = state.forecastCoordView === 'coordinated' ? 'coordinated' : 'independent';
  const checkedCompareCount = comparisonCandidates.filter((m) => visibleCompareIds.includes(m.modelId)).length;
  const activeModelDisplayName =
    currentModel === 'structural_wave_js'
      ? 'Structural JS'
      : currentModel === 'smc_prediction_js'
        ? (isFa ? 'موتور نقدینگی SMC' : 'SMC Prediction Engine')
        : currentModel === 'empirical_analogs'
          ? (isFa ? 'آنالوگ‌های تاریخی علّی' : 'Causal Historical Analogs')
          : currentModel === 'ensemble'
            ? 'Calibrated Ensemble (V2)'
            : currentModel === 'AUTO'
              ? (isFa ? 'خودکار (بهترین OOS)' : 'Auto (OOS Best)')
              : (nativeModelChoices.find((m) => m.id === currentModel)?.name || currentModel);
  const compareStripHtml = comparisonCandidates.length
    ? `<div class="ci-fc-control-group ci-fc-control-group-full" style="padding-top:6px;border-top:1px solid var(--border);">
        <span class="ci-fc-ctrl-label">${isFa ? 'مقایسه مسیر مدل‌ها:' : 'Compare Model Paths:'}</span>
        <div class="chip-group" style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="chip" data-action="set-all-forecast-compare" data-visible="yes">${isFa ? 'نمایش همه' : 'Show All'}</button>
          <button type="button" class="chip" data-action="set-all-forecast-compare" data-visible="no">${isFa ? 'فقط مدل فعال' : 'Active Only'}</button>
          ${comparisonCandidates.map((model) => `<label class="chip ${visibleCompareIds.includes(model.modelId) ? 'active' : ''}" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" data-action="toggle-forecast-compare-model" data-model-id="${escapeHtml(model.modelId)}" ${visibleCompareIds.includes(model.modelId) ? 'checked' : ''} />${escapeHtml(model.modelName || model.modelId)}</label>`).join('')}
        </div>
        ${
          nativeTab === 'overview'
            ? `<button type="button" class="btn btn-sm btn-primary" data-action="record-selected-forecast-models">
                ${isFa ? `ثبت گروهی (${1 + checkedCompareCount} مدل)` : `Record Selected Models (${1 + checkedCompareCount})`}
              </button>`
            : ''
        }
      </div>`
    : '';
  const nativeEvaluationPanels = '<div class="ci-fc-card" style="display:none;" aria-hidden="true"></div>';

  const evalStatus = nativeEvaluation?.status || 'DATA_NOT_READY';
  const evalStatusClass = evalStatus === 'VALID' ? 'ci-fc-badge-valid' : evalStatus === 'DATA_NOT_READY' ? 'ci-fc-badge-blocked' : 'ci-fc-badge-provisional';
  const evalStatusLabelMap = {
    VALID: isFa ? 'آماده' : 'Ready',
    PROVISIONAL: isFa ? 'آماده (احتیاط)' : 'Provisional',
    NO_EDGE: isFa ? 'بازار خنثی' : 'Neutral Market',
    INSUFFICIENT_EVIDENCE: isFa ? 'داده محدود' : 'Limited Sample',
    DATA_NOT_READY: isFa ? 'نیاز به داده بیشتر' : 'Needs More Data',
  };
  const evalStatusLabel = evalStatusLabelMap[evalStatus] || evalStatus;
  const evalEdgeGate = nativeEvaluation?.noEdgeGate;
  const evalOod = nativeEvaluation?.uncertainty?.oodStatus;
  const technicalStatusTooltip = escapeHtml(
    `${evalStatus} · ${evalEdgeGate?.gateState || '—'} · OOD: ${evalOod || '—'} · ${nativeEvaluation?.regime || '—'}`
  );
  const rawRegimeStr = String(nativeEvaluation?.regime || '').toUpperCase();
  const simpleRegimeLabel = rawRegimeStr
    ? rawRegimeStr.includes('TREND') || rawRegimeStr.includes('BULL') || rawRegimeStr.includes('BEAR')
      ? (isFa ? 'رونددار' : 'Trending')
      : (isFa ? 'رنج' : 'Ranging')
    : '';
  const evalRegimeBadge = simpleRegimeLabel
    ? `<span class="ci-fc-regime-badge" title="${escapeHtml(nativeEvaluation?.regime || '')}">${escapeHtml(simpleRegimeLabel)}</span>`
    : '';
  const horizonOptions = isNativeModelSelected ? [10, 15, 20, 30, 45, 60] : [15, 30, 45, 60, 90, 120];
  const isNativePlotted = Boolean(activeTab?.showStructuralForecast && activeTab?.structuralForecast?.engine?.engine_id === 'native_model_adapter');
  const isStructuralPlotted = Boolean(activeTab?.showStructuralForecast && activeTab?.structuralForecast?.engine?.engine_id === 'structural_wave_js');
  const primaryChartAction = isNativeModelSelected ? 'apply-native-forecast-to-chart' : 'toggle-structural-forecast';
  const isPrimaryPlotted = isNativeModelSelected ? isNativePlotted : isStructuralPlotted;

  const researchControlsHtml = `
        <details class="ci-fc-controls-drawer" ${nativeTab === 'overview' ? 'open' : ''}>
          <summary class="ci-fc-controls-drawer-summary ltr-num">
            <span>${isFa ? 'تنظیمات مدل، افق و مسیرهای مقایسه' : 'Model, Horizon & Compare Overlays'}</span>
            <span class="ci-fc-family-tag">${escapeHtml(activeModelDisplayName)} · +${horizon}b · ${checkedCompareCount} ${isFa ? 'مقایسه انتخاب‌شده' : 'compare selected'}</span>
          </summary>
          <div class="ci-fc-controls-row">
            <div class="ci-fc-control-group ci-fc-control-group-full">
              <span class="ci-fc-ctrl-label">${isFa ? 'مدل پیش‌بینی چارت:' : 'Chart Model:'}</span>
              <div class="chip-group">
                <button type="button" class="chip ${currentModel === 'structural_wave_js' ? 'active' : ''}" data-action="set-structural-forecast-model" data-model="structural_wave_js">Structural JS</button>
                ${nativeModelButtons}
              </div>
            </div>
            <div class="ci-fc-control-group">
              <span class="ci-fc-ctrl-label">${isFa ? 'افق پیش‌بینی (کندل):' : 'Horizon (bars):'}</span>
              <div class="chip-group ltr-num">${horizonOptions.map((h) => `<button type="button" class="chip ${horizon === h ? 'active' : ''}" data-action="set-structural-forecast-horizon" data-horizon="${h}">+${h}</button>`).join('')}</div>
            </div>
            <div class="ci-fc-control-group">
              <span class="ci-fc-ctrl-label">${isFa ? 'حالت نمایش:' : 'Render Mode:'}</span>
              <div class="chip-group">${modes.map(([id, label]) => `<button type="button" class="chip ${activeMode === id ? 'active' : ''}" data-action="set-forecast-render-mode" data-mode="${id}">${label}</button>`).join('')}</div>
            </div>
            <div class="ci-fc-control-group">
              <span class="ci-fc-ctrl-label">${isFa ? 'لایه MTF:' : 'MTF Layer:'}</span>
              <div class="chip-group">
                <button type="button" class="chip ${coordView === 'independent' ? 'active' : ''}" data-action="set-forecast-coord-mode" data-coord="independent">${isFa ? 'مستقل (Independent)' : 'Independent'}</button>
                <button type="button" class="chip ${coordView === 'coordinated' ? 'active' : ''}" data-action="set-forecast-coord-mode" data-coord="coordinated">${isFa ? 'هماهنگ (Coordinated)' : 'Coordinated'}</button>
              </div>
            </div>
            <div class="ci-fc-control-group">
              <span class="ci-fc-ctrl-label">${isFa ? 'باند عدم‌قطعیت:' : 'Uncertainty Band:'}</span>
              <div class="chip-group">
                <button type="button" class="chip ${activeTab?.showForecastBand !== false ? 'active' : ''}" data-action="toggle-forecast-band">${activeTab?.showForecastBand !== false ? (isFa ? 'فعال' : 'On') : (isFa ? 'خاموش' : 'Off')}</button>
              </div>
            </div>
            <details class="ci-fc-legacy-disclosure">
              <summary>${isFa ? 'خارج از هاست اشتراکی (Chronos-2 / Python)' : 'Legacy capabilities not yet migrated and verified in New'}</summary>
              <div class="chip-group" style="margin-top:6px;">
                <span class="chip" aria-disabled="true" title="${isFa ? 'Chronos-2 فعلاً روی هاست اشتراکی کنار گذاشته شده است.' : 'Chronos-2 is shelved on shared hosting.'}">${isFa ? 'Chronos-2 · منتقل‌نشده' : 'Chronos-2 · Not migrated'}</span>
                <span class="chip" aria-disabled="true" title="${isFa ? 'مدل‌های Python Worker روی هاست اشتراکی پشتیبانی نمی‌شوند.' : 'Python Worker models are unsupported on shared hosting.'}">${isFa ? 'مدل‌های Python · منتقل‌نشده' : 'Python models · Not migrated'}</span>
              </div>
            </details>
          </div>
        </details>

        `;

  return `
    <section class="ci-forecast-studio">
      <div class="ci-fc-header" data-forecast-ux-mode="${escapeHtml(forecastUxMode)}">
        <div class="ci-fc-title-row">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;max-width:100%;">
            ${renderSymbolBadge(activeCode, 28)}
            <span class="ltr-num" style="font-weight:800;font-size:14px;color:var(--text-strong);">${escapeHtml(activeCode)}</span>
            <span class="ci-fc-status-badge ${evalStatusClass}" title="${technicalStatusTooltip}">${escapeHtml(evalStatusLabel)}</span>
            ${evalRegimeBadge}
            <div class="ci-fc-ux-toggle" role="group" aria-label="${isFa ? 'حالت نمایش پیش‌بینی' : 'Forecast UX Mode'}">
              <button type="button" class="chip ${forecastUxMode === 'simple' ? 'active' : ''}" data-action="set-forecast-ux-mode" data-ux-mode="simple">${isFa ? 'ساده (Simple)' : 'Simple'}</button>
              <button type="button" class="chip ${forecastUxMode === 'research' ? 'active' : ''}" data-action="set-forecast-ux-mode" data-ux-mode="research">${isFa ? 'پژوهش (Research)' : 'Research'}</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;max-width:100%;">
            <label>${isFa ? 'یادداشت جلسه' : 'Session note'} <input data-forecast-session-note maxlength="500" ${forecastSessionStage ? 'disabled' : ''}></label>
            <button type="button" class="btn btn-sm btn-primary" data-action="run-save-forecast-session" ${!activeTab || forecastSessionStage || pendingForecastSession ? 'disabled' : ''}>
              ${isFa ? 'اجرا و ثبت همهٔ مدل‌ها' : 'Run & Save All Models'}
            </button>
            ${forecastSessionStage === 'preparing' ? `<button type="button" class="btn btn-sm" data-action="cancel-forecast-session">${isFa ? 'لغو' : 'Cancel'}</button>` : ''}
            ${pendingForecastSession && !forecastSessionStage ? `<button type="button" class="btn btn-sm" data-action="retry-save-forecast-session">${isFa ? 'تلاش دوباره برای ثبت' : 'Retry Save'}</button>` : ''}
            <span role="status" data-forecast-session-status>${escapeHtml(forecastSessionMessage)}</span>
            ${lastForecastSession?.token === localStorage.getItem('ci_session_token') ? `<details><summary>${isFa ? 'نتیجهٔ مدل‌ها' : 'Model results'}</summary><ul>${lastForecastSession.session.runs.map((run) => `<li>${escapeHtml(run.modelId)} · ${escapeHtml(run.status)}${run.reason ? ` · ${escapeHtml(run.reason)}` : ''}</li>`).join('')}</ul></details>` : ''}
            <button type="button" class="btn btn-sm" data-action="record-forecast-snapshot">
              ${isFa ? 'ثبت فقط مدل فعال' : 'Save Active Model Only'}
            </button>
            <button type="button" class="btn btn-sm ${isPrimaryPlotted ? 'btn-primary' : ''}" data-action="${primaryChartAction}" ${isNativeModelSelected && (!Array.isArray(nativeEvaluation?.points) || nativeEvaluation.points.length === 0) && !smcDirectPreview ? 'disabled' : ''}>
              ${isPrimaryPlotted ? (isFa ? '✓ مدل انتخاب‌شده روی چارت فعال است' : '✓ Selected Model on Chart') : (isFa ? 'نمایش مدل انتخاب‌شده روی چارت' : 'Show Selected Model on Chart')}
            </button>
            ${!isNativeModelSelected ? `<button type="button" class="btn btn-sm" style="display:none;" data-action="apply-native-forecast-to-chart" aria-hidden="true"></button>` : ''}
          </div>
        </div>

        ${nativeTab === 'overview' ? compareStripHtml : ''}
        <div class="ci-fc-subtabs-bar">${nativeTabNav}</div>
        ${forecastUxMode === 'research' ? researchControlsHtml : ''}
      </div>

      <div class="ci-fc-body">
        ${nativePanel}
      </div>
      ${nativeEvaluationPanels}
    </section>`;
}

export function renderApp() {
  try {
    applyTheme();
    const root = document.getElementById('app') || document.getElementById('app-root');
    if (!root) return;

    if (!state.isAuthenticated) {
      root.innerHTML = renderLoginScreen(i18n);
      bindAuthForms();
      window.__CI_APP_MOUNTED__ = true;
      return;
    }

    ensureInitialTabs();
    const activeTab = getActiveTab();
    if (activeTab) {
      activeTab.candles = getCachedOrAggregatedCandles(
        activeTab.symbolCode,
        activeTab.provider,
        activeTab.timeframe
      );
      // Strictly on-demand: Invalidate previous forecast without auto-executing without explicit user click
      // while preserving PROCESSING / COMPUTING / INSUFFICIENT_EVIDENCE / ERROR states from explicit user clicks.
      reconcileTabStructuralForecastOnRender(activeTab);
      reconcileTabChronosStateOnRender(activeTab);
    }

    const isForecastWorkspace = state.activeWorkspaceView === 'forecast';
    const activeReplay = state._forecastReplayResult;
    if (state._forecastReplayPlaying && (!isForecastWorkspace || activeReplay?.symbolCode !== activeTab?.symbolCode || activeReplay?.timeframe !== activeTab?.timeframe)) {
      stopForecastReplayPlayback();
    }
    if (typeof document !== 'undefined') {
      document.documentElement?.classList?.toggle('is-forecast-scroll', isForecastWorkspace);
      document.body?.classList?.toggle('is-forecast-scroll', isForecastWorkspace);
    }

    const scrollPositions = {};
    const scrollSelectors = [
      '.tv-wl-list',
      '.watchlist-container',
      '.tv-symbol-details-pane',
      '.tv-settings-body',
      '.tv-modal-body',
      '.modal-body',
      '.symbol-overview-modal',
      '.tv-symbol-overview-modal-body',
      '#tv-watchlist-top-pane',
      '.tv-symbols-table-container',
      '.ci-mobile-sheet',
      '.modal-card'
    ];
    scrollSelectors.forEach((sel) => {
      const element = document.querySelector(sel);
      if (element) {
        scrollPositions[sel] = { top: element.scrollTop, left: element.scrollLeft };
      }
    });

    root.innerHTML = `
      <div class="tv-app-shell ${state.isFullscreen ? 'is-fullscreen' : ''} ${isForecastWorkspace ? 'is-forecast-view' : ''}">
        ${renderTopHeaderBar(activeTab, i18n)}
        ${isForecastWorkspace
          ? `<main class="forecast-workspace">${renderForecastWorkspaceContent(activeTab)}</main>`
          : `
            <div class="tv-main-area">
              ${renderLeftToolRail(activeTab, i18n, state.activeRailPopup)}
              <main class="chart-workspace">
                <div class="chart-canvas-box">
                  ${renderOhlcvOverlay(activeTab)}
                  <canvas id="main-chart-canvas" class="chart-canvas"></canvas>
                </div>
                ${renderBottomChartBar(activeTab, i18n)}
              </main>
              ${renderRightSplitPanel(activeTab, i18n)}
            </div>
          `}
        ${renderSettingsModal(i18n)}
        ${isForecastWorkspace ? '' : renderIndicatorsModal(activeTab, i18n)}
        ${isForecastWorkspace ? '' : renderObjectTreeModal(activeTab, i18n)}
        ${renderStrategyLabModal(activeTab, i18n)}
        ${renderSymbolOverviewModal(i18n)}
        ${renderAddSymbolModal()}
        ${isForecastWorkspace ? '' : renderMobileBottomSheet(activeTab, state.mobileSheet, i18n)}
      </div>
    `;

    positionActiveTopDropdown();
    bindSettingsForms();
    if (isForecastWorkspace) {
      const studioCanvas = document.getElementById('forecast-studio-canvas');
      const studioCandles = activeTab?.candles || [];
      const studioPayload = state._forecastCanvasPayload || state._lastForecastResult || null;
      const studioDecimals = Number(activeTab?.decimals || 2);
      const studioIsDark = document.documentElement.getAttribute('data-theme') !== 'light';
      const studioCoord = state.forecastCoordView || 'independent';
      renderForecastStudioFanCanvas(
        studioCanvas,
        studioCandles,
        studioPayload,
        studioDecimals,
        studioIsDark,
        studioCoord
      );
      bindForecastCanvasHover(
        studioCanvas,
        studioCandles,
        studioPayload,
        studioDecimals,
        studioIsDark,
        studioCoord
      );
      const replayResult = state._forecastReplayResult;
      if (replayResult && replayResult.symbolCode === activeTab?.symbolCode && replayResult.timeframe === activeTab?.timeframe) {
        const replayIndex = Math.max(0, Math.min(Number(state.chartPreferences.forecastReplaySelectedWindow || 0), (replayResult.windows || []).length - 1));
        const replayWindow = replayResult.windows?.[replayIndex];
        if (replayWindow?.forecastPoints?.length && replayWindow?.historyCandles?.length) {
          const replayCanvas = document.getElementById('forecast-replay-canvas');
          const replayPayload = {
            points: replayWindow.forecastPoints,
            actualPoints: replayResult.revealed === false ? [] : replayWindow.actualPoints || [],
            selectedChartModelId: replayWindow.modelId || 'ensemble',
            renderMode: 'FAN_CHART',
            modelTrajectories: [],
          };
          renderForecastStudioFanCanvas(
            replayCanvas,
            replayWindow.historyCandles,
            replayPayload,
            studioDecimals,
            studioIsDark,
            'independent'
          );
          bindForecastCanvasHover(
            replayCanvas,
            replayWindow.historyCandles,
            replayPayload,
            studioDecimals,
            studioIsDark,
            'independent'
          );
        }
      }
      const simpleForecast = Boolean(document.querySelector('[data-forecast-simple]'));
      const simpleChart = document.querySelector('[data-simple-forecast-comparison]');
      if (simpleChart && lastForecastSession?.session) {
        const session = lastForecastSession.session;
        mountForecastComparison(simpleChart, {
          result: { modelTrajectories: session.runs, anchorClose: session.anchorClose, anchorOpenTimeUtcMs: session.anchorOpenTimeUtcMs },
          candles: session.snapshot.candles, decimals: studioDecimals, isDark: studioIsDark,
          isFa: i18n.getCurrentLanguage() === 'fa', compact: true,
        });
      }
      mountForecastSessionArchive(document.querySelector('[data-forecast-session-archive]'), {
        isFa: i18n.getCurrentLanguage() === 'fa', isDark: studioIsDark,
        readArchive: readForecastArchive, readCandles: readForecastSessionCandles, compact: simpleForecast,
      });
      const comparisonResult = state._lastForecastResult;
      mountForecastComparison(document.querySelector('[data-forecast-comparison]'), {
        result: state._forecastComparisonBuild?.result,
        candles: state._forecastComparisonBuild?.candles || studioCandles, decimals: studioDecimals, isDark: studioIsDark,
        isFa: i18n.getCurrentLanguage() === 'fa',
      });
      document.querySelectorAll('canvas[data-forecast-compare-model]').forEach((canvas) => {
        const modelId = canvas.getAttribute('data-forecast-compare-model');
        const trajectory = (comparisonResult?.modelTrajectories || []).find((item) => item.modelId === modelId && item.status === 'SUCCESS');
        if (!trajectory) return;
        renderForecastStudioFanCanvas(
          canvas,
          activeTab?.candles || [],
          { points: trajectory.points, selectedChartModelId: trajectory.modelId, renderMode: comparisonResult?.renderMode || 'FAN_CHART', modelTrajectories: [] },
          Number(activeTab?.decimals || 2),
          document.documentElement.getAttribute('data-theme') !== 'light',
          'independent'
        );
      });
      const ledgerOverlayCanvas = document.getElementById('forecast-ledger-overlay-canvas');
      if (ledgerOverlayCanvas) {
        const allEntries = defaultForecastLedger.loadEntries();
        const checkedHashes = Array.isArray(state._ledgerOverlayHashes) ? state._ledgerOverlayHashes : [];
        let selectedEntries = checkedHashes.length > 0
          ? allEntries.filter((e) => checkedHashes.includes(e.forecastHash))
          : [];
        if (selectedEntries.length === 0 && state._selectedForecastBatchId) {
          const byModel = new Map();
          for (const e of allEntries) {
            if (e.batchId === state._selectedForecastBatchId) {
              byModel.set(String(e.modelId || 'AUTO'), e);
            }
          }
          if (byModel.size >= 2) {
            selectedEntries = Array.from(byModel.values());
          }
        }
        if (selectedEntries.length === 0) {
          selectedEntries = allEntries.slice(-2);
        }
        const firstSym = selectedEntries[0]?.symbolCode || activeTab?.symbolCode;
        const firstTf = selectedEntries[0]?.timeframe || activeTab?.timeframe;
        const sameTargetEntries = selectedEntries.filter((e) => e.symbolCode === firstSym && e.timeframe === firstTf).slice(0, 4);
        const overlayCandles = sameTargetEntries.length > 0
          ? (firstSym === activeTab?.symbolCode && firstTf === activeTab?.timeframe && activeTab?.candles?.length
              ? activeTab.candles
              : getCachedOrAggregatedCandles(firstSym, activeTab?.provider || 'tvdatafeed', firstTf))
          : [];
        const overlayData = buildLedgerOverlayPayload(sameTargetEntries, overlayCandles);
        if (overlayData) {
          renderForecastStudioFanCanvas(
            ledgerOverlayCanvas,
            overlayData.histCandles,
            overlayData.payload,
            studioDecimals,
            studioIsDark,
            'independent'
          );
          bindForecastCanvasHover(
            ledgerOverlayCanvas,
            overlayData.histCandles,
            overlayData.payload,
            studioDecimals,
            studioIsDark,
            'independent'
          );
        }
      }
    } else {
      bindPanelResizers();
      bindCanvasEvents(activeTab);
      redrawActiveCanvas();
    }

    scrollSelectors.forEach((sel) => {
      const element = document.querySelector(sel);
      if (element && scrollPositions[sel]) {
        element.scrollTop = scrollPositions[sel].top;
        element.scrollLeft = scrollPositions[sel].left;
      }
    });

    window.__CI_APP_MOUNTED__ = true;
  } catch (err) {
    console.error('[Chart Intelligence] Render failed:', err);
    renderFallbackErrorBoundary(err);
  }
}

function bindPanelResizers() {
  const colResizer = document.getElementById('tv-right-col-resizer');
  const rightPanel = document.getElementById('tv-right-split-panel');
  if (colResizer && rightPanel) {
    colResizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      colResizer.classList.add('dragging');
      const startX = e.clientX;
      const startW = rightPanel.getBoundingClientRect().width;

      const onMove = (moveEv) => {
        // Right panel is on the right side in LTR layout, so dragging left (negative dx) increases its width
        const dx = startX - moveEv.clientX;
        const nextW = Math.max(185, Math.min(520, Math.round(startW + dx)));
        state.rightPanelWidth = nextW;
        rightPanel.style.width = `${nextW}px`;
        rightPanel.style.minWidth = `${nextW}px`;
        redrawActiveCanvas();
      };

      const onUp = () => {
        colResizer.classList.remove('dragging');
        savePanelLayout();
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  const rowResizer = document.getElementById('tv-right-row-resizer');
  const topPane = document.getElementById('tv-watchlist-top-pane');
  if (rowResizer && rightPanel && topPane) {
    rowResizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      rowResizer.classList.add('dragging');
      const panelRect = rightPanel.getBoundingClientRect();

      const onMove = (moveEv) => {
        if (panelRect.height <= 100) return;
        const relY = moveEv.clientY - panelRect.top;
        const ratio = Math.max(0.22, Math.min(0.78, relY / panelRect.height));
        state.watchlistTopRatio = ratio;
        const pct = Math.round(ratio * 100);
        topPane.style.flex = `0 0 ${pct}%`;
        topPane.style.height = `${pct}%`;
      };

      const onUp = () => {
        rowResizer.classList.remove('dragging');
        savePanelLayout();
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }
}

let pendingRafRedraw = 0;

function minBarsForTimeframe(tf) {
  const norm = String(tf || 'M15').toUpperCase();
  if (norm === 'M15') return 4800;
  if (norm === 'M30' || norm === 'H1') return 4000;
  if (norm === 'H4') return 2000;
  if (norm === 'D1') return 2500;
  return 600;
}

function maybeTriggerDeepBackfill(tab) {
  if (!tab || !tab.symbolCode) return;
  const tf = String(tab.timeframe || 'M15').toUpperCase();
  const configuredMax = Math.max(500, Math.min(5000, Number(state.chartPreferences.candleFetchLimit || 5000)));
  const goalBars = Math.min(configuredMax, minBarsForTimeframe(tf));
  const count = Array.isArray(tab.candles) ? tab.candles.length : 0;
  if (count >= goalBars) return;
  const attemptKey = `${tab.symbolCode}_${tab.provider || 'tvdatafeed'}_${tf}_${count}`;
  if (tab._backfillAttemptedKey === attemptKey || tab._isBackfilling) return;
  tab._backfillAttemptedKey = attemptKey;
  tab._isBackfilling = true;
  syncSymbolNow(
    tab.symbolCode,
    tf,
    () => {
      tab.candles = getCachedOrAggregatedCandles(tab.symbolCode, tab.provider, tf);
      tab._isBackfilling = false;
      scheduleCanvasRedraw();
    },
    true
  )
    .catch(() => {
      tab._isBackfilling = false;
    });
}

function redrawActiveCanvas() {
  if (pendingRafRedraw) {
    cancelAnimationFrame(pendingRafRedraw);
    pendingRafRedraw = 0;
  }
  const canvas = document.getElementById('main-chart-canvas');
  const activeTab = getActiveTab();
  if (canvas && activeTab) {
    renderCandlestickCanvas(canvas, activeTab, i18n);
    const box = canvas.closest('.chart-canvas-box');
    if (box) {
      const oldOverlay = box.querySelector('.tv-ohlc-overlay');
      const temp = document.createElement('div');
      temp.innerHTML = renderOhlcvOverlay(activeTab);
      const nextOverlay = temp.firstElementChild;
      if (oldOverlay) {
        if (nextOverlay) {
          oldOverlay.replaceWith(nextOverlay);
        } else {
          oldOverlay.remove();
        }
      } else if (nextOverlay) {
        box.prepend(nextOverlay);
      }
    }
  }
}

function scheduleCanvasRedraw() {
  if (pendingRafRedraw) return;
  pendingRafRedraw = requestAnimationFrame(() => {
    pendingRafRedraw = 0;
    redrawActiveCanvas();
  });
}

function bindCanvasEvents(activeTab) {
  const canvas = document.getElementById('main-chart-canvas');
  if (!canvas || !activeTab) return;

  const box = canvas.closest('.chart-canvas-box');
  if (box && typeof ResizeObserver !== 'undefined') {
    if (canvasResizeObserver) {
      canvasResizeObserver.disconnect();
    }
    canvasResizeObserver = new ResizeObserver(() => {
      redrawActiveCanvas();
    });
    canvasResizeObserver.observe(box);
  }

  let isDragging = false;
  let dragStartX = 0;
  let dragStartOffset = 0;
  let isScalingAxis = false;
  let scaleStartY = 0;
  let scaleStartFactor = 1.0;

  // Shared drawing placement helper for both desktop mouse and mobile 1-finger touch
  const placeDrawingAtPoint = (x, y, meta) => {
    const tool = activeTab.activeTool || activeTab.activeDrawingTool || 'cursor';
    if (!tool || tool === 'cursor' || !meta || !meta.visible || meta.visible.length === 0) return false;
    const idx = Math.max(0, Math.min(meta.visible.length - 1, Math.floor(x / meta.slotW)));
    const candle = meta.visible[idx];
    if (!candle) return false;
    const rawPrice = meta.yToPrice(y);
    const price = activeTab.isMagnetMode
      ? DrawingGeometry.snapToCandleOhlc(candle.open, candle.high, candle.low, candle.close, rawPrice)
      : rawPrice;
    const openSec = Number(
      candle.openTimeSec || Math.floor(Number(candle.open_time_utc_ms || 0) / 1000)
    );
    const openMs = openSec * 1000;
    const drawKey = `${activeTab.symbolCode}_${activeTab.timeframe}`;

    if (tool === 'hline' || tool === 'horizontal_line') {
      activeTab.drawings.push({
        id: 'd_' + Date.now(),
        type: 'horizontal_line',
        price: price,
        price1: price,
        colorHex: activeTab.activeDrawingColorHex,
        strokeWidthPx: activeTab.activeDrawingWidthPx,
        lineWidthPx: activeTab.activeDrawingWidthPx,
      });
      activeTab.activeTool = 'cursor';
      activeTab.activeDrawingTool = 'cursor';
      saveDrawings(drawKey, activeTab.drawings);
      renderApp();
      return true;
    }
    if (tool === 'vline' || tool === 'vertical_line') {
      activeTab.drawings.push({
        id: 'd_' + Date.now(),
        type: 'vertical_line',
        timeUtcMillis: openMs,
        time1EpochSec: openSec,
        colorHex: activeTab.activeDrawingColorHex,
        strokeWidthPx: activeTab.activeDrawingWidthPx,
        lineWidthPx: activeTab.activeDrawingWidthPx,
      });
      activeTab.activeTool = 'cursor';
      activeTab.activeDrawingTool = 'cursor';
      saveDrawings(drawKey, activeTab.drawings);
      renderApp();
      return true;
    }
    if (tool === 'trend' || tool === 'trend_line' || tool === 'fib' || tool === 'fib_retracement') {
      const canonicalType = tool === 'fib' || tool === 'fib_retracement' ? 'fib_retracement' : 'trend_line';
      if (!activeTab.pendingTrendStart) {
        activeTab.pendingTrendStart = { timeUtcMillis: openMs, time1EpochSec: openSec, price1: price };
        activeTab.pendingAnchors = [{ timeUtcMillis: openMs, price }];
        scheduleCanvasRedraw();
        showFloatingToast(
          i18n.getCurrentLanguage() === 'fa'
            ? 'نقطه دوم را روی نمودار لمس یا کلیک کنید (1 / 2)'
            : 'Click or tap anchor 2 on chart (1 / 2)'
        );
      } else {
        activeTab.drawings.push({
          id: 'd_' + Date.now(),
          type: canonicalType,
          startTimeUtcMillis: activeTab.pendingTrendStart.timeUtcMillis,
          endTimeUtcMillis: openMs,
          startPrice: activeTab.pendingTrendStart.price1,
          endPrice: price,
          time1EpochSec: activeTab.pendingTrendStart.time1EpochSec,
          price1: activeTab.pendingTrendStart.price1,
          time2EpochSec: openSec,
          price2: price,
          colorHex: activeTab.activeDrawingColorHex,
          strokeWidthPx: activeTab.activeDrawingWidthPx,
          lineWidthPx: activeTab.activeDrawingWidthPx,
        });
        activeTab.pendingTrendStart = null;
        activeTab.pendingAnchors = [];
        activeTab.activeTool = 'cursor';
        activeTab.activeDrawingTool = 'cursor';
        saveDrawings(drawKey, activeTab.drawings);
        renderApp();
      }
      return true;
    }
    if (tool === 'long_position' || tool === 'short_position') {
      const stepMs = PriceFormatter.stepMilliseconds(activeTab.timeframe);
      const endMs = openMs + stepMs * 8;
      const span = Math.max((meta.maxP - meta.minP) * 0.14, price * 0.004);
      const isLong = tool === 'long_position';
      const targetPrice = isLong ? price + span * 1.8 : Math.max(0.0001, price - span * 1.8);
      const stopPrice = isLong ? Math.max(0.0001, price - span * 0.9) : price + span * 0.9;
      activeTab.drawings.push({
        id: 'd_' + Date.now(),
        type: tool,
        startTimeUtcMillis: openMs,
        endTimeUtcMillis: endMs,
        entryPrice: price,
        targetPrice,
        stopPrice,
        colorHex: isLong ? '#26A69A' : '#EF5350',
        strokeWidthPx: activeTab.activeDrawingWidthPx,
        lineWidthPx: activeTab.activeDrawingWidthPx,
      });
      activeTab.activeTool = 'cursor';
      activeTab.activeDrawingTool = 'cursor';
      saveDrawings(drawKey, activeTab.drawings);
      renderApp();
      return true;
    }
    if (PHASE2_DRAWING_TOOLS.has(tool)) {
      const needed = DrawingGeometry.requiredAnchorsForTool(tool);
      const nextAnchors = [...(activeTab.pendingAnchors || []), { timeUtcMillis: openMs, price }];
      if (nextAnchors.length < needed) {
        activeTab.pendingAnchors = nextAnchors;
        scheduleCanvasRedraw();
        showFloatingToast(
          i18n.getCurrentLanguage() === 'fa'
            ? `نقطه ${nextAnchors.length} از ${needed} ثبت شد`
            : `Anchor ${nextAnchors.length} / ${needed} placed`
        );
      } else {
        const newDrawing = {
          id: 'd_' + Date.now(),
          type: tool,
          anchors: nextAnchors,
          variant: tool === 'pitchfork' ? String(activeTab.pitchforkVariant || 'original') : 'original',
          colorHex: activeTab.activeDrawingColorHex,
          strokeWidthPx: activeTab.activeDrawingWidthPx,
          lineWidthPx: activeTab.activeDrawingWidthPx,
        };
        activeTab.drawings.push(newDrawing);
        activeTab.selectedDrawingId = newDrawing.id;
        activeTab.pendingAnchors = [];
        activeTab.pendingTrendStart = null;
        activeTab.activeTool = 'cursor';
        activeTab.activeDrawingTool = 'cursor';
        saveDrawings(drawKey, activeTab.drawings);
        renderApp();
      }
      return true;
    }
    return false;
  };

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const meta = canvas._chartMeta;
    if (!meta) return;

    if (x > meta.chartW) {
      isScalingAxis = true;
      scaleStartY = y;
      scaleStartFactor = Number(activeTab.priceScaleFactor || 1.0);
      return;
    }

    const tool = activeTab.activeTool || activeTab.activeDrawingTool || 'cursor';
    if (tool && tool !== 'cursor') {
      placeDrawingAtPoint(x, y, meta);
      return;
    } else if (canvas._chartLayout && Array.isArray(activeTab.drawings) && activeTab.drawings.length > 0) {
      const tol = Number(state.chartPreferences.drawingHitTolerancePx || 24);
      const hit = DrawingGeometry.hitTestDrawing(
        activeTab.drawings,
        x,
        y,
        canvas._chartLayout.timeToX,
        canvas._chartLayout.priceToY,
        tol
      );
      const nextSelId = hit ? hit.id : null;
      if (activeTab.selectedDrawingId !== nextSelId) {
        activeTab.selectedDrawingId = nextSelId;
        renderApp();
      }
    }

    isDragging = true;
    dragStartX = x;
    dragStartOffset = Number(activeTab.scrollOffset || 0);
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const meta = canvas._chartMeta;
    if (!meta) return;

    if (isScalingAxis) {
      const dy = y - scaleStartY;
      activeTab.isAutoScaleY = false;
      activeTab.priceScaleFactor = Math.max(0.25, Math.min(4.0, scaleStartFactor * (1 + dy * 0.005)));
      scheduleCanvasRedraw();
      return;
    }

    if (isDragging) {
      const dx = x - dragStartX;
      const deltaBars = Math.round(dx / Math.max(0.5, meta.slotW));
      const maxOffset = Math.max(0, (activeTab.candles || []).length - 5);
      activeTab.scrollOffset = Math.max(0, Math.min(maxOffset, dragStartOffset + deltaBars));
      if (activeTab.scrollOffset >= Math.max(0, maxOffset - 15)) {
        maybeTriggerDeepBackfill(activeTab);
      }
      scheduleCanvasRedraw();
      return;
    }

    if (x <= meta.chartW) {
      const idx = Math.max(0, Math.min(meta.visible.length - 1, Math.floor(x / meta.slotW)));
      if (activeTab.hoverIndex !== idx || Math.abs((activeTab.hoverY || 0) - y) >= 1) {
        activeTab.hoverIndex = idx;
        activeTab.hoverY = y;
        scheduleCanvasRedraw();
      }
    }
  });

  if (window._ciCanvasMouseUp) {
    window.removeEventListener('mouseup', window._ciCanvasMouseUp);
  }
  window._ciCanvasMouseUp = () => {
    if (isDragging) {
      saveOpenTabsToStorage();
    }
    isDragging = false;
    isScalingAxis = false;
  };
  window.addEventListener('mouseup', window._ciCanvasMouseUp);

  canvas.addEventListener('mouseleave', () => {
    activeTab.hoverIndex = null;
    activeTab.hoverY = null;
    scheduleCanvasRedraw();
  });

  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const meta = canvas._chartMeta;
    if (meta && x > meta.chartW) {
      activeTab.isAutoScaleY = true;
      activeTab.priceScaleFactor = 1.0;
      activeTab.verticalPriceOffset = 0.0;
      saveOpenTabsToStorage();
      renderApp();
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const step = e.deltaY > 0 ? Math.max(4, Number(state.chartPreferences.zoomStepCandles || 6)) : -Math.max(4, Number(state.chartPreferences.zoomStepCandles || 6));
      const maxZoomCap = Math.min(5000, Math.max(200, ((activeTab.candles || []).length || 400) + 12));
      activeTab.visibleCount = Math.max(15, Math.min(maxZoomCap, (activeTab.visibleCount || 48) + step));
      if (step > 0) {
        maybeTriggerDeepBackfill(activeTab);
      }
      saveOpenTabsToStorage();
      scheduleCanvasRedraw();
    },
    { passive: false }
  );

  // Mobile/Tablet Touch Support: 1-finger tap drawing, selected-drawing drag-to-translate, pan, 2-finger pinch-zoom, and long-press crosshair inspection
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartOffset = 0;
  let touchMoved = false;
  let isTouchInspecting = false;
  let touchLongPressTimer = null;
  let pinchStartDist = 0;
  let pinchStartVisibleCount = 48;
  let touchDraggingDrawing = null;

  const cancelTouchLongPress = () => {
    if (touchLongPressTimer) {
      clearTimeout(touchLongPressTimer);
      touchLongPressTimer = null;
    }
  };

  const updateTouchCrosshair = (clientX, clientY) => {
    const meta = canvas._chartMeta;
    if (!meta || !meta.visible || meta.visible.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x <= meta.chartW) {
      const idx = Math.max(0, Math.min(meta.visible.length - 1, Math.floor(x / meta.slotW)));
      activeTab.hoverIndex = idx;
      activeTab.hoverY = y;
      scheduleCanvasRedraw();
    }
  };

  canvas.addEventListener(
    'touchstart',
    (e) => {
      cancelTouchLongPress();
      touchMoved = false;
      touchDraggingDrawing = null;
      if (e.touches.length === 1) {
        const rect = canvas.getBoundingClientRect();
        const t = e.touches[0];
        touchStartX = t.clientX - rect.left;
        touchStartY = t.clientY - rect.top;
        touchStartOffset = Number(activeTab.scrollOffset || 0);
        pinchStartDist = 0;
        isTouchInspecting = false;

        const tool = activeTab.activeTool || activeTab.activeDrawingTool || 'cursor';
        const meta = canvas._chartMeta;
        if (
          tool === 'cursor' &&
          activeTab.selectedDrawingId &&
          canvas._chartLayout &&
          meta &&
          touchStartX <= meta.chartW &&
          Array.isArray(activeTab.drawings)
        ) {
          const tol = Math.max(24, Number(state.chartPreferences.drawingHitTolerancePx || 28));
          const hit = DrawingGeometry.hitTestDrawing(
            activeTab.drawings,
            touchStartX,
            touchStartY,
            canvas._chartLayout.timeToX,
            canvas._chartLayout.priceToY,
            tol
          );
          if (hit && hit.id === activeTab.selectedDrawingId && !hit.locked) {
            touchDraggingDrawing = {
              id: hit.id,
              orig: { ...hit },
              startPrice: meta.yToPrice(touchStartY),
              stepMs: PriceFormatter.stepMilliseconds(activeTab.timeframe),
            };
            return;
          }
        }

        if (tool === 'cursor') {
          touchLongPressTimer = setTimeout(() => {
            if (!touchMoved && !touchDraggingDrawing) {
              isTouchInspecting = true;
              updateTouchCrosshair(t.clientX, t.clientY);
            }
          }, 320);
        }
      } else if (e.touches.length === 2) {
        isTouchInspecting = false;
        touchDraggingDrawing = null;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy);
        pinchStartVisibleCount = Number(activeTab.visibleCount || 48);
      }
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      const meta = canvas._chartMeta;
      if (!meta) return;
      if (e.touches.length === 2 && pinchStartDist > 10) {
        cancelTouchLongPress();
        touchMoved = true;
        touchDraggingDrawing = null;
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.max(10, Math.hypot(dx, dy));
        const zoomFactor = dist / pinchStartDist;
        const maxZoomCap = Math.max(1500, Math.min(5000, Math.round(((activeTab.candles || []).length || 600) * 1.4)));
        const nextCount = Math.round(pinchStartVisibleCount / zoomFactor);
        activeTab.visibleCount = Math.max(15, Math.min(maxZoomCap, nextCount));
        if (zoomFactor < 1) {
          maybeTriggerDeepBackfill(activeTab);
        }
        scheduleCanvasRedraw();
      } else if (e.touches.length === 1 && pinchStartDist === 0) {
        const t = e.touches[0];
        if (isTouchInspecting) {
          e.preventDefault();
          updateTouchCrosshair(t.clientX, t.clientY);
          return;
        }
        const rect = canvas.getBoundingClientRect();
        const x = t.clientX - rect.left;
        const y = t.clientY - rect.top;
        if (Math.hypot(x - touchStartX, y - touchStartY) > 8) {
          touchMoved = true;
          cancelTouchLongPress();
        }
        if (touchDraggingDrawing) {
          e.preventDefault();
          const curPrice = meta.yToPrice(y);
          const deltaPrice = curPrice - touchDraggingDrawing.startPrice;
          const deltaBars = Math.round((x - touchStartX) / Math.max(0.5, meta.slotW));
          const deltaTimeMs = deltaBars * touchDraggingDrawing.stepMs;
          const translated = DrawingGeometry.translateDrawing(
            touchDraggingDrawing.orig,
            deltaTimeMs,
            deltaPrice
          );
          activeTab.drawings = (activeTab.drawings || []).map((d) =>
            d.id === touchDraggingDrawing.id ? translated : d
          );
          scheduleCanvasRedraw();
          return;
        }
        e.preventDefault();
        const dx = x - touchStartX;
        const deltaBars = Math.round(dx / Math.max(0.5, meta.slotW));
        const maxOffset = Math.max(0, (activeTab.candles || []).length - 5);
        activeTab.scrollOffset = Math.max(0, Math.min(maxOffset, touchStartOffset + deltaBars));
        if (activeTab.scrollOffset >= Math.max(0, maxOffset - 15)) {
          maybeTriggerDeepBackfill(activeTab);
        }
        scheduleCanvasRedraw();
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    'touchend',
    (e) => {
      cancelTouchLongPress();
      const meta = canvas._chartMeta;
      if (touchDraggingDrawing) {
        const drawKey = `${activeTab.symbolCode}_${activeTab.timeframe}`;
        saveDrawings(drawKey, activeTab.drawings);
        touchDraggingDrawing = null;
        renderApp();
        return;
      }
      if (!touchMoved && !isTouchInspecting && meta) {
        const tool = activeTab.activeTool || activeTab.activeDrawingTool || 'cursor';
        if (tool && tool !== 'cursor' && touchStartX <= meta.chartW) {
          if (e.cancelable) e.preventDefault();
          placeDrawingAtPoint(touchStartX, touchStartY, meta);
          isTouchInspecting = false;
          pinchStartDist = 0;
          return;
        }
        if (
          tool === 'cursor' &&
          touchStartX <= meta.chartW &&
          canvas._chartLayout &&
          Array.isArray(activeTab.drawings) &&
          activeTab.drawings.length > 0
        ) {
          const tol = Math.max(24, Number(state.chartPreferences.drawingHitTolerancePx || 28));
          const hit = DrawingGeometry.hitTestDrawing(
            activeTab.drawings,
            touchStartX,
            touchStartY,
            canvas._chartLayout.timeToX,
            canvas._chartLayout.priceToY,
            tol
          );
          const nextSelId = hit ? hit.id : null;
          if (activeTab.selectedDrawingId !== nextSelId) {
            activeTab.selectedDrawingId = nextSelId;
            renderApp();
          }
        } else if (activeTab.hoverIndex !== null) {
          activeTab.hoverIndex = null;
          activeTab.hoverY = null;
          scheduleCanvasRedraw();
        }
      }
      isTouchInspecting = false;
      pinchStartDist = 0;
      saveOpenTabsToStorage();
    },
    { passive: false }
  );
}

function bindAuthForms() {
  const authForm = document.getElementById('auth-form');
  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(authForm);
      const username = String(fd.get('username') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const confirm = String(fd.get('confirm_password') || '');

      if (!state.isOwnerRegistered && password.length < 8) {
        state.authErrorKey = 'error_password_short';
        renderApp();
        return;
      }
      if (!state.isOwnerRegistered && password !== confirm) {
        state.authErrorKey = 'error_password_mismatch';
        renderApp();
        return;
      }
      const res = await loginOrRegisterOwner(username, email, password);
      if (!res.ok) {
        state.authErrorKey = res.errorKey || 'error_invalid_credentials';
      } else {
        state.authErrorKey = '';
        await downloadWorkspaceSync();
        ensureInitialTabs();
        await syncAllWatchlistSymbols(renderApp);
      }
      renderApp();
    });
  }

  const forgotReq = document.getElementById('forgot-request-form');
  if (forgotReq) {
    forgotReq.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(forgotReq);
      const email = String(fd.get('email') || '').trim();
      const res = await requestPasswordResetCode(email);
      if (res && res.ok) {
        state.authMode = 'forgot_verify';
        state.authInfoKey = 'status_recovery_code_sent';
        state.authErrorKey = '';
      } else {
        state.authErrorKey = (res && res.errorKey) || 'error_email_not_found';
      }
      renderApp();
    });
  }

  const forgotVer = document.getElementById('forgot-verify-form');
  if (forgotVer) {
    forgotVer.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(forgotVer);
      const email = String(fd.get('email') || '').trim();
      const code = String(fd.get('recovery_code') || '').trim();
      const np = String(fd.get('new_password') || '');
      const cp = String(fd.get('confirm_password') || '');
      if (np.length < 8) {
        state.authErrorKey = 'error_password_short';
        renderApp();
        return;
      }
      if (np !== cp) {
        state.authErrorKey = 'error_password_mismatch';
        renderApp();
        return;
      }
      const res = await confirmPasswordResetCode(email, code, np);
      if (res && res.ok) {
        state.authMode = 'login';
        state.authInfoKey = 'status_password_reset_success';
        state.authErrorKey = '';
      } else {
        state.authErrorKey = (res && res.errorKey) || 'error_invalid_recovery_code';
      }
      renderApp();
    });
  }
}

function bindSettingsForms() {
  const emailForm = document.getElementById('settings-email-form');
  if (emailForm) {
    emailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(emailForm);
      const email = String(fd.get('recovery_email') || '').trim();
      const res = await updateOwnerEmailOnServer(email);
      state.statusBannerKey = res && res.ok
        ? 'settings_email_updated_toast'
        : (res && res.errorKey) || 'error_invalid_email';
      showFloatingToast(i18n.t(state.statusBannerKey));
      renderApp();
    });
  }

  const passForm = document.getElementById('settings-password-form');
  if (passForm) {
    passForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(passForm);
      const np = String(fd.get('new_password') || '');
      if (np.length < 8) {
        state.statusBannerKey = 'error_password_short';
        showFloatingToast(i18n.t('error_password_short'));
        renderApp();
        return;
      }
      const res = await updateOwnerPasswordOnServer(np);
      state.statusBannerKey = res && res.ok
        ? 'settings_password_updated_toast'
        : (res && res.errorKey) || 'error_unauthorized';
      showFloatingToast(i18n.t(state.statusBannerKey));
      renderApp();
    });
  }

  const adminCreateUserForm = document.getElementById('admin-create-user-form');
  if (adminCreateUserForm) {
    adminCreateUserForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(adminCreateUserForm);
      const username = String(fd.get('username') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const role = String(fd.get('role') || 'viewer');
      const res = await createAdminUser({ username, email, password, role });
      if (res && res.ok) {
        showFloatingToast(i18n.getCurrentLanguage() === 'fa' ? 'کاربر جدید با موفقیت ایجاد شد.' : 'User account created.');
      } else {
        showFloatingToast((res && res.error) || 'Failed to create user');
      }
      renderApp();
    });
  }

  const byokForm = document.getElementById('settings-byok-form');
  if (byokForm) {
    byokForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const tdEl = document.getElementById('byok-twelve-data');
      const stqEl = document.getElementById('byok-stooq');
      const avEl = document.getElementById('byok-alphavantage');
      const fhEl = document.getElementById('byok-finnhub');
      saveLocalByokKeys({
        twelveDataApiKey: tdEl ? String(tdEl.value || '').trim() : '',
        stooqApiKey: stqEl ? String(stqEl.value || '').trim() : '',
        alphaVantageApiKey: avEl ? String(avEl.value || '').trim() : '',
        finnhubApiKey: fhEl ? String(fhEl.value || '').trim() : '',
      });
      state.statusBannerKey = 'settings_byok_saved';
      showFloatingToast(i18n.t('settings_byok_saved'));
      renderApp();
    });
  }

  const backupExportForm = document.getElementById('backup-export-form');
  if (backupExportForm) {
    backupExportForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const passEl = document.getElementById('backup-export-passphrase');
      const pass = String((passEl && passEl.value) || '');
      if (pass.length < 8) {
        showFloatingToast(i18n.t('error_password_short'));
        return;
      }
      const res = await exportEncryptedBackup(pass);
      if (res && res.ok && res.backup) {
        const stamp = new Date().toISOString().slice(0, 10);
        triggerTextDownload(
          `chart_intelligence_backup_${stamp}.cibak.json`,
          'application/json;charset=utf-8',
          JSON.stringify(res.backup, null, 2)
        );
        state.backupStatusMessage = 'Encrypted AES-256-GCM backup exported.';
        showFloatingToast(state.backupStatusMessage);
      } else {
        state.backupStatusMessage = (res && res.error) || 'Backup export failed';
        showFloatingToast(state.backupStatusMessage);
      }
      renderApp();
    });
  }

  const backupRestoreForm = document.getElementById('backup-restore-form');
  if (backupRestoreForm) {
    backupRestoreForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById('backup-restore-file');
      const passInput = document.getElementById('backup-restore-passphrase');
      const file = fileInput && fileInput.files ? fileInput.files[0] : null;
      const pass = String((passInput && passInput.value) || '');
      if (!file || pass.length < 8) {
        showFloatingToast(i18n.t('error_password_short'));
        return;
      }
      try {
        const parsed = JSON.parse(await file.text());
        const res = await restoreEncryptedBackup(parsed, pass);
        if (res && res.ok) {
          await downloadWorkspaceSync();
          ensureInitialTabs();
          state.backupStatusMessage = 'Workspace restored & verified cleanly.';
          showFloatingToast(state.backupStatusMessage);
        } else {
          state.backupStatusMessage = (res && res.error) || 'Restore failed: wrong passphrase or tampered file.';
          showFloatingToast(state.backupStatusMessage);
        }
      } catch {
        state.backupStatusMessage = 'Invalid .cibak.json archive file.';
        showFloatingToast(state.backupStatusMessage);
      }
      renderApp();
    });
  }

  const bytesToBase64 = (bytes) => {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  };

  const applyImportedBarsLocally = (symbolCode, provider, timeframe, newBars) => {
    if (!Array.isArray(newBars) || newBars.length === 0) return;
    const key = `${symbolCode}_${provider}_${timeframe}`;
    const existing = getCachedOrAggregatedCandles(symbolCode, provider, timeframe) || [];
    const merged = mergeCandlesIdempotent(existing, newBars, timeframe, Date.now(), symbolCode);
    saveCandlesToCache(key, merged, 5000, symbolCode);

    const symObj = state.symbols.find((s) => s.symbolCode === symbolCode);
    if (symObj) {
      if (!Array.isArray(symObj.allowedProviders)) symObj.allowedProviders = [];
      if (!symObj.allowedProviders.includes(provider)) {
        symObj.allowedProviders.push(provider);
      }
      if (symObj.activeProvider === provider && symObj.timeframe === timeframe && merged.length > 0) {
        const last = merged[merged.length - 1];
        symObj.candles = merged.slice(-1500);
        symObj.lastClose = last.close;
        symObj.lastCandleUtc = last.open_time_utc_iso || '';
        symObj.connectionStatus = 'LIVE';
      }
      saveSymbolsToStorage();
    }

    for (const t of state.openTabs) {
      if (t.symbolCode === symbolCode && t.provider === provider && t.timeframe === timeframe) {
        t.candles = merged.slice(-2500);
        invalidateTabStructuralForecastIfStale(t);
        invalidateTabChronosIfStale(t);
      }
    }
  };

  const historicalImportForm = document.getElementById('historical-import-form');
  if (historicalImportForm) {
    historicalImportForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const symCode = String(document.getElementById('historical-import-symbol')?.value || 'SPOTBRENT').toUpperCase();
      const provider = String(document.getElementById('historical-import-provider')?.value || 'local_csv').toLowerCase();
      const tf = String(document.getElementById('historical-import-tf')?.value || 'D1').toUpperCase();
      const qualityStatus = String(document.getElementById('historical-import-quality')?.value || 'OFFICIAL').toUpperCase();
      const fileEl = document.getElementById('historical-import-file');
      const file = fileEl && fileEl.files ? fileEl.files[0] : null;
      if (!file) return;

      const bytes = new Uint8Array(await file.arrayBuffer());
      if (isImageBytesOrFilename(bytes, file.name, file.type || '')) {
        state.importStatusMessage = i18n.t('error_image_upload_forbidden') || 'Image files cannot be imported as price history.';
        showFloatingToast(state.importStatusMessage);
        renderApp();
        return;
      }

      const localParsed = parseHistoricalBytes(bytes, file.name, tf, symCode, file.type || '');
      if (!localParsed.ok) {
        state.importStatusMessage = `${localParsed.errorCode || 'PARSE_FAILED'} (${file.name})`;
        showFloatingToast(state.importStatusMessage);
        renderApp();
        return;
      }

      const effTf = localParsed.effectiveTimeframe || tf;
      applyImportedBarsLocally(symCode, provider, effTf, localParsed.candles);

      const res = await uploadHistoricalImport({
        action: 'import',
        symbol: symCode,
        provider,
        timeframe: effTf,
        qualityStatus,
        fileName: file.name,
        mimeType: file.type || '',
        fileBase64: bytesToBase64(bytes),
      });

      if (res && res.ok && res.data) {
        if (Array.isArray(res.data.candles) && res.data.candles.length > 0) {
          applyImportedBarsLocally(symCode, provider, res.data.effective_timeframe || effTf, res.data.candles);
        }
        const batch = res.data.batch || {};
        state.importStatusMessage = `Imported ${res.data.candles_count || localParsed.candles.length} bars (${symCode} · ${effTf}) — +${batch.rows_inserted ?? localParsed.candles.length} new / ~${batch.rows_corrected ?? 0} corrected.`;
        await fetchImportBatches();
      } else {
        state.importStatusMessage = `Cached ${localParsed.candles.length} bars locally (${effTf}); server note: ${(res && (res.error || res.errorCode)) || 'offline'}`;
      }
      showFloatingToast(state.importStatusMessage);
      renderApp();
      redrawActiveCanvas();
    });
  }

  const manualOhlcForm = document.getElementById('manual-ohlc-form');
  if (manualOhlcForm) {
    manualOhlcForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const symCode = String(document.getElementById('historical-import-symbol')?.value || 'SPOTBRENT').toUpperCase();
      const provider = String(document.getElementById('historical-import-provider')?.value || 'local_csv').toLowerCase();
      const tf = String(document.getElementById('historical-import-tf')?.value || 'D1').toUpperCase();
      const qualityStatus = String(document.getElementById('historical-import-quality')?.value || 'CORRECTED').toUpperCase();
      const dateTimeInput = String(document.getElementById('manual-ohlc-datetime')?.value || '').trim();
      const open = document.getElementById('manual-ohlc-open')?.value;
      const high = document.getElementById('manual-ohlc-high')?.value;
      const low = document.getElementById('manual-ohlc-low')?.value;
      const close = document.getElementById('manual-ohlc-close')?.value;
      const volume = document.getElementById('manual-ohlc-volume')?.value || 0;

      const candle = buildManualCandle({ dateTimeInput, open, high, low, close, volume, timeframe: tf });
      if (!candle) {
        state.importStatusMessage = 'Invalid manual OHLC values or UTC timestamp.';
        showFloatingToast(state.importStatusMessage);
        renderApp();
        return;
      }

      applyImportedBarsLocally(symCode, provider, tf, [candle]);

      const res = await uploadHistoricalImport({
        action: 'manual',
        symbol: symCode,
        provider,
        timeframe: tf,
        qualityStatus,
        fileName: 'manual_ohlc_entry',
        manualCandles: [candle],
      });

      if (res && res.ok && res.data) {
        const batch = res.data.batch || {};
        state.importStatusMessage = `Saved manual ${symCode} (${tf}) bar at ${candle.open_time_utc_iso} — +${batch.rows_inserted ?? 1} / ~${batch.rows_corrected ?? 0} corr.`;
        await fetchImportBatches();
      } else {
        state.importStatusMessage = `Saved manual bar locally (${candle.open_time_utc_iso}); server note: ${(res && (res.error || res.errorCode)) || 'offline'}`;
      }
      showFloatingToast(state.importStatusMessage);
      renderApp();
      redrawActiveCanvas();
    });
  }

  const addSymForm = document.getElementById('add-symbol-form');
  if (addSymForm) {
    addSymForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(addSymForm);
      const code = sanitizeSymbolCode(fd.get('symbol_code') || '');
      const title = String(fd.get('symbol_title') || '').trim().slice(0, 64);
      const provider = 'tvdatafeed';
      if (!code || code.length < 2) {
        showFloatingToast(i18n.t('error_invalid_symbol') || 'Invalid symbol code (A-Z, 0-9, ., _, :, -)');
        return;
      }
      if (!state.symbols.some((s) => s.symbolCode === code)) {
        const initTf = 'M15';
        state.symbols.push({
          symbolCode: code,
          customTitle: title || code,
          decimals: 2,
          inWatchlist: true,
          activeProvider: provider,
          allowedProviders: ['tvdatafeed', 'biquote', 'twelve_data', 'dukascopy', 'yahoo_finance', 'stooq'],
          timeframe: initTf,
          lastClose: 0,
          lastCandleUtc: '',
          candles: [],
          isCustom: true,
        });
        saveSymbolsToStorage();
        state.isAddSymbolModalOpen = false;
        await syncSymbolNow(code, initTf, renderApp);
      }
      renderApp();
    });
  }
}

function positionActiveTopDropdown() {
  const key = state.activeTopDropdown;
  if (!key || typeof document === 'undefined') return;
  const trigger = document.querySelector(`[data-action="toggle-top-dropdown"][data-dropdown="${key}"]`);
  const menu = document.querySelector(`[data-top-dropdown-menu="${key}"]`);
  if (!trigger || !menu) return;
  const rect = trigger.getBoundingClientRect();
  const menuWidth = menu.offsetWidth || 168;
  const maxLeft = Math.max(8, (window.innerWidth || 1280) - menuWidth - 8);
  const clampedLeft = Math.max(8, Math.min(rect.left, maxLeft));
  menu.style.top = `${Math.round(rect.bottom + 4)}px`;
  menu.style.left = `${Math.round(clampedLeft)}px`;
}

document.addEventListener('click', async (e) => {
  try {
  const el = e.target.closest('[data-action]');
  if (!el) {
    let shouldReRender = false;
    if (state.activeRailPopup && !e.target.closest('.rail-flyout-menu') && !e.target.closest('.tool-rail-picker-wrap')) {
      state.activeRailPopup = null;
      shouldReRender = true;
    }
    if (state.activeTopDropdown && !e.target.closest('.tv-topbar-dropdown-menu') && !e.target.closest('.tv-topbar-dropdown-wrap')) {
      state.activeTopDropdown = null;
      shouldReRender = true;
    }
    if (shouldReRender) renderApp();
    return;
  }
  const action = el.getAttribute('data-action');
  const activeTab = getActiveTab();

  if (action !== 'toggle-top-dropdown' && state.activeTopDropdown) {
    state.activeTopDropdown = null;
  }

  if (action === 'toggle-top-dropdown') {
    const ddKey = el.getAttribute('data-dropdown');
    state.activeRailPopup = null;
    state.activeTopDropdown = state.activeTopDropdown === ddKey ? null : ddKey;
    renderApp();
  } else if (action === 'toggle-rail-popup') {
    const popupType = el.getAttribute('data-popup');
    state.activeRailPopup = state.activeRailPopup === popupType ? null : popupType;
    renderApp();
  } else if (action === 'set-lang') {
    i18n.setLanguage(el.getAttribute('data-lang'));
    renderApp();
  } else if (action === 'toggle-lang-quick') {
    const nextLang = i18n.getCurrentLanguage() === 'fa' ? 'en' : 'fa';
    i18n.setLanguage(nextLang);
    renderApp();
  } else if (action === 'set-theme') {
    state.isDarkTheme = el.getAttribute('data-theme') === 'dark';
    renderApp();
  } else if (action === 'toggle-theme-quick') {
    state.isDarkTheme = !state.isDarkTheme;
    renderApp();
  } else if (action === 'toggle-password-vis') {
    state.showLoginPassword = !state.showLoginPassword;
    renderApp();
  } else if (action === 'set-auth-mode') {
    state.authMode = el.getAttribute('data-mode') || 'login';
    state.authErrorKey = '';
    state.authInfoKey = '';
    renderApp();
  } else if (action === 'sign-out') {
    await logoutOwnerOnServer();
    state.activeModal = null;
    renderApp();
  } else if (action === 'toggle-right-panel') {
    state.isSideDrawerOpen = !state.isSideDrawerOpen;
    state.activeModal = null;
    state.symbolOverviewCode = null;
    renderApp();
  } else if (action === 'open-modal') {
    const modalName = el.getAttribute('data-modal');
    state.activeModal = state.activeModal === modalName ? null : modalName;
    state.mobileSheet = null;
    state.activeColorPickerKey = null;
    state.statusBannerKey = '';
    renderApp();
    if (state.activeModal === 'settings') {
      Promise.all([fetchSystemStatus(), fetchImportBatches()]).then(() => renderApp()).catch(() => {});
    }
  } else if (action === 'close-modal' || action === 'close-modal-backdrop') {
    if (action === 'close-modal-backdrop') {
      if (e.target !== el) return;
      if (Date.now() - lastColorInputInteractMs < 600) return;
    }
    state.activeModal = null;
    state.activeColorPickerKey = null;
    state.statusBannerKey = '';
    renderApp();
  } else if (action === 'set-settings-tab') {
    state.settingsTab = el.getAttribute('data-tab') || 'sources';
    state.statusBannerKey = '';
    renderApp();
    if (state.settingsTab === 'sync') {
      Promise.all([fetchSystemStatus(), fetchImportBatches()]).then(() => renderApp()).catch(() => {});
    } else if (state.settingsTab === 'account' && (state.userRole === 'owner' || state.userRole === 'admin')) {
      fetchAdminUsers().then(() => renderApp()).catch(() => {});
    }
  } else if (action === 'refresh-import-batches') {
    await fetchImportBatches();
    renderApp();
  } else if (action === 'toggle-fullscreen') {
    state.isFullscreen = !state.isFullscreen;
    renderApp();
  } else if (action === 'sync-cloud-workspace') {
    state.isWorkspaceSyncing = true;
    renderApp();
    await downloadWorkspaceSync();
    ensureInitialTabs(true);
    const ok = await uploadWorkspaceSync();
    await fetchSystemStatus();
    state.isWorkspaceSyncing = false;
    state.statusBannerKey = ok ? 'status_workspace_synced' : '';
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'open-mobile-sheet') {
    const sheet = el.getAttribute('data-sheet') || null;
    state.mobileSheet = state.mobileSheet === sheet ? null : sheet;
    renderApp();
  } else if (action === 'close-mobile-sheet') {
    if (e.target !== el && !el.classList.contains('btn-icon')) return;
    state.mobileSheet = null;
    renderApp();
  } else if (action === 'select-tab') {
    const prevTab = activeTab;
    const nextTabId = el.getAttribute('data-tab-id');
    state.activeTabId = nextTabId;
    saveActiveTabId(state.activeTabId);
    const selTab = state.openTabs.find((t) => t.tabId === nextTabId);
    if (selTab) {
      if (prevTab) {
        for (const k of INDICATOR_FLAG_KEYS) {
          selTab[k] = Boolean(prevTab[k]);
        }
      }
      saveLastOpenedSymbol(selTab.symbolCode);
      selTab.candles = getCachedOrAggregatedCandles(
        selTab.symbolCode,
        selTab.provider,
        selTab.timeframe
      );
      if (!selTab.candles || selTab.candles.length === 0) {
        syncSymbolNow(selTab.symbolCode, selTab.timeframe, renderApp);
      }
    }
    saveOpenTabs();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'close-tab') {
    e.stopPropagation();
    const id = el.getAttribute('data-tab-id');
    if (state.openTabs.length > 1) {
      state.openTabs = state.openTabs.filter((t) => t.tabId !== id);
      if (state.activeTabId === id) {
        state.activeTabId = state.openTabs[0].tabId;
        saveActiveTabId(state.activeTabId);
      }
      saveOpenTabs();
      renderApp();
    }
  } else if (action === 'focus-watchlist-search') {
    if (!state.isSideDrawerOpen) {
      state.isSideDrawerOpen = true;
      renderApp();
    }
    const searchInput = document.getElementById('tv-watchlist-search-input');
    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  } else if (action === 'open-symbol-overview') {
    const code = el.getAttribute('data-symbol');
    state.symbolOverviewCode = code;
    renderApp();
    if (code) {
      fetchSymbolIntel(code).then(() => renderApp()).catch(() => {});
    }
  } else if (action === 'open-active-symbol-overview') {
    const code = activeTab ? activeTab.symbolCode : 'SPOTBRENT';
    state.symbolOverviewCode = code;
    renderApp();
    fetchSymbolIntel(code).then(() => renderApp()).catch(() => {});
  } else if (action === 'refresh-symbol-intel') {
    const code = el.getAttribute('data-symbol') || state.symbolOverviewCode;
    if (code) {
      showFloatingToast('Refreshing live external intel...');
      await fetchSymbolIntel(code, true);
      renderApp();
    }
  } else if (action === 'audit-active-gap') {
    const targetTab = activeTab || state.openTabs[0];
    if (targetTab) {
      const report = await fetchGapReport(targetTab.symbolCode, targetTab.provider, targetTab.timeframe);
      if (report) {
        const gf = Number(report.gaps_found ?? report.gap_count ?? 0);
        showFloatingToast(`Gap Audit (${targetTab.symbolCode} ${targetTab.timeframe}): ${report.status || 'CLEAN'} · ${gf} gaps`);
      }
      renderApp();
    }
  } else if (action === 'export-candles-csv' || action === 'export-candles-json') {
    const codeAttr = el.getAttribute('data-symbol');
    const symObj = codeAttr
      ? state.symbols.find((s) => s.symbolCode === codeAttr)
      : (activeTab ? state.symbols.find((s) => s.symbolCode === activeTab.symbolCode) : state.symbols[0]);
    const tabForExport = (codeAttr && state.openTabs.find((t) => t.symbolCode === codeAttr)) || activeTab;
    const symCode = (symObj && symObj.symbolCode) || (tabForExport && tabForExport.symbolCode) || 'SPOTBRENT';
    const prov = (tabForExport && tabForExport.provider) || (symObj && symObj.activeProvider) || 'tvdatafeed';
    const tf = (tabForExport && tabForExport.timeframe) || (symObj && symObj.timeframe) || 'M15';
    const candles = (tabForExport && Array.isArray(tabForExport.candles) && tabForExport.candles.length > 0)
      ? tabForExport.candles
      : getCachedOrAggregatedCandles(symCode, prov, tf);
    if (!candles || candles.length === 0) {
      showFloatingToast('No candles loaded to export.');
      return;
    }
    if (action === 'export-candles-csv') {
      triggerTextDownload(
        `${symCode}_${prov}_${tf}.csv`,
        'text/csv;charset=utf-8',
        formatCandlesCsv(symCode, prov, tf, candles)
      );
      showFloatingToast(`Exported ${candles.length} bars to CSV`);
    } else {
      triggerTextDownload(
        `${symCode}_${prov}_${tf}.json`,
        'application/json;charset=utf-8',
        formatCandlesJson(symCode, prov, tf, candles)
      );
      showFloatingToast(`Exported ${candles.length} bars to JSON`);
    }
  } else if (action === 'close-symbol-overview' || action === 'close-symbol-overview-backdrop') {
    if (action === 'close-symbol-overview-backdrop' && e.target !== el) return;
    state.symbolOverviewCode = null;
    renderApp();
  } else if (action === 'set-overview-range') {
    state.symbolOverviewRange = el.getAttribute('data-range') || '5D';
    renderApp();
  } else if (action === 'set-overview-subtab') {
    state.symbolOverviewSubTab = el.getAttribute('data-subtab') || 'OVERVIEW';
    renderApp();
  } else if (action === 'set-overview-fin-mode') {
    state.symbolOverviewFinMode = el.getAttribute('data-mode') || 'ANNUAL';
    renderApp();
  } else if (action === 'open-prediction-from-overview') {
    // Forecast tab is disabled pending redesign
    return;
  } else if (action === 'copy-identifier') {
    const textToCopy = el.getAttribute('data-copy') || '';
    if (textToCopy && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textToCopy).catch(() => {});
    }
  } else if (action === 'remove-from-watchlist') {
    e.stopPropagation();
    const symCode = el.getAttribute('data-symbol');
    const sym = state.symbols.find((s) => s.symbolCode === symCode);
    if (sym) {
      sym.inWatchlist = false;
      saveSymbolsToStorage();
      renderApp();
    }
  } else if (action === 'open-chart') {
    const code = el.getAttribute('data-symbol');
    state.symbolOverviewCode = null;
    openOrFocusSymbolTab(code);
    renderApp();
  } else if (action === 'set-timeframe' && activeTab) {
    const newTf = el.getAttribute('data-tf') || 'M15';
    const tfReqSeq = (activeTab._tfSwitchSeq = (activeTab._tfSwitchSeq || 0) + 1);
    const wasForecastActive = Boolean(activeTab.showStructuralForecast);
    activeTab.timeframe = newTf;
    activeTab.chartId = `${activeTab.symbolCode}_${newTf}`;
    activeTab.selectedRangePreset = null;
    activeTab.scrollOffset = 0;
    activeTab.priceScaleFactor = 1.0;
    activeTab.verticalPriceOffset = 0.0;
    activeTab.drawings = state.drawingsByChartId[activeTab.chartId] || [];
    clearTabStructuralForecast(activeTab, { clearPinned: true });
    activeTab.showStructuralForecast = wasForecastActive;
    if (wasForecastActive) {
      activeTab.structuralForecastStatus = 'COMPUTING';
      activeTab.structuralForecastError = '';
    }
    clearTabChronosForecast(activeTab);
    activeTab.showChronosForecast = false;
    activeTab.candles = getCachedOrAggregatedCandles(activeTab.symbolCode, activeTab.provider, newTf);
    if (activeTab.candles && activeTab.candles.length > 0) {
      activeTab.visibleCount = Math.min(Math.max(24, activeTab.visibleCount || 48), Math.max(24, activeTab.candles.length));
    }
    saveOpenTabsToStorage();
    renderApp();
    if (wasForecastActive && activeTab.candles && activeTab.candles.length >= 40) {
      recomputeActiveTabForecast(activeTab, { preserveActiveOnInsufficient: true, stillSyncing: true });
    }
    const needsFullBackfill = !activeTab.candles || activeTab.candles.length < 30;
    await syncSymbolNow(activeTab.symbolCode, newTf, () => {
      if (activeTab._tfSwitchSeq !== tfReqSeq || activeTab.timeframe !== newTf) return;
      activeTab.candles = getCachedOrAggregatedCandles(activeTab.symbolCode, activeTab.provider, newTf);
      const symObj = state.symbols.find((s) => s.symbolCode === activeTab.symbolCode);
      const stillSyncing = Boolean(symObj && symObj.isSyncing);
      if (activeTab.showStructuralForecast && !stillSyncing) {
        recomputeActiveTabForecast(activeTab, { preserveActiveOnInsufficient: true, stillSyncing: false });
      } else {
        renderApp();
      }
    }, needsFullBackfill);
  } else if (action === 'set-date-range' && activeTab) {
    const rk = el.getAttribute('data-range') || 'All';
    const rangeReqSeq = (activeTab._tfSwitchSeq = (activeTab._tfSwitchSeq || 0) + 1);
    activeTab.selectedRangePreset = rk;
    activeTab.scrollOffset = 0;
    activeTab.priceScaleFactor = 1.0;
    activeTab.verticalPriceOffset = 0.0;

    // TradingView-style automatic timeframe resolution for historical date range presets
    let targetTf = activeTab.timeframe || 'D1';
    if (activeTab.provider === 'eia_brent_spot') {
      targetTf = rk === '5Y' || rk === 'All' ? 'W1' : 'D1';
    } else if (rk === '1D') {
      targetTf = 'M15';
    } else if (rk === '5D' || rk === '1W') {
      targetTf = 'H1';
    } else if (rk === '1M') {
      targetTf = 'H4';
    } else if (rk === '3M' || rk === '6M' || rk === '9M' || rk === 'YTD' || rk === '1Y') {
      targetTf = 'D1';
    } else if (rk === '5Y' || rk === 'All') {
      targetTf = 'W1';
    }

    const tfChanged = activeTab.timeframe !== targetTf;
    const wasForecastActive = Boolean(activeTab.showStructuralForecast);
    if (tfChanged) {
      clearTabStructuralForecast(activeTab, { clearPinned: true });
      activeTab.showStructuralForecast = wasForecastActive;
      if (wasForecastActive) {
        activeTab.structuralForecastStatus = 'COMPUTING';
        activeTab.structuralForecastError = '';
      }
      clearTabChronosForecast(activeTab);
      activeTab.showChronosForecast = false;
    }
    activeTab.timeframe = targetTf;
    activeTab.chartId = `${activeTab.symbolCode}_${targetTf}`;
    activeTab.drawings = state.drawingsByChartId[activeTab.chartId] || [];
    activeTab.candles = getCachedOrAggregatedCandles(activeTab.symbolCode, activeTab.provider, targetTf);
    activeTab.visibleCount = computePresetBarCount(activeTab.candles, rk);
    saveOpenTabsToStorage();
    renderApp();
    if (tfChanged && wasForecastActive && activeTab.candles && activeTab.candles.length >= 40) {
      recomputeActiveTabForecast(activeTab, { preserveActiveOnInsufficient: true, stillSyncing: true });
    }

    const needsFullBackfill = !activeTab.candles || activeTab.candles.length < 30;
    if (tfChanged || needsFullBackfill) {
      await syncSymbolNow(activeTab.symbolCode, targetTf, () => {
        if (activeTab._tfSwitchSeq !== rangeReqSeq || activeTab.timeframe !== targetTf) return;
        activeTab.candles = getCachedOrAggregatedCandles(
          activeTab.symbolCode,
          activeTab.provider,
          targetTf
        );
        activeTab.visibleCount = computePresetBarCount(activeTab.candles, rk);
        saveOpenTabsToStorage();
        const symObj = state.symbols.find((s) => s.symbolCode === activeTab.symbolCode);
        const stillSyncing = Boolean(symObj && symObj.isSyncing);
        if (activeTab.showStructuralForecast && !stillSyncing) {
          recomputeActiveTabForecast(activeTab, { preserveActiveOnInsufficient: true, stillSyncing: false });
        } else {
          renderApp();
        }
      }, needsFullBackfill);
    }
  } else if (action === 'set-chart-type' && activeTab) {
    activeTab.chartType = el.getAttribute('data-type') || 'candles';
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'toggle-volume' && activeTab) {
    activeTab.showVolume = activeTab.showVolume === false;
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'cycle-volume-height' && activeTab) {
    const cur = Number(activeTab.volumePaneRatio || state.chartPreferences.volumePaneRatio || 0.22);
    const nextRatio = cur < 0.19 ? 0.22 : cur < 0.26 ? 0.3 : 0.16;
    activeTab.volumePaneRatio = nextRatio;
    state.chartPreferences.volumePaneRatio = nextRatio;
    for (const t of state.openTabs) {
      t.volumePaneRatio = nextRatio;
    }
    savePreferences();
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'set-volume-height' && activeTab) {
    const nextRatio = Math.max(0.12, Math.min(0.35, Number(el.getAttribute('data-ratio') || 0.22)));
    activeTab.volumePaneRatio = nextRatio;
    state.chartPreferences.volumePaneRatio = nextRatio;
    for (const t of state.openTabs) {
      t.volumePaneRatio = nextRatio;
    }
    savePreferences();
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'toggle-sma20' && activeTab) {
    activeTab.showSma20 = !activeTab.showSma20;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-sma50' && activeTab) {
    activeTab.showSma50 = !activeTab.showSma50;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-sma200' && activeTab) {
    activeTab.showSma200 = !activeTab.showSma200;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-ema20' && activeTab) {
    activeTab.showEma20 = !activeTab.showEma20;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-ema50' && activeTab) {
    activeTab.showEma50 = !activeTab.showEma50;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-ema200' && activeTab) {
    activeTab.showEma200 = !activeTab.showEma200;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-supertrend' && activeTab) {
    activeTab.showSupertrend = !activeTab.showSupertrend;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-vwap' && activeTab) {
    activeTab.showVwap = !activeTab.showVwap;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-psar' && activeTab) {
    activeTab.showPsar = !activeTab.showPsar;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-ichimoku' && activeTab) {
    activeTab.showIchimoku = !activeTab.showIchimoku;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-keltner' && activeTab) {
    activeTab.showKeltner = !activeTab.showKeltner;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-donchian' && activeTab) {
    activeTab.showDonchian = !activeTab.showDonchian;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-mtf-ema' && activeTab) {
    activeTab.showMtfEma = !activeTab.showMtfEma;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-killzones' && activeTab) {
    activeTab.showKillzones = !activeTab.showKillzones;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-bollinger' && activeTab) {
    activeTab.showBollinger = !activeTab.showBollinger;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-overlay-macd' && activeTab) {
    activeTab.showOverlayMacd = !activeTab.showOverlayMacd;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'set-bb-period') {
    const p = Math.max(5, Math.min(200, Number(el.getAttribute('data-period') || 20)));
    state.chartPreferences.bollingerPeriod = p;
    savePreferences();
    renderApp();
  } else if (action === 'set-bb-stddev') {
    const sd = Math.max(0.5, Math.min(5.0, Number(el.getAttribute('data-stddev') || 2.0)));
    state.chartPreferences.bollingerStdDev = sd;
    savePreferences();
    renderApp();
  } else if (action === 'toggle-rsi14' && activeTab) {
    activeTab.showRsi14 = !activeTab.showRsi14;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-macd' && activeTab) {
    activeTab.showMacd = !activeTab.showMacd;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-atr14' && activeTab) {
    activeTab.showAtr14 = !activeTab.showAtr14;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-adx14' && activeTab) {
    activeTab.showAdx14 = !activeTab.showAdx14;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-stoch14' && activeTab) {
    activeTab.showStoch14 = !activeTab.showStoch14;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-cci20' && activeTab) {
    activeTab.showCci20 = !activeTab.showCci20;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-willr14' && activeTab) {
    activeTab.showWillR14 = !activeTab.showWillR14;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-obv' && activeTab) {
    activeTab.showObv = !activeTab.showObv;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-cmf20' && activeTab) {
    activeTab.showCmf20 = !activeTab.showCmf20;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-roc12' && activeTab) {
    activeTab.showRoc12 = !activeTab.showRoc12;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-smc-structure' && activeTab) {
    activeTab.showSmcStructure = !activeTab.showSmcStructure;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-msb-ob' && activeTab) {
    activeTab.showMsbOb = !activeTab.showMsbOb;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-msb-sessions' && activeTab) {
    activeTab.msbShowSessions = activeTab.msbShowSessions === false;
    activeTab.showMsbOb = true;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-msb-dashboard' && activeTab) {
    activeTab.msbShowDashboard = activeTab.msbShowDashboard === false;
    activeTab.showMsbOb = true;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'set-msb-zscore' && activeTab) {
    const rawZ = Number(el.getAttribute('data-msb-zscore'));
    const validZ = Number.isFinite(rawZ) ? Math.max(0.0, Math.min(3.0, rawZ)) : 0.5;
    activeTab.msbZScoreThreshold = validZ;
    activeTab.showMsbOb = true;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-fvg' && activeTab) {
    activeTab.showFvg = !activeTab.showFvg;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-volume-profile' && activeTab) {
    activeTab.showVolumeProfile = !activeTab.showVolumeProfile;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-pivot-points' && activeTab) {
    activeTab.showPivotPoints = !activeTab.showPivotPoints;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-sr-zones' && activeTab) {
    activeTab.showSrZones = !activeTab.showSrZones;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'toggle-candle-patterns' && activeTab) {
    activeTab.showCandlePatterns = !activeTab.showCandlePatterns;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
  } else if (action === 'set-pivot-type' && activeTab) {
    const rawVar = String(el.getAttribute('data-pivot-type') || 'STANDARD').toUpperCase();
    const validVar = ['STANDARD', 'FIBONACCI', 'CAMARILLA', 'WOODIE'].includes(rawVar) ? rawVar : 'STANDARD';
    activeTab.pivotType = validVar;
    activeTab.showPivotPoints = true;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'cancel-forecast-session' && forecastSessionStage === 'preparing') {
    forecastSessionAttempt++;
    forecastSessionStage = '';
    forecastSessionMessage = i18n.getCurrentLanguage() === 'fa' ? 'اجرا لغو شد.' : 'Run cancelled.';
    renderApp();
  } else if (action === 'run-save-forecast-session' || action === 'retry-save-forecast-session') {
    if (forecastSessionStage || !activeTab || !state.isAuthenticated) return;
    const isFa = i18n.getCurrentLanguage() === 'fa';
    const token = localStorage.getItem('ci_session_token');
    if (!token) return;
    if (pendingForecastSession && pendingForecastSession.token !== token) pendingForecastSession = null;
    const retry = action === 'retry-save-forecast-session';
    if (retry && !pendingForecastSession) {
      forecastSessionMessage = isFa ? 'جلسهٔ قابل ثبت برای این ورود وجود ندارد.' : 'No pending session for this sign-in.';
      renderApp();
      return;
    }
    const simple = Boolean(document.querySelector('[data-forecast-simple]'));
    const modelId = simple ? document.querySelector('[data-action="set-simple-forecast-model"]')?.value || 'all' : 'all';
    const note = document.querySelector('[data-forecast-session-note]')?.value.trim().slice(0, 500) || '';
    if (!retry) {
      const attempt = ++forecastSessionAttempt;
      forecastSessionStage = 'preparing';
      forecastSessionMessage = isFa ? 'در حال آماده‌سازی جلسه…' : 'Preparing session…';
      renderApp();
      // Allow the browser to paint the status and process a cancel before native inference starts.
      await new Promise((resolve) => setTimeout(resolve, 100));
      if (attempt !== forecastSessionAttempt) return;
      if (localStorage.getItem('ci_session_token') !== token) {
        forecastSessionStage = '';
        forecastSessionMessage = '';
        renderApp();
        return;
      }
    }
    forecastSessionStage = 'saving';
    const progress = document.querySelector('[data-forecast-session-status]');
    if (progress) progress.textContent = isFa ? 'در حال اجرا و ثبت جلسه…' : 'Running and saving session…';
    document.querySelector('[data-action="cancel-forecast-session"]')?.remove();
    try {
      if (!retry) {
        const horizon = Number(activeTab.structuralForecastHorizonBars || state.chartPreferences.structuralForecastHorizonBars || activeTab.forecastHorizonBars || 30);
        const session = createLiveForecastSession(activeTab, simple ? Number(state.chartPreferences.forecastSimpleHorizon || 15) : horizon, note, Date.now(), modelId);
        if (!session) throw new Error('DATA_NOT_READY');
        pendingForecastSession = { token, session };
        lastForecastSession = pendingForecastSession;
        persistPendingForecastSession(session);
      }
      const { session } = pendingForecastSession;
      const saved = await saveForecastSession(session, token);
      if (!saved) throw new Error('SAVE_FAILED');
      if (pendingForecastSession?.session === session) {
        pendingForecastSession = null;
        persistPendingForecastSession(null);
      }
      if (simple && getActiveTab() === activeTab && localStorage.getItem('ci_session_token') === token) {
        state.forecastStudioTab = 'overview';
        lastForecastSession = { token, session };
      }
      const successes = session.runs.filter((run) => run.status === 'SUCCESS').length;
      forecastSessionMessage = isFa
        ? `جلسه ذخیره شد. ${successes} از ${session.runs.length} مدل موفق بود.`
        : `Session saved. ${successes} of ${session.runs.length} models succeeded.`;
    } catch (error) {
      forecastSessionMessage = pendingForecastSession
        ? (isFa ? 'ثبت روی سرور تأیید نشد. دوباره تلاش کنید.' : 'Server save not confirmed. Retry to save the same session.')
        : error.message === 'DATA_NOT_READY'
          ? (isFa ? 'دادهٔ کافی برای اجرای مدل‌ها در دسترس نیست.' : 'Forecast data is not ready.')
          : (isFa ? 'اجرای گروهی ناموفق بود.' : 'The model run failed.');
    } finally {
      forecastSessionStage = '';
      renderApp();
    }
  } else if (action === 'record-forecast-snapshot') {
    const result = state._lastForecastResult;
    const activePayload = state._forecastCanvasPayload;
    const isFa = i18n.getCurrentLanguage() === 'fa';
    const nowMs = Date.now();
    const canRecordNative = Boolean(result && result.status && result.status !== 'DATA_NOT_READY');
    const canRecordDirect = Boolean(activePayload?.points?.length && activeTab?.candles?.length);
    if (canRecordNative || canRecordDirect) {
      const baseResult = canRecordNative
        ? result
        : {
            symbolCode: activeTab.symbolCode,
            timeframe: activeTab.timeframe || 'M15',
            providerId: activeTab.provider || 'tvdatafeed',
            status: 'PROVISIONAL',
            regime: 'RANGING',
            horizonBars: activePayload.points.length,
            anchorOpenTimeUtcMs: Number(activeTab.candles[activeTab.candles.length - 1]?.open_time_utc_ms || 0),
            anchorClose: Number(activeTab.candles[activeTab.candles.length - 1]?.close || 0),
            selectedChartModelId: activePayload.selectedChartModelId || 'structural_wave_js',
            points: activePayload.points,
            keyZones: activePayload.keyZones || activePayload.smcZones || [],
            inputHash: `DIRECT-${activeTab.symbolCode}-${nowMs}`,
            generatedAtUtcMs: nowMs,
          };
      const hasCustomPayload = Boolean(
        activePayload?.points?.length &&
        activePayload?.selectedChartModelId &&
        (activePayload.selectedChartModelId !== baseResult.selectedChartModelId ||
          activePayload.selectedChartModelId === 'structural_wave_js' ||
          activePayload.selectedChartModelId === 'smc_prediction_js')
      );
      const lastCustomPt = hasCustomPayload ? activePayload.points[activePayload.points.length - 1] : null;
      const overrideOptions = hasCustomPayload
        ? {
            modelId: activePayload.selectedChartModelId,
            modelName:
              activePayload.selectedChartModelName ||
              (activePayload.selectedChartModelId === 'structural_wave_js'
                ? 'Structural JS'
                : activePayload.selectedChartModelId === 'smc_prediction_js'
                  ? 'SMC Prediction Engine'
                  : undefined),
            points: activePayload.points,
            horizonBars: activePayload.points.length,
            terminalMedian: Number(lastCustomPt?.q50 ?? lastCustomPt?.q50_median ?? 0),
            terminalQ10: Number(lastCustomPt?.q10 ?? 0),
            terminalQ90: Number(lastCustomPt?.q90 ?? 0),
            keyZones: activePayload.keyZones || activePayload.smcZones || baseResult.keyZones,
            recordedAtUtcMs: nowMs,
            generatedAtUtcMs: nowMs,
            preventDuplicate: true,
          }
        : {
            recordedAtUtcMs: nowMs,
            generatedAtUtcMs: nowMs,
            preventDuplicate: true,
          };
      const entry = defaultForecastLedger.appendFromForecast(baseResult, overrideOptions);
      if (entry?.duplicateSkipped) {
        showFloatingToast(
          isFa
            ? `اسنپ‌شات مشابه ${entry.modelName} قبلاً در #${entry.seq} ثبت شده است (ردیف تکراری ساخته نشد).`
            : `Similar ${entry.modelName} snapshot already exists (#${entry.seq}) — duplicate skipped.`
        );
      } else {
        if (entry && state.isAuthenticated) {
          uploadForecastLedgerSync()
            .then(() => renderApp())
            .catch(() => {});
        }
        showFloatingToast(
          entry
            ? isFa
              ? `پیش‌بینی ${entry.modelName} (#${entry.seq}) ثبت و در صف همگام‌سازی ابری قرار گرفت.`
              : `Saved ${entry.modelName} (#${entry.seq}) and queued cloud sync.`
            : isFa
              ? 'ثبت پیش‌بینی انجام نشد.'
              : 'Forecast snapshot could not be recorded.'
        );
      }
    } else {
      showFloatingToast(isFa ? 'خروجی معتبری برای ثبت وجود ندارد.' : 'No forecast result is available to record.');
    }
    renderApp();
  } else if (action === 'record-selected-forecast-models') {
    const result = state._lastForecastResult;
    const activePayload = state._forecastCanvasPayload;
    const isFa = i18n.getCurrentLanguage() === 'fa';
    const nowMs = Date.now();
    if (result && result.status && result.status !== 'DATA_NOT_READY') {
      const trajectories = Array.isArray(result.modelTrajectories) ? [...result.modelTrajectories] : [];
      if (activePayload?.points?.length && activePayload?.selectedChartModelId) {
        const existingIdx = trajectories.findIndex((t) => t.modelId === activePayload.selectedChartModelId);
        const payloadEntry = {
          modelId: activePayload.selectedChartModelId,
          modelName:
            activePayload.selectedChartModelName ||
            (activePayload.selectedChartModelId === 'structural_wave_js'
              ? 'Structural JS'
              : activePayload.selectedChartModelId === 'smc_prediction_js'
                ? 'SMC Prediction Engine'
                : activePayload.selectedChartModelId),
          status: 'SUCCESS',
          points: activePayload.points,
          meta: { smcZones: activePayload.smcZones || activePayload.keyZones || [] },
        };
        if (existingIdx >= 0) trajectories[existingIdx] = payloadEntry;
        else trajectories.unshift(payloadEntry);
      }
      const primaryId = activePayload?.selectedChartModelId || result.selectedChartModelId || 'AUTO';
      const enrichedResult = {
        ...result,
        selectedChartModelId: primaryId,
        selectedChartModelName:
          activePayload?.selectedChartModelName ||
          trajectories.find((t) => t.modelId === primaryId)?.modelName ||
          result.model?.name ||
          primaryId,
        points: activePayload?.points?.length ? activePayload.points : result.points,
        modelTrajectories: trajectories,
      };
      const compareIds = Array.isArray(state.chartPreferences.forecastCompareModelIds)
        ? state.chartPreferences.forecastCompareModelIds
        : trajectories
            .filter((t) => t.status === 'SUCCESS' && t.modelId !== primaryId)
            .map((t) => t.modelId);
      const selectedIds = [...new Set([primaryId, ...compareIds])].filter(Boolean);
      const batchRes = defaultForecastLedger.appendBatchFromForecast(enrichedResult, selectedIds, {
        requireMultiple: true,
        preventDuplicate: true,
        recordedAtUtcMs: nowMs,
      });
      if (batchRes?.reason === 'NEED_AT_LEAST_2_MODELS') {
        showFloatingToast(
          isFa
            ? 'برای ثبت گروهی، حداقل یک مدل دیگر را در بخش «مسیرهای مقایسه‌ای (Compare Overlays)» تیک بزنید.'
            : 'Check at least 1 additional model in Compare Overlays to record a multi-model batch.'
        );
      } else if (batchRes?.reason === 'ALL_DUPLICATE') {
        if (batchRes.batchId) state._selectedForecastBatchId = batchRes.batchId;
        if (Array.isArray(batchRes.comparisonHashes) && batchRes.comparisonHashes.length >= 2) {
          state._ledgerOverlayHashes = batchRes.comparisonHashes.slice(0, 4);
          state._ledgerCompareMode = 'selected';
        }
        showFloatingToast(
          isFa
            ? 'تمام مدل‌های انتخاب‌شده قبلاً روی همین کندل ثبت شده‌اند — ردیف تکراری ساخته نشد و آماده مقایسه هستند.'
            : 'All selected models were already recorded on this candle — skipped duplicates and selected them for comparison.'
        );
      } else if ((batchRes?.entries?.length || 0) >= 1) {
        const skippedCount = batchRes.skippedDuplicates?.length || 0;
        if (batchRes.entries.length >= 2) {
          state._selectedForecastBatchId = batchRes.batchId;
          state._ledgerCompareMode = 'batch';
        } else {
          state._ledgerCompareMode = 'selected';
        }
        state._ledgerOverlayHashes = (batchRes.comparisonHashes || batchRes.entries.map((e) => e.forecastHash)).slice(0, 4);
        if (state.isAuthenticated) {
          uploadForecastLedgerSync()
            .then(() => renderApp())
            .catch(() => {});
        }
        showFloatingToast(
          isFa
            ? skippedCount > 0
              ? `${batchRes.entries.length} مدل جدید ثبت شد و ${skippedCount} مورد تکراری رد شد.`
              : `${batchRes.entries.length} مدل در یک گروه ثبت و همگام‌سازی شدند.`
            : skippedCount > 0
              ? `Recorded ${batchRes.entries.length} new model(s) and skipped ${skippedCount} duplicate(s).`
              : `Recorded ${batchRes.entries.length} distinct models in one comparison batch.`
        );
      } else {
        showFloatingToast(isFa ? 'مدل فعالی برای ثبت گروهی یافت نشد.' : 'No eligible models found to batch record.');
      }
    } else {
      showFloatingToast(isFa ? 'خروجی معتبری برای ثبت وجود ندارد.' : 'No forecast result is available to record.');
    }
    renderApp();
  } else if (action === 'compare-selected-ledger-entries') {
    const isFa = i18n.getCurrentLanguage() === 'fa';
    const checkedHashes = Array.isArray(state._ledgerOverlayHashes) ? state._ledgerOverlayHashes : [];
    if (checkedHashes.length >= 2) {
      state._ledgerCompareMode = 'selected';
      renderApp();
      setTimeout(() => {
        document.getElementById('ci-fc-compare-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else if (state._selectedForecastBatchId) {
      state._ledgerCompareMode = 'batch';
      renderApp();
      setTimeout(() => {
        document.getElementById('ci-fc-compare-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else {
      showFloatingToast(
        isFa
          ? 'برای مقایسه، تیک ۲ تا ۴ ردیف را در جدول سوابق بزنید یا یک ثبت گروهی انجام دهید.'
          : 'Check 2–4 rows in the history table (or record a multi-model batch) to compare them side by side.'
      );
    }
  } else if (action === 'select-forecast-batch') {
    const bId = String(el.getAttribute('data-batch-id') || '');
    if (bId) {
      state._selectedForecastBatchId = bId;
      state._ledgerCompareMode = 'batch';
      const byModel = new Map();
      for (const e of defaultForecastLedger.loadEntries()) {
        if (e.batchId === bId) byModel.set(String(e.modelId || 'AUTO'), e);
      }
      const batchEntries = Array.from(byModel.values());
      if (batchEntries.length > 0) {
        state._ledgerOverlayHashes = batchEntries.map((e) => e.forecastHash).slice(0, 4);
      }
      renderApp();
    }
  } else if (action === 'toggle-ledger-overlay-entry') {
    const hash = String(el.getAttribute('data-hash') || '');
    if (hash) {
      const current = Array.isArray(state._ledgerOverlayHashes) ? [...state._ledgerOverlayHashes] : [];
      state._ledgerOverlayHashes = el.checked
        ? [...new Set([...current, hash])].slice(-4)
        : current.filter((h) => h !== hash);
      if (state._ledgerOverlayHashes.length >= 2) {
        state._ledgerCompareMode = 'selected';
      }
      renderApp();
    }
  } else if (action === 'view-ledger-entry-on-chart') {
    const hash = String(el.getAttribute('data-hash') || '');
    const entry = hash
      ? defaultForecastLedger.loadEntries().find((item) => item.forecastHash === hash)
      : null;
    if (entry) {
      const targetSym = String(entry.symbolCode || activeTab?.symbolCode || 'XAUUSD').trim().toUpperCase();
      const targetTf = String(entry.timeframe || activeTab?.timeframe || 'M15').trim().toUpperCase();
      openOrFocusSymbolTab(targetSym, targetTf);
      const targetTab = getActiveTab();
      if (targetTab) {
        targetTab.timeframe = targetTf;
        targetTab.chartId = `${targetTab.symbolCode}_${targetTf}`;
        const cachedCandles = getCachedOrAggregatedCandles(targetTab.symbolCode, targetTab.provider, targetTf);
        if (cachedCandles.length > 0) {
          targetTab.candles = cachedCandles;
        }
        const renderMode = String(
          targetTab.forecastRenderMode || state.chartPreferences.forecastRenderMode || 'FAN_CHART'
        );
        const builtReplay = buildChartForecastPayloadFromLedgerEntry(entry, {
          candles: targetTab.candles || [],
          symbolCode: targetTab.symbolCode,
          timeframe: targetTf,
          provider: targetTab.provider,
          visibleCount: targetTab.visibleCount || 48,
          renderMode,
        });
        if (builtReplay && builtReplay.payload) {
          builtReplay.payload._resolvedOriginIdx = builtReplay.originIdx;
          targetTab.structuralForecast = builtReplay.payload;
          targetTab.structuralForecastStatus = 'READY';
          targetTab.structuralForecastError = '';
          targetTab.showStructuralForecast = true;
          targetTab.showFutureProjection = false;
          targetTab.showChronosForecast = false;
          clearTabChronosForecast(targetTab);
          targetTab.forecastHorizonBars = builtReplay.horizonBars;
          targetTab.structuralForecastHorizonBars = builtReplay.horizonBars;
          targetTab.structuralForecastModel = String(entry.modelId || 'naive_persistence');
          targetTab.selectedForecastModelId = String(entry.modelId || 'naive_persistence');
          targetTab.scrollOffset = builtReplay.scrollOffset;
          state.forecastEngineMode = 'structural';
          state.chartPreferences.forecastEngineMode = 'structural';
        }
        state.activeWorkspaceView = 'chart';
        state.activeModal = null;
        state.symbolOverviewCode = null;
        state.isSideDrawerOpen = false;
        savePreferences();
        saveOpenTabsToStorage();
        renderApp();
        redrawActiveCanvas();
        const isFa = i18n.getCurrentLanguage() === 'fa';
        const evalProg =
          builtReplay && builtReplay.payload
            ? evaluateOnChartForecastProgress(
                targetTab.candles || [],
                builtReplay.payload,
                targetTf,
                targetTab.symbolCode
              )
            : null;
        const progressNote =
          evalProg && evalProg.evaluatedBars > 0
            ? isFa
              ? ` (${evalProg.evaluatedBars} از ${builtReplay.horizonBars} کندل پیش‌بینی‌شده تشکیل شده · ${evalProg.inBandCount}/${evalProg.evaluatedBars} داخل بازه)`
              : ` (${evalProg.evaluatedBars}/${builtReplay.horizonBars} predicted bars formed · ${evalProg.inBandCount}/${evalProg.evaluatedBars} in-band)`
            : '';
        showFloatingToast(
          isFa
            ? `پیش‌بینی #${entry.seq} (${entry.modelName || entry.modelId} · +${entry.horizonBars} کندل) در بازه زمانی مربوطه روی چارت نمایش داده شد${progressNote}.`
            : `Forecast #${entry.seq} (${entry.modelName || entry.modelId} · +${entry.horizonBars} bars) overlaid on chart at its anchor timestamp${progressNote}.`
        );
      }
    }
  } else if (action === 'evaluate-forecast-outcomes' && activeTab) {
    const events = defaultForecastLedger.evaluateMaturedForecasts(activeTab.candles || [], activeTab.symbolCode, activeTab.timeframe);
    if (events.length > 0 && state.isAuthenticated) {
      uploadForecastLedgerSync()
        .then(() => renderApp())
        .catch(() => {});
    }
    showFloatingToast(i18n.getCurrentLanguage() === 'fa' ? `${events.length} رویداد سررسید بررسی شد.` : `${events.length} matured forecast events evaluated.`);
    renderApp();
  } else if (action === 'refresh-forecast-ledger') {
    const isFa = i18n.getCurrentLanguage() === 'fa';
    renderApp();
    uploadForecastLedgerSync()
      .then((res) => {
        if (res && res.ok) {
          showFloatingToast(
            isFa
              ? `همگام‌سازی ابری دفتر کل انجام شد (${res.totalEntries || 0} پیش‌بینی، ${res.totalEvents || 0} رویداد چرخه عمر).`
              : `Cloud ledger synced (${res.totalEntries || 0} snapshots, ${res.totalEvents || 0} lifecycle events).`
          );
        } else {
          showFloatingToast(
            isFa
              ? 'دفتر کل محلی به‌روز است (ارتباط ابری در دسترس نیست).'
              : 'Local ledger is up to date (cloud endpoint offline).'
          );
        }
        renderApp();
      })
      .catch(() => {
        renderApp();
      });
  } else if (action === 'set-structural-forecast-horizon' && activeTab) {
    const hVal = Math.max(1, Math.min(120, Math.round(Number(el.getAttribute('data-horizon') || 30))));
    activeTab.structuralForecastHorizonBars = hVal;
    state.chartPreferences.structuralForecastHorizonBars = hVal;
    if (hVal >= 10 && hVal <= 60) {
      activeTab.forecastHorizonBars = hVal;
      state.chartPreferences.forecastHorizonBars = hVal;
    }
    const wasPlotted = Boolean(activeTab.showStructuralForecast);
    if (wasPlotted) {
      activeTab.scrollOffset = 0;
      clearTabStructuralForecast(activeTab);
      activeTab.structuralForecastStatus = 'COMPUTING';
    }
    savePreferences();
    renderApp();
    if (wasPlotted) {
      if ((activeTab.structuralForecastModel || 'structural_wave_js') !== 'structural_wave_js') {
        applyNativeModelForecastToTab(activeTab, activeTab.structuralForecastModel);
        saveOpenTabsToStorage();
        renderApp();
        redrawActiveCanvas();
      } else {
        requestStructuralForecastForTab(activeTab, () => {
          renderApp();
          redrawActiveCanvas();
        }).catch((err) => {
          activeTab.structuralForecast = null;
          activeTab.structuralForecastStatus = 'ERROR';
          activeTab.structuralForecastError = (err && err.message) || 'Structural forecast execution failed';
          renderApp();
        });
      }
    }
  } else if (action === 'set-all-forecast-compare') {
    state.chartPreferences.forecastCompareModelIds = el.getAttribute('data-visible') === 'yes'
      ? (state._lastForecastResult?.modelTrajectories || []).filter((m) => m.status === 'SUCCESS' && Array.isArray(m.points)).map((m) => m.modelId)
      : [];
    savePreferences();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-forecast-compare-model') {
    const modelId = String(el.getAttribute('data-model-id') || '');
    if (modelId) {
      const currentResult = state._lastForecastResult;
      const successfulIds = (currentResult?.modelTrajectories || []).filter((model) => model.status === 'SUCCESS' && model.modelId !== currentResult?.selectedChartModelId).map((model) => model.modelId);
      const currentIds = Array.isArray(state.chartPreferences.forecastCompareModelIds) ? [...state.chartPreferences.forecastCompareModelIds] : successfulIds;
      const nextIds = el.checked ? [...new Set([...currentIds, modelId])] : currentIds.filter((id) => id !== modelId);
      state.chartPreferences.forecastCompareModelIds = nextIds;
      savePreferences();
      renderApp();
      redrawActiveCanvas();
    }
  } else if (action === 'toggle-forecast-replay-playback') {
    const replay = state._forecastReplayResult;
    if (state._forecastReplayPlaying) {
      stopForecastReplayPlayback();
      renderApp();
    } else if (Array.isArray(replay?.windows) && replay.windows.length > 1) {
      state._forecastReplayPlaying = true;
      forecastReplayPlaybackIntervalId = window.setInterval(() => {
        const currentReplay = state._forecastReplayResult;
        if (!Array.isArray(currentReplay?.windows) || currentReplay.windows.length < 2) {
          stopForecastReplayPlayback();
          renderApp();
          return;
        }
        const currentIndex = Number(state.chartPreferences.forecastReplaySelectedWindow || 0);
        state.chartPreferences.forecastReplaySelectedWindow = (currentIndex + 1) % currentReplay.windows.length;
        renderApp();
      }, 1200);
      renderApp();
    }
  } else if (action === 'set-forecast-replay-window') {
    const selectedIndex = Math.max(0, Number(el.getAttribute('data-index') || 0));
    state.chartPreferences.forecastReplaySelectedWindow = selectedIndex;
    savePreferences();
    renderApp();
  } else if (action === 'set-forecast-replay-windows') {
    const requestedWindows = Number(el.getAttribute('data-windows') || 3);
    state.chartPreferences.forecastReplayWindowCount = [3, 5, 10].includes(requestedWindows) ? requestedWindows : 3;
    savePreferences();
    renderApp();
  } else if (action === 'reveal-forecast-replay') {
    if (state._forecastReplayResult?.windows?.length) state._forecastReplayResult.revealed = true;
    renderApp();
  } else if (action === 'run-forecast-replay' && activeTab) {
    stopForecastReplayPlayback();
    const isFa = i18n.getCurrentLanguage() === 'fa';
    const anchor = String(document.getElementById('ci-forecast-replay-anchor')?.value || '').trim();
    state.chartPreferences.forecastReplayAnchorUtc = anchor;
    state.chartPreferences.forecastReplayFromDate = String(document.getElementById('ci-forecast-replay-from')?.value || '').trim();
    state.chartPreferences.forecastReplayToDate = String(document.getElementById('ci-forecast-replay-to')?.value || '').trim();
    savePreferences();
    state._forecastReplayResult = {
      status: 'RUNNING',
      symbolCode: activeTab.symbolCode,
      timeframe: activeTab.timeframe,
      fromDate: state.chartPreferences.forecastReplayFromDate,
      toDate: state.chartPreferences.forecastReplayToDate,
      windows: [],
      reason: isFa ? 'بازپخش در حال اجراست؛ داده آینده فقط برای امتیازدهی استفاده می‌شود.' : 'Replay is running; future candles are scoring-only.',
    };
    renderApp();
    runHistoricalForecastReplay(activeTab, {
      selectedModelId: activeTab.structuralForecastModel || activeTab.selectedForecastModelId || state.chartPreferences.selectedForecastModelId || 'AUTO',
      maxWindows: Number(state.chartPreferences.forecastReplayWindowCount || 3),
      anchorOpenTimeUtcMs: anchor ? Date.parse(anchor + 'Z') : null,
      revealActual: false,
      fromDate: state.chartPreferences.forecastReplayFromDate,
      toDate: state.chartPreferences.forecastReplayToDate,
    })
      .then((replay) => {
        showFloatingToast(replay.status === 'COMPLETED'
          ? (isFa ? 'بازپخش تاریخی با موفقیت اجرا شد.' : 'Historical replay completed.')
          : (isFa ? `بازپخش تاریخی: ${replay.status} — ${replay.reason}` : `Historical replay: ${replay.status} — ${replay.reason}`));
        renderApp();
      })
      .catch((error) => {
        state._forecastReplayResult = {
          status: 'FAILED',
          symbolCode: activeTab.symbolCode,
          timeframe: activeTab.timeframe,
          windows: [],
          reason: String(error?.message || error || 'Unknown replay error'),
        };
        showFloatingToast(isFa ? 'اجرای بازپخش تاریخی ناموفق بود.' : 'Historical replay failed.');
        renderApp();
      });
  } else if (action === 'set-forecast-ux-mode') {
    const nextMode = el.getAttribute('data-ux-mode') === 'research' ? 'research' : 'simple';
    showAdvancedForecast = nextMode === 'research';
    state.forecastUxMode = nextMode;
    state.chartPreferences.forecastUxMode = nextMode;
    if (nextMode === 'simple') {
      state.forecastStudioTab = 'overview';
    }
    savePreferences();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'open-forecast-ledger-from-simple') {
    state.forecastUxMode = 'research';
    state.chartPreferences.forecastUxMode = 'research';
    state.forecastStudioTab = 'ledger';
    savePreferences();
    renderApp();
  } else if (action === 'open-strategy-from-forecast') {
    const ds = state._lastForecastResult?.decisionSummary || null;
    if (ds && ds.allowStrategy === true) {
      state.strategySimConfig = {
        ...(state.strategySimConfig || DEFAULT_STRATEGY_CONFIG),
        activeLabTab: 'overview',
      };
      state.activeModal = 'strategy-lab';
      renderApp();
    } else {
      showFloatingToast(
        isFa
          ? (ds?.strategyBlockReasonTextFa || 'تولید سیگنال از پیش‌بینی فقط در وضعیت معتبر (VALID) با لبه آماری اثبات‌شده مجاز است.')
          : (ds?.strategyBlockReasonText || 'Strategy generation requires VALID Forecast status with proven OOS edge.')
      );
    }
  } else if (action === 'set-forecast-subtab') {
    state.forecastStudioTab = String(el.getAttribute('data-tab') || 'overview');
    renderApp();
  } else if (action === 'set-forecast-coord-mode') {
    state.forecastCoordView = el.getAttribute('data-coord') === 'coordinated' ? 'coordinated' : 'independent';
    if (activeTab && activeTab.showStructuralForecast && activeTab.structuralForecast?.engine?.engine_id === 'native_model_adapter') {
      applyNativeModelForecastToTab(activeTab, activeTab.structuralForecastModel);
      saveOpenTabsToStorage();
    }
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'set-forecast-render-mode' && activeTab) {
    activeTab.forecastRenderMode = String(el.getAttribute('data-mode') || 'FAN_CHART');
    state.chartPreferences.forecastRenderMode = activeTab.forecastRenderMode;
    if (activeTab.structuralForecast?.engine?.engine_id === 'native_model_adapter' && activeTab.structuralForecast.engine.params) {
      activeTab.structuralForecast.engine.params.render_mode = activeTab.forecastRenderMode;
    }
    savePreferences();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-forecast-model') {
    const modelId = String(el.getAttribute('data-model-id') || '');
    if (modelId) {
      const current = defaultForecastRegistry.getConfig(modelId);
      defaultForecastRegistry.setEnabled(modelId, Boolean(el.checked));
      state.chartPreferences.forecastPluginConfig = defaultForecastRegistry.serializeConfig();
      savePreferences();
      invalidateForecastAfterModelConfigChange(activeTab, modelId);
      renderApp();
    }
  } else if (action === 'set-forecast-model-weight') {
    const modelId = String(el.getAttribute('data-model-id') || el.getAttribute('data-model') || '');
    const weight = Number(el.value);
    if (modelId && Number.isFinite(weight)) {
      defaultForecastRegistry.setWeight(modelId, weight);
      state.chartPreferences.forecastPluginConfig = defaultForecastRegistry.serializeConfig();
      savePreferences();
      invalidateForecastAfterModelConfigChange(activeTab, modelId);
      renderApp();
    }
  } else if (action === 'set-forecast-model-param') {
    const modelId = String(el.getAttribute('data-model-id') || '');
    const paramKey = String(el.getAttribute('data-param-key') || '');
    const value = Number(el.value);
    if (modelId && paramKey && Number.isFinite(value)) {
      defaultForecastRegistry.setParams(modelId, { [paramKey]: value });
      state.chartPreferences.forecastPluginConfig = defaultForecastRegistry.serializeConfig();
      savePreferences();
      invalidateForecastAfterModelConfigChange(activeTab, modelId);
      renderApp();
    }
  } else if (action === 'reset-forecast-models') {
    defaultForecastRegistry.resetDefaults();
    state.chartPreferences.forecastPluginConfig = defaultForecastRegistry.serializeConfig();
    savePreferences();
    invalidateForecastAfterModelConfigChange(activeTab);
    renderApp();
  } else if (action === 'toggle-structural-forecast' && activeTab) {
    activeTab.showStructuralForecast = !activeTab.showStructuralForecast;
    if (activeTab.showStructuralForecast) {
      activeTab.scrollOffset = 0;
      if (!activeTab.candles || activeTab.candles.length === 0) {
        activeTab.candles = getCachedOrAggregatedCandles(
          activeTab.symbolCode,
          activeTab.provider,
          activeTab.timeframe
        );
      }
      if (!isStructuralForecastMatchingTab(activeTab, activeTab.structuralForecast)) {
        activeTab.structuralForecastStatus = 'COMPUTING';
        activeTab.structuralForecastError = '';
      }
    } else {
      clearTabStructuralForecast(activeTab, { clearPinned: true });
    }
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
    if (activeTab.showStructuralForecast) {
      if (state.activeWorkspaceView === 'forecast') {
        state.activeWorkspaceView = 'chart';
      }
      if ((activeTab.structuralForecastModel || 'structural_wave_js') !== 'structural_wave_js') {
        applyNativeModelForecastToTab(activeTab, activeTab.structuralForecastModel);
        saveOpenTabsToStorage();
        renderApp();
        redrawActiveCanvas();
      } else {
        requestStructuralForecastForTab(activeTab, () => {
          renderApp();
          redrawActiveCanvas();
        }).catch((err) => {
          activeTab.structuralForecast = null;
          activeTab.structuralForecastStatus = 'ERROR';
          activeTab.structuralForecastError = (err && err.message) || 'Structural forecast execution failed';
          renderApp();
          redrawActiveCanvas();
        });
      }
    }
  } else if (action === 'refresh-forecast-keep-previous' && activeTab) {
    const isFa = i18n.getCurrentLanguage() === 'fa';
    if (!activeTab.showStructuralForecast || !isStructuralForecastMatchingTab(activeTab, activeTab.structuralForecast)) {
      showFloatingToast(
        isFa ? 'ابتدا یک پیش‌بینی روی چارت فعال کنید.' : 'Plot a forecast on the chart first.'
      );
      return;
    }
    const prevOriginMs = Number(activeTab.structuralForecast?.series?.origin_open_time_utc_ms || 0);
    const activeModel = String(
      activeTab.structuralForecastModel ||
        activeTab.structuralForecast?.model?.requested_id ||
        activeTab.structuralForecast?.model?.id ||
        'structural_wave_js'
    );
    const targetSymbol = activeTab.symbolCode;
    const targetTf = activeTab.timeframe;

    if (state.isAuthenticated) {
      try {
        await syncSymbolNow(targetSymbol, targetTf, null, false, true);
      } catch {
        // Proceed with cached candles if sync transiently fails
      }
    }
    if (activeTab.symbolCode !== targetSymbol || activeTab.timeframe !== targetTf) return;
    const latestCandles = getCachedOrAggregatedCandles(activeTab.symbolCode, activeTab.provider, activeTab.timeframe);
    if (Array.isArray(latestCandles) && latestCandles.length > 0) {
      activeTab.candles = latestCandles;
    }

    const progressAfterSync = evaluateOnChartForecastProgress(
      activeTab.candles,
      activeTab.structuralForecast,
      activeTab.timeframe,
      activeTab.symbolCode
    );
    const hasNewerClosedCandle =
      Boolean(progressAfterSync && progressAfterSync.elapsedBars > 0) ||
      Boolean(progressAfterSync && progressAfterSync.latestClosedOpenMs > prevOriginMs);

    if (!hasNewerClosedCandle) {
      renderApp();
      redrawActiveCanvas();
      showFloatingToast(
        isFa
          ? 'هنوز کندل بسته جدیدی بعد از مبدأ پیش‌بینی فعلی ثبت نشده است.'
          : 'No newer closed candle has formed since the current forecast origin.'
      );
      return;
    }

    pinCurrentForecastAsPrevious(activeTab, 3);
    activeTab.scrollOffset = 0;
    activeTab.showStructuralForecast = true;

    if (activeModel !== 'structural_wave_js') {
      const ok = applyNativeModelForecastToTab(activeTab, activeModel);
      if (ok) {
        showFloatingToast(
          isFa
            ? `پیش‌بینی اصلاح‌شده پس از ${progressAfterSync.elapsedBars} کندل جدید با حفظ قبلی رسم شد.`
            : `Updated forecast plotted after +${progressAfterSync.elapsedBars} new candle(s) with previous kept.`
        );
      }
      saveOpenTabsToStorage();
      renderApp();
      redrawActiveCanvas();
    } else {
      activeTab.structuralForecastStatus = 'COMPUTING';
      activeTab.structuralForecastError = '';
      renderApp();
      redrawActiveCanvas();
      requestStructuralForecastForTab(
        activeTab,
        () => {
          renderApp();
          redrawActiveCanvas();
        },
        true
      )
        .then((res) => {
          if (res && res.status === 'READY') {
            showFloatingToast(
              isFa
                ? `پیش‌بینی اصلاح‌شده پس از ${progressAfterSync.elapsedBars} کندل جدید با حفظ قبلی رسم شد.`
                : `Updated forecast plotted after +${progressAfterSync.elapsedBars} new candle(s) with previous kept.`
            );
          }
        })
        .catch((err) => {
          activeTab.structuralForecast = null;
          activeTab.structuralForecastStatus = 'ERROR';
          activeTab.structuralForecastError = (err && err.message) || 'Structural forecast refresh failed';
          renderApp();
          redrawActiveCanvas();
        });
    }
  } else if (action === 'clear-pinned-forecasts' && activeTab) {
    clearTabPinnedForecasts(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'set-structural-forecast-model' && activeTab) {
    const requestedModel = String(el.getAttribute('data-model') || '');
    const allowedCustomModels = ['AUTO', 'structural_wave_js', 'smc_prediction_js', 'empirical_analogs', 'ensemble'];
    activeTab.structuralForecastModel = allowedCustomModels.includes(requestedModel) || defaultForecastRegistry.getPlugin(requestedModel) ? requestedModel : 'structural_wave_js';
    if (['AUTO', 'smc_prediction_js', 'ensemble', 'empirical_analogs'].includes(requestedModel) || defaultForecastRegistry.getPlugin(requestedModel)) {
      activeTab.selectedForecastModelId = requestedModel;
      state.chartPreferences.selectedForecastModelId = requestedModel;
      savePreferences();
    }
    if (activeTab.showStructuralForecast) {
      activeTab.showStructuralForecast = false;
      clearTabStructuralForecast(activeTab, { clearPinned: true });
    }
    saveOpenTabsToStorage();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-forecast-band' && activeTab) {
    const nextBand = activeTab.showForecastBand === false;
    activeTab.showForecastBand = nextBand;
    state.chartPreferences.showForecastBand = nextBand;
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'set-forecast-horizon' && activeTab) {
    const hVal = Math.max(1, Math.min(120, Math.round(Number(el.getAttribute('data-horizon') || 30))));
    const isNativeModel = (activeTab.structuralForecastModel || 'structural_wave_js') !== 'structural_wave_js';
    const effectiveH = isNativeModel ? Math.max(10, Math.min(60, hVal)) : hVal;
    activeTab.structuralForecastHorizonBars = effectiveH;
    state.chartPreferences.structuralForecastHorizonBars = effectiveH;
    if (effectiveH >= 10 && effectiveH <= 60) {
      activeTab.forecastHorizonBars = effectiveH;
      state.chartPreferences.forecastHorizonBars = effectiveH;
    }
    activeTab.showStructuralForecast = true;
    activeTab.scrollOffset = 0;
    clearTabStructuralForecast(activeTab);
    activeTab.structuralForecastStatus = 'COMPUTING';
    if (!activeTab.candles || activeTab.candles.length === 0) {
      activeTab.candles = getCachedOrAggregatedCandles(
        activeTab.symbolCode,
        activeTab.provider,
        activeTab.timeframe
      );
    }
    syncIndicatorsAcrossTabsAndPrefs(activeTab);
    renderApp();
    redrawActiveCanvas();
    if (isNativeModel) {
      applyNativeModelForecastToTab(activeTab, activeTab.structuralForecastModel);
      saveOpenTabsToStorage();
      renderApp();
      redrawActiveCanvas();
    } else {
      requestStructuralForecastForTab(activeTab, () => {
        renderApp();
        redrawActiveCanvas();
      }).catch((err) => {
        activeTab.structuralForecast = null;
        activeTab.structuralForecastStatus = 'ERROR';
        activeTab.structuralForecastError = (err && err.message) || 'Structural forecast execution failed';
        renderApp();
        redrawActiveCanvas();
      });
    }
  } else if (
    (action === 'toggle-chronos-forecast' || action === 'toggle-chronos-band' || action === 'set-chronos-horizon') &&
    activeTab
  ) {
    clearChronos2TimerForTab(activeTab.tabId || `${activeTab.symbolCode}_${activeTab.timeframe}`);
    clearTabChronosForecast(activeTab);
    activeTab.showChronosForecast = false;
    showFloatingToast(
      i18n.getCurrentLanguage() === 'fa'
        ? 'موتور Chronos-2 روی هاست اشتراکی غیرفعال است؛ از موتور Forecast بومی مرورگر استفاده کنید.'
        : 'Chronos-2 is inactive on shared hosting; please use the Native Browser Forecast.'
    );
    renderApp();
  } else if (action === 'apply-native-forecast-to-chart' && activeTab) {
    if (activeTab.showStructuralForecast && activeTab.structuralForecast?.engine?.engine_id === 'native_model_adapter') {
      activeTab.showStructuralForecast = false; clearTabStructuralForecast(activeTab, { clearPinned: true }); saveOpenTabsToStorage(); renderApp(); redrawActiveCanvas(); return;
    }
    const requestedId = String(activeTab.structuralForecastModel || activeTab.selectedForecastModelId || state.chartPreferences.selectedForecastModelId || 'AUTO');
    const selectedId = requestedId === 'structural_wave_js' ? (activeTab.selectedForecastModelId || 'AUTO') : requestedId;
    if (!applyNativeModelForecastToTab(activeTab, selectedId)) {
      showFloatingToast(i18n.getCurrentLanguage() === 'fa' ? 'مدل انتخاب‌شده خروجی کامل و قابل‌رسم برای این داده ندارد.' : 'The selected model has no complete, renderable trajectory for this data.');
      return;
    }
    state.forecastEngineMode = 'structural'; state.chartPreferences.forecastEngineMode = 'structural'; activeTab.scrollOffset = 0;
    savePreferences(); saveOpenTabsToStorage(); state.activeWorkspaceView = 'chart'; renderApp(); redrawActiveCanvas();
  } else if (action === 'set-workspace-view') {
    const requestedView = el.getAttribute('data-view') === 'forecast' ? 'forecast' : 'chart';
    state.activeWorkspaceView = requestedView;
    state.activeModal = null;
    state.symbolOverviewCode = null;
    state.isSideDrawerOpen = false;
    renderApp();
    if (requestedView === 'chart') {
      redrawActiveCanvas();
    } else if (activeTab) {
      const activeTf = activeTab.timeframe || 'M15';
      const cacheKey = `${activeTab.symbolCode}_${activeTab.provider}_${activeTf}`;
      const barsLoaded = Array.isArray(activeTab.candles) ? activeTab.candles.length : 0;
      if (!isCandleKeyHydratedFromServer(cacheKey) || barsLoaded < 360) {
        syncSymbolNow(
          activeTab.symbolCode,
          activeTf,
          () => {
            if (activeTab.timeframe !== activeTf) return;
            activeTab.candles = getCachedOrAggregatedCandles(activeTab.symbolCode, activeTab.provider, activeTf);
            renderApp();
          },
          false
        );
      }
    }
  } else if (action === 'toggle-timezone-mode') {
    const nextTz = state.chartPreferences.timezoneMode === 'LOCAL' ? 'UTC' : 'LOCAL';
    state.chartPreferences.timezoneMode = nextTz;
    savePreferences();
    renderApp();
    redrawActiveCanvas();
    showFloatingToast(
      i18n.getCurrentLanguage() === 'fa'
        ? nextTz === 'LOCAL'
          ? 'ساعت نمودار: زمان محلی سیستم'
          : 'ساعت نمودار: گرینویچ (UTC)'
        : nextTz === 'LOCAL'
          ? 'Chart Time: Local System Time'
          : 'Chart Time: UTC'
    );
  } else if (action === 'set-timezone-mode') {
    const mode = el.getAttribute('data-tz') === 'LOCAL' ? 'LOCAL' : 'UTC';
    state.chartPreferences.timezoneMode = mode;
    savePreferences();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'toggle-log-scale' && activeTab) {
    activeTab.isLogScale = !Boolean(activeTab.isLogScale ?? state.chartPreferences.isLogScale);
    state.chartPreferences.isLogScale = activeTab.isLogScale;
    savePreferences();
    saveOpenTabs();
    renderApp();
    redrawActiveCanvas();
    showFloatingToast(
      i18n.getCurrentLanguage() === 'fa'
        ? activeTab.isLogScale
          ? 'مقیاس لگاریتمی (Log) فعال شد'
          : 'مقیاس خطی (Linear) فعال شد'
        : activeTab.isLogScale
          ? 'Logarithmic scale enabled'
          : 'Linear price scale restored'
    );
  } else if (action === 'reset-price-scale' && activeTab) {
    const currentlyAuto =
      activeTab.isAutoScaleY !== false &&
      Math.abs(Number(activeTab.priceScaleFactor || 1) - 1) < 0.01 &&
      Math.abs(Number(activeTab.verticalPriceOffset || 0)) < 0.0001;
    if (currentlyAuto) {
      activeTab.isAutoScaleY = false;
      showFloatingToast(
        i18n.getCurrentLanguage() === 'fa'
          ? 'مقیاس عمودی دستی (Auto Scale خاموش)'
          : 'Auto Scale OFF (Drag Y-axis to stretch)'
      );
    } else {
      activeTab.isAutoScaleY = true;
      activeTab.priceScaleFactor = 1.0;
      activeTab.verticalPriceOffset = 0.0;
      showFloatingToast(
        i18n.getCurrentLanguage() === 'fa'
          ? 'مقیاس عمودی خودکار (Auto Scale) فعال شد'
          : 'Auto Scale ON (Price range fitted)'
      );
    }
    saveOpenTabs();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'fit-content' && activeTab) {
    activeTab.scrollOffset = 0;
    activeTab.visibleCount = Math.min(5000, Math.max(24, (activeTab.candles || []).length));
    activeTab.isAutoScaleY = true;
    activeTab.priceScaleFactor = 1.0;
    activeTab.verticalPriceOffset = 0.0;
    saveOpenTabs();
    maybeTriggerDeepBackfill(activeTab);
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'reset-view' && activeTab) {
    activeTab.scrollOffset = 0;
    activeTab.visibleCount = 48;
    activeTab.isAutoScaleY = true;
    activeTab.priceScaleFactor = 1.0;
    activeTab.verticalPriceOffset = 0.0;
    saveOpenTabs();
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'set-tool' && activeTab) {
    const t = el.getAttribute('data-tool') || 'cursor';
    activeTab.activeTool = t;
    activeTab.activeDrawingTool = t;
    activeTab.pendingTrendStart = null;
    activeTab.pendingTrendPoint = null;
    activeTab.pendingAnchors = [];
    state.activeRailPopup = null;
    state.mobileSheet = null;
    renderApp();
  } else if (action === 'set-pitchfork-variant' && activeTab) {
    const variant = el.getAttribute('data-variant') || 'original';
    activeTab.pitchforkVariant = variant;
    if (activeTab.selectedDrawingId) {
      activeTab.drawings = (activeTab.drawings || []).map((d) =>
        d.id === activeTab.selectedDrawingId && d.type === 'pitchfork' ? { ...d, variant } : d
      );
      saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    }
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'toggle-magnet' && activeTab) {
    activeTab.isMagnetMode = !activeTab.isMagnetMode;
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'delete-drawing' && activeTab) {
    if (activeTab.selectedDrawingId) {
      activeTab.drawings = (activeTab.drawings || []).filter((d) => d.id !== activeTab.selectedDrawingId);
      activeTab.selectedDrawingId = null;
      saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
      renderApp();
    }
  } else if (action === 'object-tree-select-drawing' && activeTab) {
    const drawingId = el.getAttribute('data-drawing-id');
    const target = (activeTab.drawings || []).find((d) => d.id === drawingId);
    if (target) {
      activeTab.selectedDrawingId = activeTab.selectedDrawingId === drawingId ? null : drawingId;
      if (activeTab.selectedDrawingId && target.visible !== false) {
        state.activeModal = null;
      }
      renderApp();
    }
  } else if (action === 'object-tree-toggle-visible' && activeTab) {
    const drawingId = el.getAttribute('data-drawing-id');
    let nowHidden = false;
    activeTab.drawings = (activeTab.drawings || []).map((d) => {
      if (d.id !== drawingId) return d;
      const nextVisible = d.visible === false;
      nowHidden = !nextVisible;
      return { ...d, visible: nextVisible };
    });
    if (nowHidden && activeTab.selectedDrawingId === drawingId) {
      activeTab.selectedDrawingId = null;
    }
    saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    renderApp();
  } else if (action === 'object-tree-toggle-locked' && activeTab) {
    const drawingId = el.getAttribute('data-drawing-id');
    activeTab.drawings = (activeTab.drawings || []).map((d) =>
      d.id === drawingId ? { ...d, locked: !d.locked } : d
    );
    saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    renderApp();
  } else if (action === 'object-tree-delete-drawing' && activeTab) {
    const drawingId = el.getAttribute('data-drawing-id');
    activeTab.drawings = (activeTab.drawings || []).filter((d) => d.id !== drawingId);
    if (activeTab.selectedDrawingId === drawingId) {
      activeTab.selectedDrawingId = null;
    }
    saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    renderApp();
  } else if (action === 'object-tree-toggle-all-visible' && activeTab) {
    const nextVisible = el.getAttribute('data-visible') === 'true';
    activeTab.drawings = (activeTab.drawings || []).map((d) => ({ ...d, visible: nextVisible }));
    if (!nextVisible) {
      activeTab.selectedDrawingId = null;
    }
    saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    renderApp();
  } else if (action === 'object-tree-clear-unlocked' && activeTab) {
    const remaining = (activeTab.drawings || []).filter((d) => Boolean(d.locked));
    activeTab.drawings = remaining;
    if (activeTab.selectedDrawingId && !remaining.some((d) => d.id === activeTab.selectedDrawingId)) {
      activeTab.selectedDrawingId = null;
    }
    activeTab.pendingTrendPoint = null;
    activeTab.pendingAnchors = [];
    saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    renderApp();
  } else if (action === 'strategy-lab-set-tab') {
    const tabKey = el.getAttribute('data-tab') || 'overview';
    state.strategySimConfig = { ...(state.strategySimConfig || DEFAULT_STRATEGY_CONFIG), activeLabTab: tabKey };
    renderApp();
  } else if (action === 'strategy-sim-set-field') {
    const field = el.getAttribute('data-field');
    const val = el.getAttribute('data-value');
    const openTab = el.getAttribute('data-open-tab');
    if (field && val !== null) {
      const nextCfg = { ...(state.strategySimConfig || DEFAULT_STRATEGY_CONFIG), [field]: val };
      if (openTab) nextCfg.activeLabTab = openTab;
      state.strategySimConfig = nextCfg;
      renderApp();
    }
  } else if (action === 'strategy-sim-plot-signal' && activeTab) {
    const sigId = el.getAttribute('data-signal-id') || '';
    const sig = getCachedStrategySignalById(sigId);
    if (sig && sig.status === 'valid' && Number(sig.risk_reward?.net_rr || 0) >= MINIMUM_REQUIRED_RR) {
      activeTab.showStrategySignal = true;
      activeTab.activeStrategySignal = sig;
      state.activeWorkspaceView = 'chart';
      state.activeModal = null;
      showFloatingToast(
        i18n.getCurrentLanguage() === 'fa'
          ? `سیگنال معتبر (${sig.side.toUpperCase()} · Net R:R 1:${Number(sig.risk_reward.net_rr).toFixed(2)}) روی چارت نمایش داده شد.`
          : `Validated signal (${sig.side.toUpperCase()} · Net R:R 1:${Number(sig.risk_reward.net_rr).toFixed(2)}) plotted on chart.`
      );
      renderApp();
    }
  } else if (action === 'strategy-sim-clear-chart-signal' && activeTab) {
    activeTab.showStrategySignal = false;
    activeTab.activeStrategySignal = null;
    renderApp();
  } else if (action === 'strategy-sim-reset') {
    state.strategySimConfig = {
      ...DEFAULT_STRATEGY_CONFIG,
      engineMode: 'CLASSICAL',
      activeLabTab: 'overview',
      strategyId: 'trend_pullback_v1',
      minRequiredRR: MINIMUM_REQUIRED_RR,
      maxHoldBars: 64,
      duplicateCooldownBars: 4,
      enabledStrategies: {
        trend_pullback_v1: true,
        rsi_reversion_v1: true,
        breakout_v1: true,
        sma_crossover_v1: true,
        rsi_dip_v1: true,
      },
      paramsByStrategy: {
        trend_pullback_v1: { pullbackLookback: 6, atrStopBuffer: 0.5, requirePriorBarBreak: true },
        rsi_reversion_v1: { variant: 'RSI14', rsiThreshold: 30, connorsRsi2Threshold: 10, atrStopBuffer: 0.6 },
        breakout_v1: { breakoutPeriod: 20, useVolumeFilter: false, useAtrTrendFilter: true, atrStopBuffer: 0.5 },
        sma_crossover_v1: { smaPair: '20_50', requireCloseAlignment: true, useTrendStrengthFilter: true, atrStopBuffer: 0.6 },
        rsi_dip_v1: { rsiThreshold: 35, atrStopBuffer: 0.6 },
      },
    };
    renderApp();
  } else if (action === 'admin-refresh-users') {
    renderApp();
    await fetchAdminUsers();
    renderApp();
  } else if (action === 'admin-toggle-user-active') {
    const userId = Number(el.getAttribute('data-user-id') || 0);
    const nextActive = el.getAttribute('data-next-active') === '1';
    if (userId > 0) {
      const res = await updateAdminUser({ userId, isActive: nextActive });
      showFloatingToast(res && res.ok ? (i18n.getCurrentLanguage() === 'fa' ? 'وضعیت کاربر بروزرسانی شد.' : 'User status updated.') : (res && res.error) || 'Error');
      renderApp();
    }
  } else if (action === 'admin-revoke-user-sessions') {
    const userId = Number(el.getAttribute('data-user-id') || 0);
    if (userId > 0) {
      const res = await revokeAdminUserSessions(userId);
      showFloatingToast(res && res.ok ? (i18n.getCurrentLanguage() === 'fa' ? 'نشست‌های کاربر ابطال شد.' : 'User sessions revoked.') : (res && res.error) || 'Error');
      renderApp();
    }
  } else if (action === 'admin-delete-user') {
    const userId = Number(el.getAttribute('data-user-id') || 0);
    if (userId > 0) {
      const res = await deleteAdminUser(userId);
      showFloatingToast(res && res.ok ? (i18n.getCurrentLanguage() === 'fa' ? 'کاربر حذف شد.' : 'User deleted.') : (res && res.error) || 'Error');
      renderApp();
    }
  } else if (action === 'set-draw-color' && activeTab) {
    const col = el.getAttribute('data-color') || '#2962FF';
    activeTab.activeDrawingColorHex = col;
    activeTab.activeDrawingColor = col;
    state.chartPreferences.defaultDrawingColorHex = col;
    if (activeTab.selectedDrawingId) {
      activeTab.drawings = (activeTab.drawings || []).map((d) =>
        d.id === activeTab.selectedDrawingId ? { ...d, color: col, colorHex: col } : d
      );
      saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    }
    savePreferences();
    saveOpenTabsToStorage();
    state.activeRailPopup = null;
    renderApp();
  } else if (action === 'set-draw-width' && activeTab) {
    const w = Number(el.getAttribute('data-width') || 2.0);
    activeTab.activeDrawingWidthPx = w;
    state.chartPreferences.defaultDrawingWidthPx = w;
    if (activeTab.selectedDrawingId) {
      activeTab.drawings = (activeTab.drawings || []).map((d) =>
        d.id === activeTab.selectedDrawingId
          ? { ...d, strokeWidth: w, strokeWidthDp: w, lineWidthPx: w }
          : d
      );
      saveDrawings(activeTab.chartId || `${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    }
    savePreferences();
    saveOpenTabsToStorage();
    state.activeRailPopup = null;
    renderApp();
  } else if (action === 'set-default-draw-width') {
    const w = Number(el.getAttribute('data-width') || 2.0);
    state.chartPreferences.defaultDrawingWidthPx = w;
    if (activeTab) activeTab.activeDrawingWidthPx = w;
    savePreferences();
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'zoom-in' && activeTab) {
    const step = Number(state.chartPreferences.zoomStepCandles || 8);
    activeTab.visibleCount = Math.max(15, (activeTab.visibleCount || 48) - step);
    saveOpenTabsToStorage();
    renderApp();
  } else if (action === 'zoom-out' && activeTab) {
    const step = Number(state.chartPreferences.zoomStepCandles || 8);
    const maxZoomCap = Math.max(1500, Math.min(5000, Math.round(((activeTab.candles || []).length || 600) * 1.4)));
    activeTab.visibleCount = Math.min(maxZoomCap, (activeTab.visibleCount || 48) + step);
    saveOpenTabsToStorage();
    renderApp();
    maybeTriggerDeepBackfill(activeTab);
  } else if (action === 'set-wl-category') {
    state.watchlistCategory = el.getAttribute('data-category') || 'ALL';
    renderApp();
  } else if (action === 'set-indicator-category') {
    state.activeIndicatorCategory = el.getAttribute('data-category') || 'all';
    state.activeColorPickerKey = null;
    renderApp();
  } else if (action === 'toggle-ind-color-picker') {
    const indKey = el.getAttribute('data-indicator');
    if (indKey) {
      state.activeColorPickerKey = state.activeColorPickerKey === indKey ? null : indKey;
      renderApp();
    }
  } else if (action === 'pick-indicator-color-swatch') {
    const indKey = el.getAttribute('data-indicator');
    const colHex = el.getAttribute('data-color');
    if (indKey && colHex) {
      setIndicatorCustomColor(indKey, colHex, false);
      renderApp();
      redrawActiveCanvas();
    }
  } else if (action === 'apply-ind-hex-color') {
    const indKey = el.getAttribute('data-indicator');
    const inp = indKey ? document.getElementById(`ci-ind-hex-${indKey}`) : null;
    const rawVal = inp ? String(inp.value || '').trim().replace(/^#/, '') : '';
    if (indKey && (/^[0-9A-Fa-f]{6}$/.test(rawVal) || /^[0-9A-Fa-f]{3}$/.test(rawVal))) {
      setIndicatorCustomColor(indKey, `#${rawVal}`, false);
      renderApp();
      redrawActiveCanvas();
    } else if (inp) {
      showFloatingToast(
        i18n.getCurrentLanguage() === 'fa'
          ? 'کد رنگ باید ۶ کاراکتر هگز مثل #2962FF باشد'
          : 'Enter a valid hex color like #2962FF'
      );
    }
  } else if (action === 'reset-single-indicator-color') {
    const indKey = el.getAttribute('data-indicator');
    if (indKey) {
      resetSingleIndicatorColor(indKey, false);
      renderApp();
      redrawActiveCanvas();
    }
  } else if (action === 'reset-indicator-colors') {
    resetIndicatorColorsToDefault();
    state.activeColorPickerKey = null;
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'reset-chart-colors') {
    resetColorsToDefault();
    renderApp();
  } else if (action === 'reset-algo-params') {
    resetAlgoParamsToDefault();
    renderApp();
  } else if (action === 'reset-all-defaults') {
    resetAllPreferencesToDefault();
    renderApp();
  } else if (action === 'clear-drawings' && activeTab) {
    activeTab.drawings = [];
    activeTab.selectedDrawingId = null;
    activeTab.pendingTrendStart = null;
    activeTab.pendingTrendPoint = null;
    activeTab.pendingAnchors = [];
    saveDrawings(`${activeTab.symbolCode}_${activeTab.timeframe}`, []);
    renderApp();
  } else if (action === 'project-scenario-levels' && activeTab) {
    const entry = Number(el.getAttribute('data-entry'));
    const t1 = Number(el.getAttribute('data-t1'));
    const t2 = Number(el.getAttribute('data-t2'));
    const stop = Number(el.getAttribute('data-stop'));
    const bias = el.getAttribute('data-bias') || 'bull';
    const targetCol = bias === 'bull' ? '#26A69A' : '#EF5350';
    const stopCol = bias === 'bull' ? '#EF5350' : '#26A69A';

    activeTab.drawings = [
      ...(activeTab.drawings || []).filter((d) => !String(d.id).startsWith('proj_')),
      { id: 'proj_entry', type: 'hline', price1: entry, colorHex: '#F59E0B', lineWidthPx: 2, label: 'Anchor Ref' },
      { id: 'proj_t1', type: 'hline', price1: t1, colorHex: targetCol, lineWidthPx: 2, label: 'Variance Ref 1' },
      { id: 'proj_t2', type: 'hline', price1: t2, colorHex: targetCol, lineWidthPx: 2, label: 'Quantile Bound' },
      { id: 'proj_stop', type: 'hline', price1: stop, colorHex: stopCol, lineWidthPx: 2, label: 'Pivot Ref' },
    ];
    saveDrawings(`${activeTab.symbolCode}_${activeTab.timeframe}`, activeTab.drawings);
    state.activeModal = null;
    state.activeWorkspaceView = 'chart';
    renderApp();
    redrawActiveCanvas();
  } else if (action === 'take-chart-snapshot') {
    await handleChartSnapshot();
  } else if (action === 'move-watchlist-symbol') {
    e.stopPropagation();
    const symCode = el.getAttribute('data-symbol');
    const dir = el.getAttribute('data-direction');
    moveSymbolOrder(symCode, dir);
  } else if (action === 'sync-active-tab' && activeTab) {
    await syncSymbolNow(activeTab.symbolCode, activeTab.timeframe, renderApp);
  } else if (action === 'sync-all') {
    await syncAllWatchlistSymbols(renderApp);
  } else if (action === 'open-add-symbol-modal') {
    state.isAddSymbolModalOpen = true;
    renderApp();
  } else if (action === 'close-add-symbol-modal') {
    if (e.target !== el && !el.classList.contains('btn-icon')) return;
    state.isAddSymbolModalOpen = false;
    renderApp();
  } else if (action === 'set-color') {
    const target = el.getAttribute('data-target');
    const col = el.getAttribute('data-color');
    if (target && col) {
      setChartAppearanceColor(target, col, false);
      renderApp();
      redrawActiveCanvas();
    }
  } else if (action === 'delete-symbol') {
    const code = el.getAttribute('data-symbol');
    state.symbols = state.symbols.filter((s) => s.symbolCode !== code);
    saveSymbolsToStorage();
    renderApp();
  } else if (action === 'set-explorer-mode') {
    state.sourceExplorerMode = el.getAttribute('data-mode') || 'by_symbol';
    renderApp();
  } else if (action === 'select-explorer-provider') {
    const reqProv = el.getAttribute('data-provider') || 'tvdatafeed';
    if (!isProviderEnabled(reqProv)) return;
    state.selectedExplorerProvider = 'tvdatafeed';
    renderApp();
  } else if (action === 'activate-source-symbol') {
    const code = (el.getAttribute('data-symbol') || '').trim().toUpperCase();
    const prov = 'tvdatafeed';
    if (!code) return;
    let sym = state.symbols.find((s) => s.symbolCode === code);
    if (!sym) {
      sym = {
        chartId: `chart_${code.toLowerCase()}_main`,
        symbolCode: code,
        decimals: code === 'EURUSD' || code === 'GBPUSD' ? 4 : code === 'SPOTBRENT' || code === 'XAGUSD' ? 3 : 2,
        inWatchlist: true,
        activeProvider: prov,
        allowedProviders: ['tvdatafeed', 'twelve_data', 'dukascopy', 'yahoo_finance'],
        timeframe: 'M15',
        storedCandleCount: 0,
        lastSyncMode: 'DB_CACHE_HIT',
        fetchedNewBars: 0,
      };
      state.symbols.push(sym);
    } else {
      sym.activeProvider = prov;
      sym.inWatchlist = true;
    }
    saveSymbolsToStorage();
    renderApp();
    await syncSymbolNow(code, sym.timeframe || 'M15', renderApp, false);
  } else if (action === 'set-settings-source-category') {
    state.settingsSourceCategory = el.getAttribute('data-category') || 'ALL';
    renderApp();
  } else if (action === 'apply-category-provider') {
    const prov = 'tvdatafeed';
    const cat = el.getAttribute('data-category') || 'ALL';
    const method = PROVIDER_METHODS_CATALOG.find((m) => m.providerId === prov);
    if (method && Array.isArray(method.symbols)) {
      const targetItems = method.symbols.filter(
        (item) => cat === 'ALL' || item.category === cat
      );
      targetItems.forEach((item) => {
        const code = item.symbolCode;
        let sym = state.symbols.find((s) => s.symbolCode === code);
        if (!sym) {
          sym = {
            chartId: `chart_${code.toLowerCase()}_main`,
            symbolCode: code,
            decimals: item.decimals || (code === 'EURUSD' ? 4 : code === 'SPOTBRENT' || code === 'XAGUSD' ? 3 : 2),
            inWatchlist: true,
            activeProvider: prov,
            allowedProviders: ['tvdatafeed', 'biquote', 'twelve_data', 'dukascopy', 'yahoo_finance', 'stooq', 'eia_brent_spot'],
            timeframe: 'M15',
            storedCandleCount: 0,
            lastSyncMode: 'DB_CACHE_HIT',
            fetchedNewBars: 0,
          };
          state.symbols.push(sym);
        } else {
          sym.activeProvider = prov;
          sym.inWatchlist = true;
        }
        state.openTabs.forEach((t) => {
          if (t.symbolCode === code) {
            t.provider = prov;
          }
        });
      });
      saveSymbolsToStorage();
      saveOpenTabs();
      renderApp();
      syncAllWatchlistSymbols(renderApp);
    }
  } else if (action === 'delta-sync-symbol') {
    const code = (el.getAttribute('data-symbol') || '').trim().toUpperCase();
    const sym = state.symbols.find((s) => s.symbolCode === code);
    if (sym) {
      await syncSymbolNow(code, sym.timeframe || 'M15', renderApp, false);
    }
  }
  } catch (err) {
    console.error('[Chart Intelligence] Click handler failed:', err);
    renderApp();
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  const action = el.getAttribute('data-action');
  if (action === 'watchlist-search') {
    state.watchlistSearchQuery = el.value;
    renderApp();
  } else if (action === 'search-explorer-symbol') {
    state.symbolExplorerSearchQuery = el.value;
    renderApp();
  } else if (action === 'set-fetch-limit') {
    const val = Math.max(40, Math.min(5000, Number(el.value) || 500));
    state.chartPreferences.candleFetchLimit = val;
    savePreferences();
    const lbl = document.getElementById('fetch-limit-value-label');
    if (lbl) lbl.textContent = String(val);
  } else if (action === 'set-zoom-step') {
    const val = Math.max(2, Math.min(30, Number(el.value) || 8));
    state.chartPreferences.zoomStepCandles = val;
    savePreferences();
    const lbl = document.getElementById('zoom-step-value-label');
    if (lbl) lbl.textContent = String(val);
  } else if (action === 'set-hit-tolerance') {
    const val = Math.max(12, Math.min(60, Number(el.value) || 28));
    state.chartPreferences.drawingHitTolerancePx = val;
    savePreferences();
    const lbl = document.getElementById('hit-tolerance-value-label');
    if (lbl) lbl.textContent = `${val} px`;
  } else if (action === 'set-indicator-color') {
    lastColorInputInteractMs = Date.now();
    const indKey = el.getAttribute('data-indicator');
    const colorHex = el.value || el.getAttribute('data-color');
    if (indKey && colorHex) {
      const cleanHex = setIndicatorCustomColor(indKey, colorHex, true);
      const drawer = el.closest('.tv-ind-color-drawer');
      if (drawer && cleanHex) {
        const dot = drawer.querySelector('.tv-ind-color-drawer-head .tv-ind-color-dot');
        if (dot) dot.style.backgroundColor = cleanHex;
        const hexLbl = drawer.querySelector('.tv-ind-color-drawer-head .ltr-num');
        if (hexLbl) hexLbl.textContent = cleanHex;
        const hexInp = drawer.querySelector('.tv-ind-hex-input');
        if (hexInp) hexInp.value = cleanHex;
      }
      const badgeBtn = document.querySelector(`[data-action="toggle-ind-color-picker"][data-indicator="${indKey}"]`);
      if (badgeBtn && cleanHex) {
        const dot = badgeBtn.querySelector('.tv-ind-color-dot');
        if (dot) dot.style.backgroundColor = cleanHex;
        const tag = badgeBtn.querySelector('.tv-ind-badge-tag');
        if (tag) tag.style.setProperty('--ind-accent', cleanHex);
      }
      redrawActiveCanvas();
    }
  } else if (action === 'set-chart-custom-color') {
    lastColorInputInteractMs = Date.now();
    const target = el.getAttribute('data-target');
    const colorHex = el.value;
    if (target && colorHex) {
      setChartAppearanceColor(target, colorHex, true);
      redrawActiveCanvas();
    }
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  const action = el.getAttribute('data-action');
  if (action === 'set-simple-forecast-model' || action === 'set-simple-forecast-horizon') {
    if (action === 'set-simple-forecast-model') state.chartPreferences.forecastSimpleModel = el.value;
    else state.chartPreferences.forecastSimpleHorizon = [15, 30, 60].includes(Number(el.value)) ? Number(el.value) : 15;
    savePreferences();
    return;
  }
  if (action === 'set-forecast-model-param') {
    const modelId = String(el.getAttribute('data-model-id') || '');
    const paramKey = String(el.getAttribute('data-param-key') || '');
    const value = Number(el.value);
    if (modelId && paramKey && Number.isFinite(value)) {
      defaultForecastRegistry.setParams(modelId, { [paramKey]: value });
      state.chartPreferences.forecastPluginConfig = defaultForecastRegistry.serializeConfig();
      savePreferences();
    }
    return;
  }
  if (action === 'set-forecast-ledger-filter') {
    const filterKey = String(el.getAttribute('data-filter-key') || '');
    if (filterKey) {
      state._forecastLedgerFilters = {
        model: 'ALL',
        tfHorizon: 'ALL',
        status: 'ALL',
        condition: 'ALL',
        hideDuplicates: true,
        ...(state._forecastLedgerFilters || {}),
        [filterKey]: String(el.value || 'ALL'),
      };
      renderApp();
    }
    return;
  }
  if (action === 'toggle-ledger-hide-duplicates') {
    state._forecastLedgerFilters = {
      model: 'ALL',
      tfHorizon: 'ALL',
      status: 'ALL',
      condition: 'ALL',
      ...(state._forecastLedgerFilters || {}),
      hideDuplicates: Boolean(el.checked),
    };
    renderApp();
    return;
  }
  if (action === 'set-forecast-model-weight') {
    const modelId = String(el.getAttribute('data-model-id') || '');
    const weight = Number(el.value);
    if (modelId && Number.isFinite(weight)) {
      defaultForecastRegistry.setWeight(modelId, weight);
      state.chartPreferences.forecastPluginConfig = defaultForecastRegistry.serializeConfig();
      savePreferences();
    }
    return;
  }
  if (action === 'strategy-sim-select-preset') {
    const chosen = String(el.value || '');
    const isClassical = CLASSICAL_STRATEGY_REGISTRY.some((s) => s.id === chosen);
    state.strategySimConfig = {
      ...(state.strategySimConfig || DEFAULT_STRATEGY_CONFIG),
      ...(isClassical ? { strategyId: chosen } : { presetId: chosen || DEFAULT_STRATEGY_CONFIG.presetId }),
    };
    renderApp();
    return;
  }
  if (action === 'strategy-sim-toggle-enabled') {
    const stratId = el.getAttribute('data-strategy');
    if (stratId) {
      const curCfg = state.strategySimConfig || {};
      state.strategySimConfig = {
        ...curCfg,
        enabledStrategies: {
          ...(curCfg.enabledStrategies || {}),
          [stratId]: Boolean(el.checked),
        },
      };
      renderApp();
    }
    return;
  }
  if (action === 'strategy-sim-set-param') {
    const stratId = el.getAttribute('data-strategy');
    const paramKey = el.getAttribute('data-param');
    const valueType = el.getAttribute('data-type') || 'number';
    if (stratId && paramKey) {
      const parsed = valueType === 'string' ? String(el.value || '') : Number(el.value);
      if (valueType === 'string' || Number.isFinite(parsed)) {
        const curCfg = state.strategySimConfig || {};
        const curParamsMap = curCfg.paramsByStrategy || {};
        state.strategySimConfig = {
          ...curCfg,
          paramsByStrategy: {
            ...curParamsMap,
            [stratId]: {
              ...(curParamsMap[stratId] || {}),
              [paramKey]: parsed,
            },
          },
        };
        renderApp();
      }
    }
    return;
  }
  if (action === 'strategy-sim-toggle-param') {
    const stratId = el.getAttribute('data-strategy');
    const paramKey = el.getAttribute('data-param');
    if (stratId && paramKey) {
      const curCfg = state.strategySimConfig || {};
      const curParamsMap = curCfg.paramsByStrategy || {};
      state.strategySimConfig = {
        ...curCfg,
        paramsByStrategy: {
          ...curParamsMap,
          [stratId]: {
            ...(curParamsMap[stratId] || {}),
            [paramKey]: Boolean(el.checked),
          },
        },
      };
      renderApp();
    }
    return;
  }
  if (action === 'strategy-sim-input') {
    const field = el.getAttribute('data-field');
    let numVal = Number(el.value);
    if (field && Number.isFinite(numVal)) {
      if (field === 'minRequiredRR' && numVal < MINIMUM_REQUIRED_RR) {
        numVal = enforceMinimumRequiredRR(numVal);
        showFloatingToast(
          i18n.getCurrentLanguage() === 'fa'
            ? 'قانون غیرقابل‌مذاکره: حداقل نسبت Net R:R نمی‌تواند کمتر از 1:2.0 باشد.'
            : 'Hard Gate: Minimum Net R:R cannot be reduced below 1:2.0.'
        );
      }
      state.strategySimConfig = {
        ...(state.strategySimConfig || DEFAULT_STRATEGY_CONFIG),
        [field]: numVal,
      };
      renderApp();
    }
    return;
  }
  if (action === 'admin-update-user-role') {
    const userId = Number(el.getAttribute('data-user-id') || 0);
    const nextRole = String(el.value || 'viewer');
    if (userId > 0) {
      const res = await updateAdminUser({ userId, role: nextRole });
      showFloatingToast(res && res.ok ? (i18n.getCurrentLanguage() === 'fa' ? 'نقش کاربر تغییر کرد.' : 'User role updated.') : (res && res.error) || 'Error');
      renderApp();
    }
    return;
  }
  if (action === 'toggle-remember-creds') {
    state.rememberCredentials = Boolean(el.checked);
    safeLocalStorageSet('ci_remember_creds', state.rememberCredentials ? 'true' : 'false');
    if (!state.rememberCredentials) {
      state.savedPassword = '';
      localStorage.removeItem('ci_saved_password');
      localStorage.removeItem('ci_offline_pw_salt');
      localStorage.removeItem('ci_offline_pw_hash');
      localStorage.removeItem('ci_auto_authenticated');
    }
  } else if (action === 'select-provider-dropdown') {
    const code = el.getAttribute('data-symbol');
    el.value = 'tvdatafeed';
    const sym = state.symbols.find((s) => s.symbolCode === code);
    if (sym) {
      sym.activeProvider = 'tvdatafeed';
      saveSymbolsToStorage();
      await syncSymbolNow(code, sym.timeframe, renderApp);
      renderApp();
    }
  } else if (action === 'toggle-watchlist') {
    const code = el.getAttribute('data-symbol');
    const sym = state.symbols.find((s) => s.symbolCode === code);
    if (sym) {
      sym.inWatchlist = Boolean(el.checked);
      saveSymbolsToStorage();
      renderApp();
    }
  } else if (action === 'toggle-tv-pref') {
    const key = el.getAttribute('data-pref-key');
    if (key) {
      state.chartPreferences[key] = Boolean(el.checked);
      savePreferences();
      renderApp();
    }
  } else if (action === 'select-prediction-symbol') {
    openOrFocusSymbolTab(el.value);
    renderApp();
  } else if (action === 'set-wl-category-select') {
    state.watchlistCategory = el.value || 'ALL';
    renderApp();
  } else if (action === 'set-settings-source-category-select') {
    state.settingsSourceCategory = el.value || 'ALL';
    renderApp();
  } else if (action === 'select-explorer-provider-select') {
    el.value = 'tvdatafeed';
    state.selectedExplorerProvider = 'tvdatafeed';
    renderApp();
  } else if (action === 'set-indicator-color') {
    lastColorInputInteractMs = Date.now();
    const indKey = el.getAttribute('data-indicator');
    const colorHex = el.value || el.getAttribute('data-color');
    if (indKey && colorHex) {
      setIndicatorCustomColor(indKey, colorHex, false);
      renderApp();
      redrawActiveCanvas();
    }
  } else if (action === 'set-chart-custom-color') {
    lastColorInputInteractMs = Date.now();
    const target = el.getAttribute('data-target');
    const colorHex = el.value;
    if (target && colorHex) {
      setChartAppearanceColor(target, colorHex, false);
      renderApp();
      redrawActiveCanvas();
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (state.activeTopDropdown || state.activeRailPopup)) {
    state.activeTopDropdown = null;
    state.activeRailPopup = null;
    renderApp();
    return;
  }
  if (e.key !== 'Enter') return;
  const el = e.target;
  if (!el || !el.classList || !el.classList.contains('tv-ind-hex-input')) return;
  e.preventDefault();
  const indKey = el.getAttribute('data-indicator');
  const rawVal = String(el.value || '').trim().replace(/^#/, '');
  if (indKey && (/^[0-9A-Fa-f]{6}$/.test(rawVal) || /^[0-9A-Fa-f]{3}$/.test(rawVal))) {
    setIndicatorCustomColor(indKey, `#${rawVal}`, false);
    renderApp();
    redrawActiveCanvas();
  } else {
    showFloatingToast(
      i18n.getCurrentLanguage() === 'fa'
        ? 'کد رنگ باید ۶ کاراکتر هگز مثل #2962FF باشد'
        : 'Enter a valid hex color like #2962FF'
    );
  }
});

if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    if (state.activeTopDropdown) {
      positionActiveTopDropdown();
    }
  });
}

function showFloatingToast(message, durationMs = 3000) {
  let toast = document.getElementById('ci-floating-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ci-floating-toast';
    toast.className = 'ci-floating-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove('visible');
  }, durationMs);
}

function csvCell(val) {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function formatCandlesCsv(symbolCode, provider, timeframe, candles) {
  const header = 'symbol,provider,timeframe,open_time_utc_ms,open_time_utc_iso,open,high,low,close,volume';
  const rows = candles.map((c) => {
    const ms = Number(c.open_time_utc_ms || Number(c.openTimeSec || 0) * 1000);
    const iso = c.open_time_utc_iso || c.open_time_utc || (ms > 0 ? new Date(ms).toISOString() : '');
    return [
      csvCell(symbolCode),
      csvCell(provider),
      csvCell(timeframe),
      ms,
      csvCell(iso),
      c.open,
      c.high,
      c.low,
      c.close,
      c.volume ?? 0,
    ].join(',');
  });
  return [header, ...rows].join('\n');
}

function formatCandlesJson(symbolCode, provider, timeframe, candles) {
  return JSON.stringify(
    {
      schema: 'ci_candles_export_v1',
      symbol: symbolCode,
      provider,
      timeframe,
      count: candles.length,
      exported_at_utc: new Date().toISOString(),
      candles: candles.map((c) => {
        const ms = Number(c.open_time_utc_ms || Number(c.openTimeSec || 0) * 1000);
        return {
          open_time_utc_ms: ms,
          open_time_utc_iso: c.open_time_utc_iso || c.open_time_utc || (ms > 0 ? new Date(ms).toISOString() : ''),
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
          volume: Number(c.volume ?? 0),
        };
      }),
    },
    null,
    2
  );
}

function triggerTextDownload(filename, mimeType, content) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function handleChartSnapshot() {
  const activeTab = getActiveTab();
  const canvas = document.getElementById('main-chart-canvas');
  if (!canvas) {
    showFloatingToast('Canvas unavailable');
    return;
  }

  try {
    const dpr = window.devicePixelRatio || 1;
    const headerH = Math.round(56 * dpr);
    const snapCanvas = document.createElement('canvas');
    snapCanvas.width = canvas.width;
    snapCanvas.height = canvas.height + headerH;
    const ctx = snapCanvas.getContext('2d');

    // Fill background
    ctx.fillStyle = state.isDarkTheme ? '#131722' : '#FFFFFF';
    ctx.fillRect(0, 0, snapCanvas.width, snapCanvas.height);

    // Draw main chart canvas below header
    ctx.drawImage(canvas, 0, headerH);

    // Draw top header background banner
    ctx.fillStyle = state.isDarkTheme ? '#1E222D' : '#F8F9FA';
    ctx.fillRect(0, 0, snapCanvas.width, headerH);

    // Bottom border of header
    ctx.strokeStyle = state.isDarkTheme ? '#2A2E39' : '#E0E3EB';
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    ctx.moveTo(0, headerH);
    ctx.lineTo(snapCanvas.width, headerH);
    ctx.stroke();

    // Render Brand & OHLCV details on header
    ctx.save();
    ctx.font = `bold ${Math.round(13 * dpr)}px sans-serif`;
    ctx.fillStyle = '#2962FF';
    ctx.fillText('CHART INTELLIGENCE', 16 * dpr, 22 * dpr);

    if (activeTab) {
      const sym = state.symbols.find((s) => s.symbolCode === activeTab.symbolCode);
      const title = sym ? sym.customTitle || i18n.t('symbol_' + sym.symbolCode) || sym.symbolCode : activeTab.symbolCode;
      const dec = activeTab.decimals;
      const visibleCount = Math.max(15, Math.min(5000, Math.round(activeTab.visibleCount || 48)));
      const maxOffset = Math.max(0, activeTab.candles.length - 5);
      const offset = Math.max(0, Math.min(maxOffset, Math.round(activeTab.scrollOffset || 0)));
      const endIdx = Math.max(1, activeTab.candles.length - offset);
      const startIdx = Math.max(0, endIdx - visibleCount);
      const visible = activeTab.candles.slice(startIdx, endIdx);
      const c =
        activeTab.hoverIndex !== null && visible[activeTab.hoverIndex]
          ? visible[activeTab.hoverIndex]
          : activeTab.candles[activeTab.candles.length - 1];

      if (c) {
        const isBull = Number(c.close) >= Number(c.open);
        const col = isBull ? '#26A69A' : '#EF5350';
        const diff = Number(c.close) - Number(c.open);
        const pct = Number(c.open) > 0 ? PriceFormatter.formatSignedPct(c.open, c.close) : '+0.00%';

        ctx.font = `bold ${Math.round(11 * dpr)}px monospace`;
        ctx.fillStyle = state.isDarkTheme ? '#D1D4DC' : '#131722';
        let cursorX = 175 * dpr;
        ctx.fillText(`${title} · ${PriceFormatter.displayTimeframeLabel(activeTab.timeframe)}`, cursorX, 22 * dpr);

        ctx.font = `${Math.round(10.5 * dpr)}px monospace`;
        cursorX += ctx.measureText(`${title} · ${PriceFormatter.displayTimeframeLabel(activeTab.timeframe)}`).width + 20 * dpr;
        
        ctx.fillStyle = state.isDarkTheme ? '#787B86' : '#59606B';
        ctx.fillText(`O `, cursorX, 22 * dpr); cursorX += ctx.measureText(`O `).width;
        ctx.fillStyle = col;
        ctx.fillText(`${PriceFormatter.formatPrice(c.open, dec)} `, cursorX, 22 * dpr); cursorX += ctx.measureText(`${PriceFormatter.formatPrice(c.open, dec)} `).width;

        ctx.fillStyle = state.isDarkTheme ? '#787B86' : '#59606B';
        ctx.fillText(`H `, cursorX, 22 * dpr); cursorX += ctx.measureText(`H `).width;
        ctx.fillStyle = '#26A69A';
        ctx.fillText(`${PriceFormatter.formatPrice(c.high, dec)} `, cursorX, 22 * dpr); cursorX += ctx.measureText(`${PriceFormatter.formatPrice(c.high, dec)} `).width;

        ctx.fillStyle = state.isDarkTheme ? '#787B86' : '#59606B';
        ctx.fillText(`L `, cursorX, 22 * dpr); cursorX += ctx.measureText(`L `).width;
        ctx.fillStyle = '#EF5350';
        ctx.fillText(`${PriceFormatter.formatPrice(c.low, dec)} `, cursorX, 22 * dpr); cursorX += ctx.measureText(`${PriceFormatter.formatPrice(c.low, dec)} `).width;

        ctx.fillStyle = state.isDarkTheme ? '#787B86' : '#59606B';
        ctx.fillText(`C `, cursorX, 22 * dpr); cursorX += ctx.measureText(`C `).width;
        ctx.fillStyle = col;
        ctx.fillText(`${PriceFormatter.formatPrice(c.close, dec)} `, cursorX, 22 * dpr); cursorX += ctx.measureText(`${PriceFormatter.formatPrice(c.close, dec)} `).width;

        ctx.fillStyle = col;
        ctx.fillText(`${diff >= 0 ? '+' : ''}${PriceFormatter.formatPrice(diff, dec)} (${pct}) `, cursorX, 22 * dpr); cursorX += ctx.measureText(`${diff >= 0 ? '+' : ''}${PriceFormatter.formatPrice(diff, dec)} (${pct}) `).width;

        ctx.fillStyle = state.isDarkTheme ? '#787B86' : '#59606B';
        ctx.fillText(`Vol `, cursorX, 22 * dpr); cursorX += ctx.measureText(`Vol `).width;
        ctx.fillStyle = state.isDarkTheme ? '#D1D4DC' : '#131722';
        ctx.fillText(`${PriceFormatter.formatVolume(c.volume)}`, cursorX, 22 * dpr);
      }

      // Render active indicator pills on second line of header
      const pal = getIndicatorColorPalette(state.chartPreferences);
      const activePills = [];
      if (activeTab.showSma20) activePills.push({ label: 'SMA 20', color: pal.sma20 });
      if (activeTab.showSma50) activePills.push({ label: 'SMA 50', color: pal.sma50 });
      if (activeTab.showSma200) activePills.push({ label: 'SMA 200', color: pal.sma200 });
      if (activeTab.showEma20) activePills.push({ label: 'EMA 20', color: pal.ema20 });
      if (activeTab.showEma50) activePills.push({ label: 'EMA 50', color: pal.ema50 });
      if (activeTab.showEma200) activePills.push({ label: 'EMA 200', color: pal.ema200 });
      if (activeTab.showMtfEma) activePills.push({ label: 'MTF EMA', color: pal.mtfEma });
      if (activeTab.showBollinger) activePills.push({ label: 'BB', color: pal.bollinger });
      if (activeTab.showKeltner) activePills.push({ label: 'Keltner', color: pal.keltner });
      if (activeTab.showDonchian) activePills.push({ label: 'Donchian', color: pal.donchian });
      if (activeTab.showVwap) activePills.push({ label: 'VWAP', color: pal.vwap });
      if (activeTab.showPivotPoints) {
        const pivTag = String(activeTab.pivotType || 'STANDARD').toUpperCase().slice(0, 3);
        activePills.push({ label: `Pivots (${pivTag})`, color: pal.pivotP });
      }
      if (activeTab.showSrZones) activePills.push({ label: 'S/R Zones', color: '#10B981' });
      if (activeTab.showVolumeProfile) activePills.push({ label: 'VP (POC)', color: pal.vrvpPoc });
      if (activeTab.showSupertrend) activePills.push({ label: 'Supertrend', color: pal.supertrend });
      if (activeTab.showPsar) activePills.push({ label: 'PSAR', color: pal.psar });
      if (activeTab.showIchimoku) activePills.push({ label: 'Ichimoku', color: pal.ichimoku });
      if (activeTab.showOverlayMacd) activePills.push({ label: 'MACD Ovr', color: pal.overlayMacd });
      if (activeTab.showSmcStructure) activePills.push({ label: 'SMC (BOS)', color: pal.smcStructure });
      if (activeTab.showMsbOb) activePills.push({ label: 'MSB & OB', color: pal.msbOb });
      if (activeTab.showFvg) activePills.push({ label: 'FVG', color: pal.fvg });
      if (activeTab.showCandlePatterns) activePills.push({ label: 'Patterns', color: '#F59E0B' });
      if (activeTab.showKillzones) activePills.push({ label: 'Killzones', color: pal.killzones });
      if (activeTab.showRsi14) activePills.push({ label: 'RSI', color: pal.rsi14 });
      if (activeTab.showMacd) activePills.push({ label: 'MACD', color: pal.macd });
      if (activeTab.showAtr14) activePills.push({ label: 'ATR', color: pal.atr14 });
      if (activeTab.showAdx14) activePills.push({ label: 'ADX', color: pal.adx14 });
      if (activeTab.showStoch14) activePills.push({ label: 'Stoch', color: pal.stoch14 });
      if (activeTab.showCci20) activePills.push({ label: 'CCI', color: pal.cci20 });
      if (activeTab.showWillR14) activePills.push({ label: 'Will %R', color: pal.willr14 });
      if (activeTab.showObv) activePills.push({ label: 'OBV', color: pal.obv });
      if (activeTab.showCmf20) activePills.push({ label: 'CMF', color: pal.cmf20 });
      if (activeTab.showRoc12) activePills.push({ label: 'ROC', color: pal.roc12 });
      if (activeTab.showStructuralForecast) {
        activePills.push({
          label: `Forecast (+${activeTab.structuralForecastHorizonBars || state.chartPreferences.structuralForecastHorizonBars || 30})`,
          color: pal.structuralForecastPath || '#8B5CF6',
        });
      }
      if (activeTab.showChronosForecast) {
        activePills.push({
          label: `Chronos-2 Q50 (+${activeTab.chronosHorizonBars || 30})`,
          color: pal.chronosQ50 || '#A855F7',
        });
      }

      if (activePills.length > 0) {
        let pillX = 16 * dpr;
        const pillY = 35 * dpr;
        ctx.font = `bold ${Math.round(9.5 * dpr)}px monospace`;
        for (const pill of activePills) {
          const m = ctx.measureText(pill.label);
          const pW = m.width + 12 * dpr;
          const pH = 15 * dpr;
          ctx.fillStyle = state.isDarkTheme ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
          ctx.fillRect(pillX, pillY, pW, pH);
          ctx.strokeStyle = pill.color;
          ctx.lineWidth = 1 * dpr;
          ctx.strokeRect(pillX, pillY, pW, pH);
          ctx.fillStyle = pill.color;
          ctx.fillText(pill.label, pillX + 6 * dpr, pillY + 11 * dpr);
          pillX += pW + 6 * dpr;
        }
      }
    }
    ctx.restore();

    let copiedToClipboard = false;
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        const blob = await new Promise((res) => snapCanvas.toBlob(res, 'image/png'));
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copiedToClipboard = true;
          showFloatingToast(i18n.t('snapshot_copied_success'));
        }
      } catch (clipErr) {
        console.warn('[Snapshot] Clipboard image failed, will trigger file download:', clipErr);
      }
    }

    if (!copiedToClipboard) {
      const dataUrl = snapCanvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `chart_${activeTab ? activeTab.symbolCode : 'snapshot'}_${activeTab ? activeTab.timeframe : 'm15'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showFloatingToast(i18n.t('snapshot_downloaded_success'));
    }
  } catch (err) {
    console.error('[Snapshot] Error taking chart snapshot:', err);
    showFloatingToast('Snapshot failed');
  }
}

function moveSymbolOrder(symbolCode, direction) {
  const list = state.symbols;
  const idx = list.findIndex((s) => s.symbolCode === symbolCode);
  if (idx < 0) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return;

  const item = list.splice(idx, 1)[0];
  list.splice(targetIdx, 0, item);
  saveSymbolsToStorage();
  if (state.isAuthenticated) {
    uploadWorkspaceSync().catch(() => {});
  }
  renderApp();
}

function reorderSymbolsDragDrop(draggedCode, targetCode) {
  if (!draggedCode || !targetCode || draggedCode === targetCode) return;
  const list = state.symbols;
  const fromIdx = list.findIndex((s) => s.symbolCode === draggedCode);
  const toIdx = list.findIndex((s) => s.symbolCode === targetCode);
  if (fromIdx < 0 || toIdx < 0) return;

  const item = list.splice(fromIdx, 1)[0];
  list.splice(toIdx, 0, item);
  saveSymbolsToStorage();
  if (state.isAuthenticated) {
    uploadWorkspaceSync().catch(() => {});
  }
  renderApp();
}

let currentDraggedSymbol = null;

document.addEventListener('dragstart', (e) => {
  const row = e.target.closest('.tv-wl-row');
  if (row) {
    currentDraggedSymbol = row.getAttribute('data-symbol');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', currentDraggedSymbol);
    row.classList.add('tv-wl-dragging');
  }
});

document.addEventListener('dragover', (e) => {
  const row = e.target.closest('.tv-wl-row');
  if (row && currentDraggedSymbol) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = row.getBoundingClientRect();
    const isBottom = e.clientY > rect.top + rect.height / 2;
    row.classList.toggle('tv-wl-drag-over-bottom', isBottom);
    row.classList.toggle('tv-wl-drag-over-top', !isBottom);
  }
});

document.addEventListener('dragleave', (e) => {
  const row = e.target.closest('.tv-wl-row');
  if (row) {
    row.classList.remove('tv-wl-drag-over-top', 'tv-wl-drag-over-bottom');
  }
});

document.addEventListener('drop', (e) => {
  const row = e.target.closest('.tv-wl-row');
  if (row && currentDraggedSymbol) {
    e.preventDefault();
    const targetSymbol = row.getAttribute('data-symbol');
    row.classList.remove('tv-wl-drag-over-top', 'tv-wl-drag-over-bottom');
    if (targetSymbol && targetSymbol !== currentDraggedSymbol) {
      reorderSymbolsDragDrop(currentDraggedSymbol, targetSymbol);
    }
  }
  currentDraggedSymbol = null;
});

document.addEventListener('dragend', () => {
  document.querySelectorAll('.tv-wl-row').forEach((r) => {
    r.classList.remove('tv-wl-dragging', 'tv-wl-drag-over-top', 'tv-wl-drag-over-bottom');
  });
  currentDraggedSymbol = null;
});

window.addEventListener('resize', () => {
  redrawActiveCanvas();
});

let lastFocusWorkspacePullMs = 0;

async function pullWorkspaceOnFocusIfNeeded() {
  if (!state.isAuthenticated || state.isWorkspaceSyncing) return;
  if (state.activeModal === 'indicators' || state.activeModal === 'object-tree' || state.activeModal === 'strategy-lab' || isFocusPullSuspended()) return;
  const nowMs = Date.now();
  if (nowMs - lastFocusWorkspacePullMs < 4000) return;
  lastFocusWorkspacePullMs = nowMs;
  try {
    const ok = await downloadWorkspaceSync();
    if (ok) {
      ensureInitialTabs(true);
      renderApp();
      redrawActiveCanvas();
    }
  } catch {
    // Non-fatal focus sync check
  }
}

window.addEventListener('focus', () => {
  pullWorkspaceOnFocusIfNeeded();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    pullWorkspaceOnFocusIfNeeded();
  }
});

window.addEventListener('beforeunload', () => {
  try {
    savePreferences(true);
    if (state.isAuthenticated && Number(state.chartPreferences.preferencesUpdatedAtMs || 0) > 0) {
      uploadWorkspaceSync().catch(() => {});
    }
  } catch {
    // Ignore unload errors
  }
});

async function bootstrap() {
  try {
    // Render immediately using built-in fallback dictionary so screen is NEVER blank
    renderApp();
    window.__CI_APP_MOUNTED__ = true;
  } catch (err) {
    console.error('[Chart Intelligence] Initial render failed:', err);
    renderFallbackErrorBoundary(err);
  }

  try {
    await i18n.init();
    renderApp();
  } catch {
    // Non-blocking i18n fallback
  }

  try {
    await syncServerAuthStatus();
    renderApp();
  } catch {
    // Non-blocking auth status fallback
  }

  try {
    await fetchSystemStatus();
    if (state.isAuthenticated) {
      await downloadWorkspaceSync();
      await downloadForecastLedgerSync();
      ensureInitialTabs(true);
    }
    renderApp();
  } catch {
    // Non-blocking status/workspace fallback
  }

  window.__CI_APP_MOUNTED__ = true;

  const requestBackgroundRender = () => {
    // Never replace root.innerHTML while a user has any modal, mobile sheet, or form control open/focused
    if (
      state.activeModal ||
      state.symbolOverviewCode ||
      state.isAddSymbolModalOpen ||
      state.mobileSheet
    ) {
      redrawActiveCanvas();
      return;
    }
    const activeEl = document.activeElement;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'SELECT' ||
        activeEl.tagName === 'TEXTAREA')
    ) {
      redrawActiveCanvas();
      return;
    }
    renderApp();
  };

  if (state.isAuthenticated) {
    syncAllWatchlistSymbols(requestBackgroundRender).catch(() => {});
  }

  if (!countdownIntervalId) {
    countdownIntervalId = setInterval(() => {
      if (state.isAuthenticated) {
        const clockEl = document.getElementById('tv-live-utc-clock');
        if (clockEl) {
          clockEl.textContent = PriceFormatter.formatLiveClock(state.chartPreferences.timezoneMode);
        }
        redrawActiveCanvas();

        const tab = getActiveTab();
        if (tab && !state.isSyncing && PriceFormatter.isMarketOpen(Date.now(), tab.symbolCode)) {
          const nowMs = Date.now();
          const sym = state.symbols.find((s) => s.symbolCode === tab.symbolCode);
          const lastAuto = Number(tab._lastAutoSyncMs || 0);
          const lastFetch = Number((sym && sym.lastSuccessfulFetchMs) || 0);
          const snapOpen = PriceFormatter.snapToSessionOpenUtcMs
            ? PriceFormatter.snapToSessionOpenUtcMs(nowMs, tab.timeframe || 'M15', tab.symbolCode)
            : PriceFormatter.snapToOpenUtcMs(nowMs, tab.timeframe || 'M15');
          const elapsedInBar = nowMs - snapOpen;
          const isIntraday = ['M15', 'M30', 'H1', 'H4'].includes(String(tab.timeframe || 'M15').toUpperCase());
          const nearBarClose = elapsedInBar >= 1500 && elapsedInBar <= 12000 && nowMs - lastAuto >= 15000;
          const periodicRefresh = isIntraday && nowMs - Math.max(lastAuto, lastFetch) >= 60000;
          if (nearBarClose || periodicRefresh) {
            tab._lastAutoSyncMs = nowMs;
            syncSymbolNow(tab.symbolCode, tab.timeframe, requestBackgroundRender, false, true)
              .then(() => requestBackgroundRender())
              .catch(() => {});
          }

          // ENG-02: Non-intrusive 15s read-only forming quote tick polling
          const lastQuotePoll = Number(tab._lastQuotePollMs || 0);
          if (nowMs - lastQuotePoll >= 15000 && (tab.candles || []).length > 0) {
            tab._lastQuotePollMs = nowMs;
            fetchLiveQuote(tab.symbolCode, tab.provider, tab.timeframe)
              .then((q) => {
                if (q && Number.isFinite(Number(q.price))) {
                  tab.liveQuotePrice = Number(q.price);
                  tab.liveQuoteMode = q.mode || 'LIVE_TICK';
                  tab.formingBar = q.forming_bar || null;
                  redrawActiveCanvas();
                }
              })
              .catch(() => {});
          }
        }
      }
    }, 1000);
  }
}

bootstrap().catch((err) => {
  console.error('[Chart Intelligence] Bootstrap unhandled exception:', err);
  renderFallbackErrorBoundary(err);
});

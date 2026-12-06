import { PriceFormatter } from '../algorithms/priceFormatter.js?v=1.47.44';
import { TechnicalIndicators } from '../algorithms/technicalIndicators.js?v=1.47.44';
import { TechnicalAnalysisCore } from '../algorithms/technicalAnalysisCore.js?v=1.47.44';
import { DrawingGeometry } from '../algorithms/drawingGeometry.js?v=1.47.44';
import {
  state,
  getInstrumentSpec,
  getIndicatorColorPalette,
  hexToRgba,
  isChronosForecastMatchingTab,
  isStructuralForecastMatchingTab,
  isPinnedPreviousForecastMatchingTab,
  evaluateOnChartForecastProgress,
  resolveForecastOriginCandleIndex,
} from '../core/store.js?v=1.47.44';

export function computeRightWhitespaceSlots({
  visibleLength = 0,
  visibleCount = 48,
  totalCandles = 0,
  offset = 0,
  forecastHorizonSlots = 0,
  hasRightOverlays = false,
} = {}) {
  const safeVisLen = Math.max(1, Number(visibleLength || 0));
  const safeVisCount = Math.max(12, Number(visibleCount || 48));
  const safeTotal = Math.max(0, Number(totalCandles || 0));
  const safeOffset = Math.max(0, Number(offset || 0));
  const safeForecast = Math.max(0, Number(forecastHorizonSlots || 0));

  let rightMarginSlots = 0;
  if (safeOffset === 0) {
    if (safeForecast > 0) {
      rightMarginSlots = 2;
    } else {
      const ratio = hasRightOverlays ? 0.19 : 0.14;
      const minSlots = hasRightOverlays ? 7 : 5;
      rightMarginSlots = Math.max(minSlots, Math.min(48, Math.round(Math.max(12, safeVisLen) * ratio)));
    }
  }

  const baseSlots = safeVisLen + safeForecast + rightMarginSlots;
  const underfilledSlots =
    safeTotal > 0 && safeTotal < safeVisCount && safeOffset === 0
      ? safeTotal + safeForecast + Math.max(rightMarginSlots, Math.min(12, Math.round(safeVisLen * 0.12)))
      : baseSlots;

  const effectiveSlots = Math.max(baseSlots, Math.min(safeVisCount + safeForecast + rightMarginSlots, underfilledSlots));
  return { rightMarginSlots, effectiveSlots };
}

function rectsOverlap(a, b, pad = 2) {
  if (!a || !b) return false;
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

export function selectMsbHudPlacement({
  chartW,
  chartH,
  topPad = 16,
  cardW = 164,
  cardH = 88,
  visible = [],
  idxToX = (i) => i,
  priceToY = () => topPad,
  bodyW = 6,
  rightLabelLaneW = 10,
  estVolBadgeRect = null,
  hasBottomLeftPill = false,
  hasVolumeProfile = false,
  vrvpMaxW = 0,
} = {}) {
  const safeW = Math.min(cardW, Math.max(120, chartW - 16));
  const safeH = Math.min(cardH, Math.max(64, chartH - 16));
  const rightInset = Math.max(10, rightLabelLaneW + 6);
  const maxRightX = Math.max(8, chartW - safeW - rightInset);
  const fallbackRightX = Math.max(8, chartW - safeW - 10);
  const rightX = maxRightX >= 10 ? maxRightX : fallbackRightX;
  const estTopShift =
    estVolBadgeRect && rightX + safeW + 6 > estVolBadgeRect.x
      ? estVolBadgeRect.y + estVolBadgeRect.h + 6
      : topPad + 8;

  const candidates = [
    { corner: 'top-right', x: rightX, y: Math.min(topPad + chartH - safeH - 8, estTopShift), w: safeW, h: safeH },
    { corner: 'bottom-right', x: rightX, y: Math.max(topPad + 8, topPad + chartH - safeH - 8), w: safeW, h: safeH },
    { corner: 'top-left', x: 10, y: topPad + 8, w: safeW, h: safeH },
    {
      corner: 'bottom-left',
      x: 10,
      y: Math.max(topPad + 8, topPad + chartH - safeH - (hasBottomLeftPill ? 32 : 8)),
      w: safeW,
      h: safeH,
    },
  ];

  const halfBody = Math.max(2, bodyW * 0.65);
  const latestStartIdx = Math.max(0, visible.length - 10);
  const rightLaneRect =
    rightLabelLaneW > 10 ? { x: chartW - rightLabelLaneW, y: topPad, w: rightLabelLaneW, h: chartH } : null;
  const vrvpRect =
    hasVolumeProfile && vrvpMaxW > 0
      ? { x: chartW - vrvpMaxW - 2, y: topPad + chartH * 0.12, w: vrvpMaxW + 2, h: chartH * 0.76 }
      : null;

  let best = candidates[0];
  let bestScore = Infinity;

  for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
    const rect = candidates[cIdx];
    let score = cIdx * 0.1; // Slight deterministic preference for Top-Right -> Bottom-Right -> Top-Left -> Bottom-Left

    for (let i = 0; i < visible.length; i++) {
      const c = visible[i];
      const cx = idxToX(i);
      const yHi = priceToY(Number(c.high));
      const yLo = priceToY(Number(c.low));
      const cRect = {
        x: cx - halfBody,
        y: Math.min(yHi, yLo) - 4,
        w: halfBody * 2,
        h: Math.max(6, Math.abs(yLo - yHi) + 8),
      };
      if (rectsOverlap(rect, cRect, 3)) {
        score += i >= latestStartIdx ? 180 : 100;
      }
    }

    if (estVolBadgeRect && rectsOverlap(rect, estVolBadgeRect, 4)) {
      score += 240;
    }
    if (rightLaneRect && rectsOverlap(rect, rightLaneRect, 2)) {
      score += 220;
    }
    if (vrvpRect && rectsOverlap(rect, vrvpRect, 2)) {
      score += 35;
    }

    if (score < bestScore) {
      bestScore = score;
      best = rect;
    }
  }

  return best;
}

function computeCandleCountdownLabel(lastOpenEpochSec, tf, symbolCode = 'XAUUSD') {
  if (!lastOpenEpochSec) return '';
  const nowMs = Date.now();
  if (!PriceFormatter.isMarketOpen(nowMs, symbolCode)) {
    return 'Closed';
  }
  const normTf = String(tf || 'M15').toUpperCase();
  const nextCloseMs = PriceFormatter.getSessionBucketBounds
    ? PriceFormatter.getSessionBucketBounds(nowMs, normTf, symbolCode).closeMs
    : PriceFormatter.snapToOpenUtcMs(nowMs, normTf) + PriceFormatter.stepMilliseconds(normTf);
  const remainSec = Math.max(0, Math.floor((nextCloseMs - nowMs) / 1000));
  const hrs = Math.floor(remainSec / 3600);
  const mins = Math.floor((remainSec % 3600) / 60);
  const secs = remainSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return `${days}d ${pad(remHrs)}h`;
  }
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

function drawSeriesLine(ctx, series, startIdx, visibleLen, idxToX, priceToY, color, lineWidth = 1.6, dashed = false) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  let started = false;
  for (let idx = 0; idx < visibleLen; idx++) {
    const val = series[startIdx + idx];
    if (val !== null && val !== undefined && Number.isFinite(val)) {
      const x = idxToX(idx);
      const y = priceToY(val);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
  }
  if (started) ctx.stroke();
  ctx.restore();
}

function getOrComputeIndicatorCache(tab, candles, bbPeriod, bbStdDev) {
  const n = candles.length;
  const firstBar = n > 0 ? candles[0] : null;
  const lastBar = n > 0 ? candles[n - 1] : null;
  const firstMs = firstBar ? Number(firstBar.open_time_utc_ms || firstBar.openTimeSec || 0) : 0;
  const lastMs = lastBar ? Number(lastBar.open_time_utc_ms || lastBar.openTimeSec || 0) : 0;
  const lastClose = lastBar ? Number(lastBar.close || 0) : 0;
  const tf = String(tab.timeframe || 'M15').toUpperCase();
  const symCode = String(tab.symbolCode || 'XAUUSD').toUpperCase();
  const prov = String(tab.provider || 'tvdatafeed');
  const pivType = String(tab.pivotType || 'STANDARD').toUpperCase();
  const msbZNum = Math.max(
    0.0,
    Math.min(3.0, Number(tab.msbZScoreThreshold ?? state.chartPreferences.msbZScoreThreshold ?? 0.5))
  );
  const cacheKey = `${n}_${firstMs}_${lastMs}_${lastClose}_${bbPeriod}_${bbStdDev}_${tf}_${symCode}_${prov}_${pivType}_${msbZNum.toFixed(2)}`;

  if (!tab._indCache || tab._indCache.key !== cacheKey) {
    tab._indCache = {
      key: cacheKey,
      sma20: null,
      sma50: null,
      sma200: null,
      ema20: null,
      ema50: null,
      ema200: null,
      bollinger: null,
      vwap: null,
      supertrend: null,
      psar: null,
      ichimoku: null,
      keltner: null,
      donchian: null,
      mtfEma: null,
      macd: null,
      macdLine: null,
      sigLine: null,
      rsi14: null,
      atr14: null,
      adx14: null,
      stoch14: null,
      cci20: null,
      willR14: null,
      obv: null,
      cmf20: null,
      roc12: null,
      smc: null,
      msbOb: null,
      pivots: null,
      vpKey: null,
      vp: null,
    };
  }
  const cache = tab._indCache;
  return {
    getSma20: () => (cache.sma20 || (cache.sma20 = TechnicalIndicators.computeSma(candles, 20))),
    getSma50: () => (cache.sma50 || (cache.sma50 = TechnicalIndicators.computeSma(candles, 50))),
    getSma200: () => {
      if (!cache.sma200) {
        cache.sma200 = candles.length >= 200 ? TechnicalIndicators.computeSma(candles, 200) : [];
      }
      return cache.sma200;
    },
    getEma20: () => (cache.ema20 || (cache.ema20 = TechnicalIndicators.computeEma(candles, 20))),
    getEma50: () => (cache.ema50 || (cache.ema50 = TechnicalIndicators.computeEma(candles, 50))),
    getEma200: () => {
      if (!cache.ema200) {
        cache.ema200 = candles.length >= 200 ? TechnicalIndicators.computeEma(candles, 200) : [];
      }
      return cache.ema200;
    },
    getBollinger: () =>
      cache.bollinger ||
      (cache.bollinger = TechnicalIndicators.computeBollingerBands(candles, bbPeriod, bbStdDev)),
    getVwap: () =>
      cache.vwap ||
      (cache.vwap = TechnicalIndicators.computeVwap(candles, tf, symCode)),
    getSupertrend: () =>
      cache.supertrend || (cache.supertrend = TechnicalIndicators.computeSupertrend(candles, 10, 3.0)),
    getPsar: () =>
      cache.psar || (cache.psar = TechnicalIndicators.computeParabolicSar(candles, 0.02, 0.20)),
    getIchimoku: () =>
      cache.ichimoku || (cache.ichimoku = TechnicalIndicators.computeIchimoku(candles, 9, 26, 52, 26)),
    getKeltner: () =>
      cache.keltner || (cache.keltner = TechnicalIndicators.computeKeltnerChannels(candles, 20, 10, 2.0)),
    getDonchian: () =>
      cache.donchian || (cache.donchian = TechnicalIndicators.computeDonchianChannels(candles, 20)),
    getMtfEma: () =>
      cache.mtfEma || (cache.mtfEma = TechnicalIndicators.computeMtfEma(candles, tf, 20, symCode)),
    getMacd: () => {
      if (!cache.macd) {
        cache.macd = TechnicalIndicators.computeMacd(candles, 12, 26, 9);
        cache.macdLine = cache.macd.map((x) => (x ? x.macd : null));
        cache.sigLine = cache.macd.map((x) => (x ? x.signal : null));
      }
      return cache;
    },
    getRsi14: () => (cache.rsi14 || (cache.rsi14 = TechnicalIndicators.computeRsi(candles, 14))),
    getAtr14: () => (cache.atr14 || (cache.atr14 = TechnicalIndicators.computeAtr(candles, 14))),
    getAdx14: () => (cache.adx14 || (cache.adx14 = TechnicalIndicators.computeAdxDmi(candles, 14))),
    getStoch14: () => (cache.stoch14 || (cache.stoch14 = TechnicalIndicators.computeStochastic(candles, 14, 3, 3))),
    getCci20: () => (cache.cci20 || (cache.cci20 = TechnicalIndicators.computeCci(candles, 20))),
    getWillR14: () => (cache.willR14 || (cache.willR14 = TechnicalIndicators.computeWilliamsR(candles, 14))),
    getObv: () => (cache.obv || (cache.obv = TechnicalIndicators.computeObv(candles))),
    getCmf20: () => (cache.cmf20 || (cache.cmf20 = TechnicalIndicators.computeCmf(candles, 20))),
    getRoc12: () => (cache.roc12 || (cache.roc12 = TechnicalIndicators.computeRoc(candles, 12))),
    getSmc: () =>
      cache.smc || (cache.smc = TechnicalIndicators.detectMarketStructureSmc(candles, 3)),
    getMsbOb: () =>
      cache.msbOb ||
      (cache.msbOb = TechnicalIndicators.computeMsbObToolkit(candles, {
        zScoreThreshold: msbZNum,
        timeframe: tf,
      })),
    getPivotPoints: () =>
      cache.pivots || (cache.pivots = TechnicalIndicators.computePivotPoints(candles, tf, symCode, pivType)),
    getSrZones: () =>
      cache.srZones || (cache.srZones = TechnicalAnalysisCore.detectSupportResistanceZones(candles)),
    getCandlePatterns: () =>
      cache.candlePatterns || (cache.candlePatterns = TechnicalAnalysisCore.detectCandlestickPatterns(candles)),
    getVolumeProfile: (visible, startIdx, endIdx) => {
      const spec = getInstrumentSpec(symCode, prov);
      const vKey = `${startIdx}_${endIdx}_${spec.volumeType}`;
      if (cache.vpKey !== vKey || !cache.vp) {
        cache.vpKey = vKey;
        cache.vp = TechnicalIndicators.computeVolumeProfile(visible, 24, 0.70, spec.volumeType);
      }
      return cache.vp;
    },
  };
}

export function renderCandlestickCanvas(canvas, tab, i18n) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.scale(dpr, dpr);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const w = rect.width;
  const h = rect.height;
  const isDark = state.isDarkTheme;
  const prefs = state.chartPreferences;
  const tzMode = prefs.timezoneMode === 'LOCAL' ? 'LOCAL' : 'UTC';
  const isLog = Boolean(tab.isLogScale ?? prefs.isLogScale);

  const bgColor = isDark ? '#131722' : '#FFFFFF';
  const gridColor = isDark ? 'rgba(42, 46, 57, 0.55)' : 'rgba(224, 227, 235, 0.9)';
  const axisBgColor = isDark ? '#1E222D' : '#F8FAFC';
  const textColor = isDark ? '#9598A1' : '#475569';
  const majorTickColor = isDark ? '#D1D4DC' : '#0F172A';
  const bullColor = prefs.bullColor || '#26A69A';
  const bearColor = prefs.bearColor || '#EF5350';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  const candles = tab.candles || [];
  if (candles.length === 0) {
    const sym = (state.symbols || []).find((s) => s.symbolCode === tab.symbolCode);
    const providerStatus = tab.providerStatus || (sym && sym.providerStatus) || '';
    let msgKey = 'chart_state_empty';
    let accentColor = textColor;
    if (sym && sym.isSyncing) {
      msgKey = 'chart_state_loading';
      accentColor = '#F59E0B';
    } else if (providerStatus === 'API_KEY_REQUIRED') {
      msgKey = 'chart_state_api_key_required';
      accentColor = '#F59E0B';
    } else if (sym && sym.syncError) {
      msgKey = 'chart_state_error';
      accentColor = bearColor;
    }
    const label = i18n && typeof i18n.t === 'function' ? i18n.t(msgKey) : msgKey;
    ctx.save();
    ctx.fillStyle = accentColor;
    ctx.font = '600 13px "Vazirmatn", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2, Math.max(200, w - 48));
    ctx.restore();
    return;
  }

  const rightAxisW = 78;
  const bottomAxisH = 26;
  let topPad = 16;
  if (typeof canvas?.parentElement?.querySelector === 'function') {
    const ohlcOverlay = canvas.parentElement.querySelector('.tv-ohlc-overlay');
    const ohlcRect = ohlcOverlay?.getBoundingClientRect?.();
    if (ohlcRect && ohlcRect.height > 0) {
      topPad = Math.min(Math.round(h * 0.28), Math.max(16, Math.round(ohlcRect.height + 14)));
    }
  }
  const totalChartH = Math.max(120, h - topPad - bottomAxisH);

  // Active sub-panes below main Price Pane
  const showVol = tab.showVolume !== false;
  const activeOscillators = [];
  if (tab.showRsi14) activeOscillators.push('RSI');
  if (tab.showMacd) activeOscillators.push('MACD');
  if (tab.showAtr14) activeOscillators.push('ATR');
  if (tab.showAdx14) activeOscillators.push('ADX');
  if (tab.showStoch14) activeOscillators.push('STOCH');
  if (tab.showCci20) activeOscillators.push('CCI');
  if (tab.showWillR14) activeOscillators.push('WILLR');
  if (tab.showObv) activeOscillators.push('OBV');
  if (tab.showCmf20) activeOscillators.push('CMF');
  if (tab.showRoc12) activeOscillators.push('ROC');

  const oscCount = activeOscillators.length;
  const rawVolRatio = Math.max(0.10, Math.min(0.30, Number(tab.volumePaneRatio || 0.18)));
  const volRatio = showVol ? (oscCount > 0 ? Math.min(0.12, rawVolRatio) : rawVolRatio) : 0;
  const maxOscTotalRatio = Math.max(0, 0.56 - volRatio);
  const idealEachOscRatio = oscCount === 1 ? 0.18 : oscCount === 2 ? 0.15 : oscCount === 3 ? 0.13 : 0.11;
  const eachOscRatio = oscCount > 0 ? Math.min(idealEachOscRatio, maxOscTotalRatio / oscCount) : 0;
  const totalOscH = totalChartH * (eachOscRatio * oscCount);
  const volPaneH = showVol ? totalChartH * volRatio : 0;
  const pricePaneH = Math.max(80, totalChartH - volPaneH - totalOscH);

  const chartW = Math.max(120, w - rightAxisW);
  const chartH = pricePaneH;
  const volTopY = topPad + pricePaneH;

  const visibleCount = Math.max(12, Math.min(5000, Math.round(tab.visibleCount || 48)));
  const maxOffset = Math.max(0, candles.length - Math.min(candles.length, visibleCount));
  const offset = Math.max(0, Math.min(maxOffset, Math.round(tab.scrollOffset || 0)));

  const endIdx = Math.max(1, candles.length - offset);
  const startIdx = Math.max(0, endIdx - visibleCount);
  const visible = candles.slice(startIdx, endIdx);
  if (visible.length === 0) return;

  const bbPeriod = Math.max(5, Math.min(200, Number(prefs.bollingerPeriod || 20)));
  const bbStdDev = Math.max(0.5, Math.min(5.0, Number(prefs.bollingerStdDev || 2.0)));
  const indCache = getOrComputeIndicatorCache(tab, candles, bbPeriod, bbStdDev);

  let rawMin = Infinity;
  let rawMax = -Infinity;
  let highCandleIdx = 0;
  let lowCandleIdx = 0;

  for (let i = 0; i < visible.length; i++) {
    const c = visible[i];
    const lo = Number(c.low);
    const hi = Number(c.high);
    if (lo < rawMin) {
      rawMin = lo;
      lowCandleIdx = i;
    }
    if (hi > rawMax) {
      rawMax = hi;
      highCandleIdx = i;
    }
  }
  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax)) return;

  // Active Forecast validation (Native JS Structural Forecast prioritized; Chronos-2 preserved inactive)
  const hasValidStructuralForecast =
    Boolean(tab.showStructuralForecast) && isStructuralForecastMatchingTab(tab, tab.structuralForecast);
  const isNativeModelAdapter = tab.structuralForecast?.engine?.engine_id === 'native_model_adapter';
  const selectedStructuralModel = String(tab.structuralForecastModel || 'structural_wave_js');
  const isHistoricalAnalogSelected = !isNativeModelAdapter && selectedStructuralModel === 'empirical_analogs';
  const selectedAnalogPath = isHistoricalAnalogSelected
    ? (tab.structuralForecast?.model_paths || []).find(
        (path) => path.model_id === 'empirical_analogs' && Array.isArray(path.points) && path.points.length > 0
      )
    : null;
  const structuralPoints = hasValidStructuralForecast
    ? (isHistoricalAnalogSelected
        ? (selectedAnalogPath?.points || []).map((point) => ({
            step: Number(point.step),
            q50_median: Number(point.price),
            q25: Number(point.price),
            q75: Number(point.price),
          }))
        : tab.structuralForecast.forecast)
    : [];
  const showForecastBand = !isHistoricalAnalogSelected && tab.showForecastBand !== false;

  const hasValidChronosForecast =
    !tab.showStructuralForecast &&
    Boolean(tab.showChronosForecast) &&
    isChronosForecastMatchingTab(tab, tab.chronosForecast);
  const chronosPoints = hasValidChronosForecast ? tab.chronosForecast.forecast : [];
  const showChronosBand = tab.showChronosBand !== false;

  const resolveForecastOriginGlobalIdx = (payload) => {
    const originOpenMs = Number(payload?.series?.origin_open_time_utc_ms || 0);
    if (!(originOpenMs > 0)) return -1;
    const { originIdx } = resolveForecastOriginCandleIndex(
      candles,
      originOpenMs,
      tab.timeframe || 'M15',
      tab.symbolCode || 'XAUUSD',
      Boolean(payload?.isLedgerSnapshotReplay)
    );
    return originIdx;
  };

  const activeForecastPoints = hasValidStructuralForecast ? structuralPoints : chronosPoints;
  const hasAnyValidForecast =
    (hasValidStructuralForecast && structuralPoints.length > 0) ||
    (hasValidChronosForecast && chronosPoints.length > 0);
  const activeHorizonCount = hasValidStructuralForecast
    ? structuralPoints.length
    : hasValidChronosForecast
      ? chronosPoints.length
      : 0;
  const activeGlobalOriginIdx = hasValidStructuralForecast
    ? resolveForecastOriginGlobalIdx(tab.structuralForecast)
    : hasValidChronosForecast
      ? resolveForecastOriginGlobalIdx(tab.chronosForecast)
      : -1;
  const activeForecastProgress = hasValidStructuralForecast
    ? evaluateOnChartForecastProgress(candles, tab.structuralForecast, tab.timeframe, tab.symbolCode)
    : null;
  const pinnedPreviousForecasts = (Array.isArray(tab.pinnedPreviousForecasts) ? tab.pinnedPreviousForecasts : []).filter(
    (item) => isPinnedPreviousForecastMatchingTab(tab, item)
  );
  const pinnedProgressList = pinnedPreviousForecasts.map((pf) => ({
    payload: pf,
    originGlobalIdx: resolveForecastOriginGlobalIdx(pf),
    progress: evaluateOnChartForecastProgress(candles, pf, tab.timeframe, tab.symbolCode),
  }));

  const activeFutureBeyondCandles =
    hasAnyValidForecast && activeGlobalOriginIdx >= 0
      ? Math.max(0, activeGlobalOriginIdx + activeHorizonCount - (candles.length - 1))
      : hasAnyValidForecast
        ? activeHorizonCount
        : 0;
  let maxPinnedFutureBeyondCandles = 0;
  for (const item of pinnedProgressList) {
    if (item.originGlobalIdx >= 0 && Array.isArray(item.payload.forecast)) {
      const pFuture = Math.max(0, item.originGlobalIdx + item.payload.forecast.length - (candles.length - 1));
      if (pFuture > maxPinnedFutureBeyondCandles) maxPinnedFutureBeyondCandles = pFuture;
    }
  }
  const totalFutureBeyondCandles = Math.max(activeFutureBeyondCandles, maxPinnedFutureBeyondCandles);

  const forecastHorizonSlots =
    offset === 0 && totalFutureBeyondCandles > 0
      ? Math.max(1, Math.min(120, totalFutureBeyondCandles))
      : 0;

  const isForecastOverlappingViewport =
    offset === 0 ||
    (activeGlobalOriginIdx >= 0 &&
      activeGlobalOriginIdx <= endIdx &&
      activeGlobalOriginIdx + activeHorizonCount >= startIdx);

  if (hasValidStructuralForecast && isForecastOverlappingViewport) {
    for (const modelPath of (tab.structuralForecast.model_paths || []).filter((path) =>
      path.model_id === (isHistoricalAnalogSelected ? 'empirical_analogs' : selectedStructuralModel)
    )) {
      for (const point of (modelPath.points || [])) {
        const price = Number(point.price);
        if (Number.isFinite(price) && price > 0) {
          rawMin = Math.min(rawMin, price);
          rawMax = Math.max(rawMax, price);
        }
      }
    }
  }

  const resolvedAdapterModelId = isNativeModelAdapter
    ? String(tab.structuralForecast?.model?.id || tab.structuralForecast?.engine?.params?.model_id || selectedStructuralModel)
    : selectedStructuralModel;
  const storedCompareIds = state.chartPreferences?.forecastCompareModelIds;
  const compareTrajectories = hasValidStructuralForecast && isNativeModelAdapter
    ? (tab.structuralForecast.comparisonTrajectories || [])
        .filter((item) => item.modelId !== selectedStructuralModel && item.modelId !== resolvedAdapterModelId && Array.isArray(item.points) &&
          item.points.length === structuralPoints.length &&
          (!Array.isArray(storedCompareIds) || storedCompareIds.includes(item.modelId)))
        .sort((a, b) => a.modelId.localeCompare(b.modelId))
    : [];

  if (hasValidStructuralForecast && isForecastOverlappingViewport) {
    for (const trajectory of compareTrajectories) {
      for (const point of trajectory.points) {
        const price = Number(point.q50_median);
        if (Number.isFinite(price) && price > 0) {
          rawMin = Math.min(rawMin, price);
          rawMax = Math.max(rawMax, price);
        }
      }
    }
  }

  if ((hasValidStructuralForecast || hasValidChronosForecast) && isForecastOverlappingViewport) {
    const includeBand = hasValidStructuralForecast ? showForecastBand : showChronosBand;
    for (let i = 0; i < activeForecastPoints.length; i++) {
      const fp = activeForecastPoints[i];
      const q50 = Number(fp.q50_median);
      if (Number.isFinite(q50) && q50 > 0) {
        if (q50 < rawMin) rawMin = q50;
        if (q50 > rawMax) rawMax = q50;
      }
      if (includeBand) {
        for (const qVal of [fp.q10, fp.q25, fp.q75, fp.q90]) {
          const qn = Number(qVal);
          if (Number.isFinite(qn) && qn > 0) {
            if (qn < rawMin) rawMin = qn;
            if (qn > rawMax) rawMax = qn;
          }
        }
      }
    }
  }

  if (pinnedProgressList.length > 0 && isForecastOverlappingViewport) {
    for (const item of pinnedProgressList) {
      for (const fp of item.payload.forecast || []) {
        const q50 = Number(fp.q50_median);
        if (Number.isFinite(q50) && q50 > 0) {
          if (q50 < rawMin) rawMin = q50;
          if (q50 > rawMax) rawMax = q50;
        }
      }
    }
  }

  const isAutoY = tab.isAutoScaleY !== false;
  const scaleFactor = isAutoY ? 1.0 : Math.max(0.25, Math.min(4.0, Number(tab.priceScaleFactor || 1.0)));
  const baseRange = Math.max(rawMax - rawMin, 0.0001);
  const midPrice = (rawMax + rawMin) / 2.0 + (isAutoY ? 0 : Number(tab.verticalPriceOffset || 0.0));
  const halfRange = (baseRange * scaleFactor) / 2.0;
  const pad = halfRange * 0.16;
  const minP = Math.max(isLog ? 0.000001 : -Infinity, midPrice - halfRange - pad);
  const maxP = midPrice + halfRange + pad;

  const toScaleVal = (p) => (isLog ? Math.log(Math.max(Number(p), 0.000001)) : Number(p));
  const fromScaleVal = (s) => (isLog ? Math.exp(s) : s);

  const minS = toScaleVal(minP);
  const maxS = toScaleVal(maxP);
  const scaleSpan = Math.max(maxS - minS, 1e-9);

  const priceToY = (p) => topPad + chartH * (1 - (toScaleVal(p) - minS) / scaleSpan);
  const yToPrice = (y) => {
    const ratio = 1 - (y - topPad) / Math.max(1, chartH);
    return fromScaleVal(minS + ratio * scaleSpan);
  };

  // Axis panel backgrounds
  ctx.fillStyle = axisBgColor;
  ctx.fillRect(chartW, 0, rightAxisW, h);
  ctx.fillRect(0, topPad + totalChartH, w, bottomAxisH);

  // Right & Bottom Axis borders
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(chartW, 0);
  ctx.lineTo(chartW, h);
  ctx.moveTo(0, topPad + totalChartH);
  ctx.lineTo(w, topPad + totalChartH);
  ctx.stroke();

  // Horizontal Price Grid + Institutional Round Y-Axis Price Labels (Heckbert Nice Numbers)
  const targetTicks = Math.max(4, Math.min(8, Math.floor(chartH / 48)));
  const { ticks: niceTicks, step: niceStep } = PriceFormatter.computeNicePriceTicks(
    minP,
    maxP,
    targetTicks
  );
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';

  for (const priceVal of niceTicks) {
    const y = priceToY(priceVal);
    if (y < topPad + 6 || y > topPad + chartH - 6) continue;

    ctx.strokeStyle = gridColor;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(chartW, y);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.fillText(
      PriceFormatter.formatAxisRoundPrice(priceVal, tab.decimals, niceStep),
      chartW + 6,
      y + 4
    );
  }

  const hasRightLevelQueue = Boolean(
    (tab.showVolumeProfile && visible.length >= 5) ||
    (tab.showPivotPoints && candles.length >= 2) ||
    (tab.showSrZones && candles.length >= 10) ||
    (tab.showStrategySignal &&
      tab.activeStrategySignal &&
      tab.activeStrategySignal.status === 'valid' &&
      Number(tab.activeStrategySignal.risk_reward?.net_rr || 0) >= 2.0)
  );
  const hasRightOverlays = hasRightLevelQueue || Boolean(tab.showMsbOb && candles.length >= 15);
  const rightEdgeLaneW = hasRightLevelQueue ? Math.min(94, Math.round(chartW * 0.24)) : 10;

  const { rightMarginSlots, effectiveSlots } = computeRightWhitespaceSlots({
    visibleLength: visible.length,
    visibleCount,
    totalCandles: candles.length,
    offset,
    forecastHorizonSlots,
    hasRightOverlays,
  });
  const slotW = chartW / Math.max(1, effectiveSlots);
  const bodyW = Math.max(1.0, Math.min(20, slotW * 0.68));
  const idxToX = (idx) => (idx + 0.5) * slotW;
  const candlesPlotW = Math.min(chartW, visible.length * slotW);
  const axisPlotW = Math.min(chartW, (visible.length + forecastHorizonSlots) * slotW);
  const pastRightLimitX = chartW;

  // Build X-axis time items including future Chronos-2 forecast slots when active at right edge
  const stepMsAxis = PriceFormatter.stepMilliseconds(tab.timeframe || 'M15');
  const lastVisBar = visible[visible.length - 1];
  const lastVisOpenMs = Number(
    lastVisBar?.open_time_utc_ms || (lastVisBar?.openTimeSec ? lastVisBar.openTimeSec * 1000 : 0)
  );
  const timeAxisItems =
    forecastHorizonSlots > 0 && lastVisOpenMs > 0
      ? [
          ...visible,
          ...Array.from({ length: forecastHorizonSlots }, (_, k) => {
            const futureStepIdx =
              activeGlobalOriginIdx >= 0 ? candles.length + k - activeGlobalOriginIdx - 1 : k;
            const sPt =
              hasValidStructuralForecast && futureStepIdx >= 0 ? structuralPoints[futureStepIdx] : null;
            const cPt =
              hasValidChronosForecast && futureStepIdx >= 0 ? chronosPoints[futureStepIdx] : null;
            return {
              open_time_utc_ms: sPt?.open_time_utc_ms
                ? Number(sPt.open_time_utc_ms)
                : cPt?.target_open_time_utc_ms
                  ? Number(cPt.target_open_time_utc_ms)
                  : lastVisOpenMs + (k + 1) * stepMsAxis,
            };
          }),
        ]
      : visible;

  // Vertical Time Grid + Smart Calendar-Aligned X-Axis Labels
  const smartTicks = PriceFormatter.computeSmartTimeAxisTicks(timeAxisItems, axisPlotW, tab.timeframe, tzMode);
  for (const tick of smartTicks) {
    const x = idxToX(tick.index);
    ctx.strokeStyle = gridColor;
    ctx.beginPath();
    ctx.moveTo(x, topPad);
    ctx.lineTo(x, topPad + totalChartH);
    ctx.stroke();

    ctx.font = tick.isMajor
      ? 'bold 11px "JetBrains Mono", monospace'
      : '11px "JetBrains Mono", monospace';
    const lblW = ctx.measureText(tick.text).width;
    const lblX = Math.max(6, Math.min(pastRightLimitX - lblW - 4, x - lblW / 2));
    ctx.fillStyle = tick.isMajor ? majorTickColor : textColor;
    ctx.fillText(tick.text, lblX, topPad + totalChartH + 17);
  }

  // Data Boundary Marker when scrolled to beginning of loaded history (placed at bottom-left of price pane to avoid OHLC overlay collision)
  if (startIdx === 0 && visible.length > 0 && candles.length > 0) {
    const firstX = idxToX(0);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
    ctx.beginPath();
    ctx.moveTo(firstX, topPad);
    ctx.lineTo(firstX, topPad + totalChartH);
    ctx.stroke();
    ctx.restore();

    const boundaryText = `${i18n ? i18n.t('chart_data_boundary') : 'Start of loaded history'} (${tab.timeframe || 'M15'})`;
    ctx.font = '600 10px "JetBrains Mono", sans-serif';
    const bTextW = ctx.measureText(boundaryText).width + 14;
    const bx = Math.max(8, Math.min(chartW - bTextW - 8, firstX + 6));
    const by = topPad + chartH - 24;
    ctx.fillStyle = isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.18)';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(bx, by, bTextW, 18, 4);
    } else {
      ctx.rect(bx, by, bTextW, 18);
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillText(boundaryText, bx + 7, by + 12.5);
  }

  // Clip main Price Pane for price overlays & candles
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, topPad, chartW, chartH);
  ctx.clip();

  const indPal = getIndicatorColorPalette(prefs);
  const rightLevelLabels = [];
  const queueRightLevelLabel = (y, text, color) => {
    if (!Number.isFinite(y) || y < topPad + 8 || y > topPad + chartH - 8) return;
    rightLevelLabels.push({ y, text, color });
  };

  // 0. Session Killzones Background Highlight (Intraday TFs only)
  const tfUpper = String(tab.timeframe || 'M15').toUpperCase();
  if (tab.showKillzones && !['D1', 'W1'].includes(tfUpper)) {
    visible.forEach((c, idx) => {
      const ms = Number(c.open_time_utc_ms || (c.openTimeSec ? c.openTimeSec * 1000 : 0));
      if (!ms) return;
      const utcHour = new Date(ms).getUTCHours();
      const kz = TechnicalIndicators.classifyKillzoneUtcHour(utcHour);
      if (!kz) return;
      const fill =
        kz === 'OVERLAP'
          ? hexToRgba(indPal.killzones, 0.11)
          : kz === 'LONDON'
            ? hexToRgba(indPal.maBase, 0.065)
            : kz === 'NEW_YORK'
              ? hexToRgba(indPal.levelsBase, 0.065)
              : hexToRgba(indPal.trendBase, 0.055);
      ctx.fillStyle = fill;
      ctx.fillRect(idx * slotW, topPad, slotW + 0.5, chartH);
    });
  }

  // 1. Session / Visible Range Volume Profile (VRVP — POC / VAH / VAL)
  let estVolBadgeReservedBottom = 0;
  let estVolBadgeReservedTop = 0;
  let estVolBadgeRect = null;
  let vrvpMaxProfileW = 0;
  if (tab.showVolumeProfile && visible.length >= 5) {
    const vp = indCache.getVolumeProfile(visible, startIdx, endIdx);
    if (vp && Array.isArray(vp.bins)) {
      const maxProfileW = Math.min(130, chartW * 0.22);
      vrvpMaxProfileW = maxProfileW;
      const barAlphaScale = 1.0;
      for (const bin of vp.bins) {
        const yTop = priceToY(bin.high);
        const yBot = priceToY(bin.low);
        const barH = Math.max(1.5, Math.abs(yBot - yTop) - 1);
        const totalW = bin.normWidth * maxProfileW;
        if (totalW < 1) continue;
        const bullRatio = bin.totalVol > 0 ? bin.bullVol / bin.totalVol : 0.5;
        const bullW = totalW * bullRatio;
        const bearW = totalW - bullW;
        const rightX = chartW - 2;

        ctx.fillStyle = bin.isPoc
          ? hexToRgba(indPal.vrvpPoc, 0.42 * barAlphaScale)
          : bin.inValueArea
            ? `rgba(38, 166, 154, ${(0.24 * barAlphaScale).toFixed(2)})`
            : `rgba(148, 163, 184, ${(0.14 * barAlphaScale).toFixed(2)})`;
        ctx.fillRect(rightX - totalW, Math.min(yTop, yBot), bullW, barH);

        ctx.fillStyle = bin.isPoc
          ? hexToRgba(indPal.vrvpPoc, 0.54 * barAlphaScale)
          : bin.inValueArea
            ? `rgba(239, 83, 80, ${(0.24 * barAlphaScale).toFixed(2)})`
            : `rgba(148, 163, 184, ${(0.18 * barAlphaScale).toFixed(2)})`;
        ctx.fillRect(rightX - bearW, Math.min(yTop, yBot), bearW, barH);
      }

      // VAH & VAL dashed lines
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = hexToRgba(indPal.vrvpVa, 0.78);
      ctx.lineWidth = 1.1;
      const vahY = priceToY(vp.vahPrice);
      const valY = priceToY(vp.valPrice);
      ctx.beginPath();
      ctx.moveTo(chartW - maxProfileW - 24, vahY);
      ctx.lineTo(chartW, vahY);
      ctx.moveTo(chartW - maxProfileW - 24, valY);
      ctx.lineTo(chartW, valY);
      ctx.stroke();
      ctx.restore();

      queueRightLevelLabel(vahY, `VAH ${PriceFormatter.formatPrice(vp.vahPrice, tab.decimals)}`, indPal.vrvpVa);
      queueRightLevelLabel(valY, `VAL ${PriceFormatter.formatPrice(vp.valPrice, tab.decimals)}`, indPal.vrvpVa);

      // POC solid line
      const pocY = priceToY(vp.pocPrice);
      ctx.strokeStyle = indPal.vrvpPoc;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, pocY);
      ctx.lineTo(chartW, pocY);
      ctx.stroke();
      queueRightLevelLabel(pocY, `POC ${PriceFormatter.formatPrice(vp.pocPrice, tab.decimals)}`, indPal.vrvpPoc);

      if (vp.isEstimated) {
        const estLabel =
          (i18n && typeof i18n.t === 'function' && i18n.t('chart_est_vol_profile')) ||
          'Est. Vol Profile';
        ctx.font = '600 9.5px "JetBrains Mono", sans-serif';
        const estW = ctx.measureText(estLabel).width + 12;
        const estX = Math.max(8, chartW - estW - 6);
        const estY = topPad + 6;
        estVolBadgeRect = { x: estX, y: estY, w: estW, h: 17 };
        estVolBadgeReservedTop = 24;
        ctx.fillStyle = isDark ? hexToRgba(indPal.vrvpPoc, 0.16) : hexToRgba(indPal.vrvpPoc, 0.2);
        ctx.strokeStyle = hexToRgba(indPal.vrvpPoc, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(estX, estY, estW, 17, 4);
        else ctx.rect(estX, estY, estW, 17);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = indPal.vrvpPoc;
        ctx.fillText(estLabel, estX + 6, estY + 11.5);
      }
    }
  }

  const hasBottomLeftPill = Boolean(
    (startIdx === 0 && visible.length > 0 && candles.length > 0) ||
    (tab.showSma200 && candles.length < 200)
  );
  const preselectedMsbHudRect =
    tab.showMsbOb && tab.msbShowDashboard !== false && candles.length >= 15 && chartW >= 220 && chartH >= 130
      ? selectMsbHudPlacement({
          chartW,
          chartH,
          topPad,
          cardW: Math.min(172, Math.max(146, chartW * 0.22)),
          cardH: 88,
          visible,
          idxToX,
          priceToY,
          bodyW,
          rightLabelLaneW: rightEdgeLaneW,
          estVolBadgeRect,
          hasBottomLeftPill,
          hasVolumeProfile: Boolean(tab.showVolumeProfile && visible.length >= 5),
          vrvpMaxW: vrvpMaxProfileW,
        })
      : null;

  // 2. Smart Money Concepts (SMC): Fair Value Gaps (FVG) & Market Structure (BOS / CHoCH / EQH / EQL)
  if ((tab.showFvg || tab.showSmcStructure) && candles.length >= 10) {
    const smc = indCache.getSmc();
    const placedSmcLabels = [];
    const tryReserveSmcBadge = (bx, by, bw, bh) => {
      for (const prev of placedSmcLabels) {
        const overlapX = !(bx + bw + 3 < prev.x || prev.x + prev.w + 3 < bx);
        const overlapY = !(by + bh + 2 < prev.y || prev.y + prev.h + 2 < by);
        if (overlapX && overlapY) return false;
      }
      placedSmcLabels.push({ x: bx, y: by, w: bw, h: bh });
      return true;
    };

    if (tab.showFvg && Array.isArray(smc.fvgs)) {
      for (const fvg of smc.fvgs) {
        if (fvg.endIndex < startIdx || fvg.startIndex >= endIdx) continue;
        const visStart = Math.max(0, fvg.startIndex - startIdx);
        const visEnd = Math.min(visible.length - 1, fvg.endIndex - startIdx);
        const x1 = idxToX(visStart);
        const x2 = Math.max(x1 + slotW, idxToX(visEnd));
        const yTop = priceToY(fvg.top);
        const yBot = priceToY(fvg.bottom);
        const topY = Math.min(yTop, yBot);
        const boxH = Math.max(3, Math.abs(yBot - yTop));

        const fvgColor = fvg.direction === 1 ? indPal.fvgBull : indPal.fvgBear;

        ctx.fillStyle = hexToRgba(fvgColor, 0.14);
        ctx.fillRect(x1, topY, x2 - x1, boxH);

        ctx.strokeStyle = hexToRgba(fvgColor, 0.52);
        ctx.lineWidth = 1;
        ctx.strokeRect(x1, topY, x2 - x1, boxH);

        if (x2 - x1 >= 30 && boxH >= 12) {
          ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
          const tw = ctx.measureText('FVG').width;
          const bx = x1 + 3;
          const by = topY + 2;
          if (tryReserveSmcBadge(bx, by, tw + 6, 11)) {
            ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.80)' : 'rgba(255, 255, 255, 0.84)';
            ctx.fillRect(bx, by, tw + 6, 11);
            ctx.fillStyle = fvgColor;
            ctx.fillText('FVG', bx + 3, by + 8.5);
          }
        }
      }
    }

    if (tab.showSmcStructure) {
      // BOS & CHoCH structural breaks
      if (Array.isArray(smc.structures)) {
        for (const st of smc.structures) {
          if (st.breakIndex < startIdx || st.startIndex >= endIdx) continue;
          const visStart = Math.max(0, st.startIndex - startIdx);
          const visBreak = Math.min(visible.length - 1, st.breakIndex - startIdx);
          const x1 = idxToX(visStart);
          const x2 = idxToX(visBreak);
          const y = priceToY(st.price);
          const col = st.direction === 1
            ? (st.type === 'CHoCH' ? indPal.smcBullChoch : indPal.smcBullBos)
            : (st.type === 'CHoCH' ? indPal.smcBearChoch : indPal.smcBearBos);

          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = st.type === 'CHoCH' ? 1.5 : 1.2;
          ctx.setLineDash(st.type === 'CHoCH' ? [5, 3] : [2, 2]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.restore();

          const midX = (x1 + x2) / 2;
          const label = st.type;
          ctx.font = 'bold 9px "JetBrains Mono", monospace';
          const tw = ctx.measureText(label).width;
          const bx = midX - tw / 2 - 3;
          let badgeY = st.direction === 1 ? y - 14 : y + 4;
          let placed = tryReserveSmcBadge(bx, badgeY, tw + 6, 11);
          if (!placed) {
            badgeY = st.direction === 1 ? y + 4 : y - 14;
            placed = tryReserveSmcBadge(bx, badgeY, tw + 6, 11);
          }
          if (placed) {
            ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.88)' : 'rgba(255, 255, 255, 0.90)';
            ctx.fillRect(bx, badgeY, tw + 6, 11);
            ctx.fillStyle = col;
            ctx.fillText(label, bx + 3, badgeY + 8.5);
          }
        }
      }

      // Equal Highs (EQH) & Equal Lows (EQL)
      if (Array.isArray(smc.equalLevels)) {
        for (const eq of smc.equalLevels) {
          if (eq.endIndex < startIdx || eq.startIndex >= endIdx) continue;
          const visStart = Math.max(0, eq.startIndex - startIdx);
          const visEnd = Math.min(visible.length - 1, eq.endIndex - startIdx);
          const x1 = idxToX(visStart);
          const x2 = idxToX(visEnd);
          const y = priceToY(eq.price);
          const col = eq.type === 'EQH' ? indPal.smcEqh : indPal.smcEql;

          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = col;
          ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
          ctx.fillText(eq.type, (x1 + x2) / 2 - 8, eq.type === 'EQH' ? y - 4 : y + 10);
        }
      }
    }
  }

  // 2B. Market Structure Break & OB Probability Toolkit [LuxAlgo]
  if (tab.showMsbOb && candles.length >= 15) {
    const msbData = indCache.getMsbOb();
    const msbBullCol = indPal.msbObBull || '#10B981';
    const msbBearCol = indPal.msbObBear || '#F43F5E';
    const msbHpCol = indPal.msbHpOb || '#F59E0B';
    const placedMsbLabels = [];
    const msbRightBadgeLimitX = chartW - (hasRightLevelQueue ? rightEdgeLaneW + 6 : 8);
    const reserveMsbBadge = (bx, by, bw, bh) => {
      if (bx < 2 || bx + bw > msbRightBadgeLimitX || by < topPad + 2 || by + bh > topPad + chartH - 2) {
        return false;
      }
      const candRect = { x: bx, y: by, w: bw, h: bh };
      if (preselectedMsbHudRect && rectsOverlap(candRect, preselectedMsbHudRect, 4)) {
        return false;
      }
      if (estVolBadgeRect && rectsOverlap(candRect, estVolBadgeRect, 4)) {
        return false;
      }
      for (const prev of placedMsbLabels) {
        const ox = !(bx + bw + 3 < prev.x || prev.x + prev.w + 3 < bx);
        const oy = !(by + bh + 2 < prev.y || prev.y + prev.h + 2 < by);
        if (ox && oy) return false;
      }
      placedMsbLabels.push(candRect);
      return true;
    };

    // (a) Intraday Trading Session Ranges (Sydney, Tokyo, London, New York)
    if (tab.msbShowSessions !== false && Array.isArray(msbData.sessions)) {
      const sessionStyleMap = {
        SYDNEY: { color: '#06B6D4', tag: 'SYD' },
        TOKYO: { color: '#A855F7', tag: 'TKY' },
        LONDON: { color: '#3B82F6', tag: 'LDN' },
        NEW_YORK: { color: '#F59E0B', tag: 'NY' },
      };
      for (const sBox of msbData.sessions) {
        if (sBox.endIndex < startIdx || sBox.startIndex >= endIdx) continue;
        const visStart = Math.max(0, sBox.startIndex - startIdx);
        const visEnd = Math.min(visible.length - 1, sBox.endIndex - startIdx);
        const x1 = idxToX(visStart) - slotW * 0.45;
        const x2 = Math.max(x1 + slotW, idxToX(visEnd) + slotW * 0.45);
        const yTop = priceToY(sBox.high);
        const yBot = priceToY(sBox.low);
        const topY = Math.min(yTop, yBot);
        const boxH = Math.max(4, Math.abs(yBot - yTop));
        const st = sessionStyleMap[sBox.session] || { color: '#64748B', tag: sBox.label };

        ctx.save();
        ctx.fillStyle = hexToRgba(st.color, isDark ? 0.055 : 0.065);
        ctx.fillRect(x1, topY, x2 - x1, boxH);
        ctx.strokeStyle = hexToRgba(st.color, 0.45);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x1, topY, x2 - x1, boxH);
        ctx.restore();

        if (x2 - x1 >= 26) {
          ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
          const tw = ctx.measureText(st.tag).width;
          const bx = x1 + 3;
          const by = topY - 12;
          if (by >= topPad + 2 && reserveMsbBadge(bx, by, tw + 6, 11)) {
            ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.82)' : 'rgba(255, 255, 255, 0.88)';
            ctx.fillRect(bx, by, tw + 6, 11);
            ctx.fillStyle = st.color;
            ctx.fillText(st.tag, bx + 3, by + 8.5);
          }
        }
      }
    }

    // (b) Scored Order Blocks (Regular OB vs High-Probability HP-OB >= 80%)
    if (Array.isArray(msbData.orderBlocks)) {
      for (const ob of msbData.orderBlocks) {
        if (ob.endIndex < startIdx || ob.startIndex >= endIdx) continue;
        const visStart = Math.max(0, ob.startIndex - startIdx);
        const visEnd = Math.min(visible.length - 1, ob.endIndex - startIdx);
        const x1 = idxToX(visStart) - slotW * 0.4;
        const x2 = ob.isMitigated
          ? Math.max(x1 + slotW, idxToX(visEnd) + slotW * 0.4)
          : Math.max(x1 + slotW * 2, chartW - 4);
        const yTop = priceToY(ob.top);
        const yBot = priceToY(ob.bottom);
        const yMid = priceToY(ob.mid);
        const topY = Math.min(yTop, yBot);
        const boxH = Math.max(4, Math.abs(yBot - yTop));
        const baseCol = ob.direction === 1 ? msbBullCol : msbBearCol;
        const isHp = Boolean(ob.isHighProb);
        const isMit = Boolean(ob.isMitigated);

        ctx.save();
        if (isHp) {
          // High-Probability OB (>=80%): rich gradient fill, gold highlight border & directional accent bar
          const grad = ctx.createLinearGradient(x1, topY, x2, topY);
          grad.addColorStop(0, hexToRgba(baseCol, isMit ? 0.11 : 0.25));
          grad.addColorStop(1, hexToRgba(msbHpCol, isMit ? 0.05 : 0.12));
          ctx.fillStyle = grad;
          ctx.fillRect(x1, topY, x2 - x1, boxH);

          ctx.strokeStyle = hexToRgba(msbHpCol, isMit ? 0.35 : 0.90);
          ctx.lineWidth = isMit ? 1 : 1.7;
          if (isMit) ctx.setLineDash([4, 3]);
          ctx.strokeRect(x1, topY, x2 - x1, boxH);

          // Left directional accent strip
          ctx.setLineDash([]);
          ctx.fillStyle = hexToRgba(baseCol, isMit ? 0.45 : 0.95);
          ctx.fillRect(x1, topY, Math.min(4, Math.max(2.5, x2 - x1)), boxH);
        } else {
          // Regular OB (<80%)
          ctx.fillStyle = hexToRgba(baseCol, isMit ? 0.05 : 0.12);
          ctx.fillRect(x1, topY, x2 - x1, boxH);

          ctx.strokeStyle = hexToRgba(baseCol, isMit ? 0.24 : 0.54);
          ctx.lineWidth = 1;
          if (isMit) ctx.setLineDash([3, 3]);
          ctx.strokeRect(x1, topY, x2 - x1, boxH);
        }

        // 50% Midpoint Line
        if (boxH >= 7) {
          ctx.beginPath();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = hexToRgba(isHp ? msbHpCol : baseCol, isMit ? 0.25 : 0.65);
          ctx.lineWidth = 1;
          ctx.moveTo(x1, yMid);
          ctx.lineTo(x2, yMid);
          ctx.stroke();
        }
        ctx.restore();

        // Probability Score Badge kept clear of right-docked pills, latest candles, and HUD
        const labelText = isHp
          ? `★ HP-OB ${ob.score}%${isMit ? ' ·M' : ''}`
          : `OB ${ob.score}%${isMit ? ' ·M' : ''}`;
        ctx.font = isHp
          ? 'bold 9px "JetBrains Mono", monospace'
          : '600 8.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(labelText).width;
        const bw = tw + 8;
        const bh = 13;
        const by = boxH >= bh + 2 ? topY + (boxH - bh) / 2 : topY - bh - 1;
        const maxAllowedBx = Math.max(6, msbRightBadgeLimitX - bw);
        const candidateBxList = isMit
          ? [Math.min(maxAllowedBx, Math.max(x1 + 5, x2 - bw - 4)), Math.max(6, x1 + 5)]
          : [
              Math.min(maxAllowedBx, Math.max(x1 + 5, candlesPlotW + 6)),
              Math.min(maxAllowedBx, Math.max(x1 + 5, candlesPlotW - bw - 6)),
              Math.max(6, x1 + 6),
            ];
        let placedBx = null;
        if (x2 - x1 >= 34) {
          for (const candBx of candidateBxList) {
            if (reserveMsbBadge(candBx, by, bw, bh)) {
              placedBx = candBx;
              break;
            }
          }
        }
        if (placedBx !== null) {
          ctx.fillStyle = isDark ? 'rgba(15, 20, 32, 0.88)' : 'rgba(255, 255, 255, 0.92)';
          ctx.fillRect(placedBx, by, bw, bh);
          ctx.strokeStyle = hexToRgba(isHp ? msbHpCol : baseCol, isMit ? 0.35 : 0.85);
          ctx.lineWidth = 1;
          ctx.strokeRect(placedBx, by, bw, bh);
          ctx.fillStyle = isHp ? msbHpCol : baseCol;
          ctx.fillText(labelText, placedBx + 4, by + 9.5);
        }
      }
    }

    // (c) Momentum Z-Score Validated Market Structure Breaks (MSB)
    if (Array.isArray(msbData.msbs)) {
      for (const msb of msbData.msbs) {
        if (msb.breakIndex < startIdx || msb.pivotIndex >= endIdx) continue;
        const visStart = Math.max(0, msb.pivotIndex - startIdx);
        const visBreak = Math.min(visible.length - 1, msb.breakIndex - startIdx);
        const x1 = idxToX(visStart);
        const x2 = idxToX(visBreak);
        const y = priceToY(msb.price);
        const col = msb.direction === 1 ? msbBullCol : msbBearCol;

        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();

        // Break confirmation dot
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x2, y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const zSign = msb.zScore >= 0 ? '+' : '';
        const tag = `${msb.direction === 1 ? 'MSB↑' : 'MSB↓'} Z${zSign}${Number(msb.zScore).toFixed(1)}`;
        ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(tag).width;
        const bw = tw + 8;
        const bh = 12;
        const bx = Math.max(4, Math.min(msbRightBadgeLimitX - bw, (x1 + x2) / 2 - bw / 2));
        let by = msb.direction === 1 ? y - bh - 3 : y + 3;
        if (!reserveMsbBadge(bx, by, bw, bh)) {
          by = msb.direction === 1 ? y + 3 : y - bh - 3;
          if (!reserveMsbBadge(bx, by, bw, bh)) continue;
        }
        ctx.fillStyle = isDark ? 'rgba(15, 20, 32, 0.90)' : 'rgba(255, 255, 255, 0.94)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = hexToRgba(col, 0.78);
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = col;
        ctx.fillText(tag, bx + 4, by + 9);
      }
    }
  }

  // Dashed Previous Session Close Reference Line
  if (prefs.showPrevCloseLine !== false && candles.length >= 2) {
    const latestMs = Number(
      candles[candles.length - 1].open_time_utc_ms ||
        (candles[candles.length - 1].openTimeSec ? candles[candles.length - 1].openTimeSec * 1000 : 0)
    );
    const latestDayKey = PriceFormatter.getSessionDayKey(latestMs, tab.symbolCode);
    let prevClose = null;
    for (let i = candles.length - 2; i >= 0; i--) {
      const ms = Number(candles[i].open_time_utc_ms || (candles[i].openTimeSec ? candles[i].openTimeSec * 1000 : 0));
      if (ms > 0 && PriceFormatter.getSessionDayKey(ms, tab.symbolCode) !== latestDayKey) {
        prevClose = Number(candles[i].close);
        break;
      }
    }
    if (prevClose === null) {
      const d1Key = `${tab.symbolCode}_${tab.provider || 'tvdatafeed'}_D1`;
      const d1 = (state.candleCache && state.candleCache[d1Key]) || [];
      if (d1.length >= 2) {
        for (let i = d1.length - 1; i >= 0; i--) {
          const ms = Number(d1[i].open_time_utc_ms || (d1[i].openTimeSec ? d1[i].openTimeSec * 1000 : 0));
          if (ms > 0 && PriceFormatter.getSessionDayKey(ms, tab.symbolCode) !== latestDayKey) {
            prevClose = Number(d1[i].close);
            break;
          }
        }
      }
    }
    if (prevClose !== null && Number.isFinite(prevClose)) {
      const prevY = priceToY(prevClose);
      if (prevY >= topPad && prevY <= topPad + chartH) {
        ctx.save();
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = isDark ? 'rgba(149, 152, 161, 0.45)' : 'rgba(100, 116, 139, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, prevY);
        ctx.lineTo(chartW, prevY);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Bollinger Bands (Configurable Period & StdDev) Overlay
  if (tab.showBollinger && candles.length >= bbPeriod) {
    const bbArr = indCache.getBollinger();
    ctx.save();
    const upperPts = [];
    const lowerPts = [];
    visible.forEach((c, idx) => {
      const bb = bbArr[startIdx + idx];
      if (bb) {
        const x = idxToX(idx);
        upperPts.push({ x, y: priceToY(bb.upper) });
        lowerPts.push({ x, y: priceToY(bb.lower) });
      }
    });

    if (upperPts.length > 1) {
      ctx.fillStyle = indPal.bollingerFill;
      ctx.beginPath();
      upperPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      for (let i = lowerPts.length - 1; i >= 0; i--) {
        ctx.lineTo(lowerPts[i].x, lowerPts[i].y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = indPal.bollingerStroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      upperPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.beginPath();
      lowerPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Candles or Line Plot
  if (tab.chartType === 'line') {
    ctx.strokeStyle = '#2962FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    visible.forEach((c, idx) => {
      const x = idxToX(idx);
      const y = priceToY(Number(c.close));
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  } else {
    visible.forEach((c, idx) => {
      const x = idxToX(idx);
      const o = Number(c.open);
      const hi = Number(c.high);
      const lo = Number(c.low);
      const cl = Number(c.close);
      const isBull = cl >= o;
      const color = isBull ? bullColor : bearColor;

      const highY = priceToY(hi);
      const lowY = priceToY(lo);
      const openY = priceToY(o);
      const closeY = priceToY(cl);

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, highY);
      ctx.lineTo(x, lowY);
      ctx.stroke();

      const topY = Math.min(openY, closeY);
      const bodyH = Math.max(2, Math.abs(closeY - openY));
      ctx.fillStyle = color;
      ctx.fillRect(x - bodyW / 2, topY, bodyW, bodyH);
    });
  }

  // Visible High / Low Callout Labels on Highest & Lowest Visible Wicks (placed clear of candles, right-docked labels & HUD)
  if (prefs.showHighLowLabels !== false && visible.length >= 4) {
    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    const maxCalloutRight = chartW - (hasRightLevelQueue ? rightEdgeLaneW + 6 : 8);
    const placeCallout = (anchorX, baseY, labelStr, preferLeftWhenRight = true) => {
      const tw = ctx.measureText(labelStr).width;
      const boxW = tw + 6;
      const boxH = 12;
      const candidates =
        preferLeftWhenRight && anchorX > candlesPlotW * 0.55
          ? [Math.max(6, anchorX - 10 - tw), Math.min(maxCalloutRight - tw - 4, anchorX + 10)]
          : [Math.min(maxCalloutRight - tw - 4, anchorX + 10), Math.max(6, anchorX - 10 - tw)];
      let chosenX = candidates[0];
      for (const cx of candidates) {
        const clampedX = Math.max(6, Math.min(maxCalloutRight - tw - 4, cx));
        const r = { x: clampedX - 3, y: baseY - 9, w: boxW, h: boxH };
        if (
          (!preselectedMsbHudRect || !rectsOverlap(r, preselectedMsbHudRect, 3)) &&
          (!estVolBadgeRect || !rectsOverlap(r, estVolBadgeRect, 3))
        ) {
          chosenX = clampedX;
          break;
        }
      }
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.85)' : 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(chosenX - 3, baseY - 9, boxW, boxH);
      ctx.fillStyle = isDark ? '#D1D4DC' : '#131722';
      ctx.fillText(labelStr, chosenX, baseY);
    };

    const hiX = idxToX(highCandleIdx);
    const hiY = Math.max(topPad + 12, priceToY(rawMax) - 4);
    const hiText = `H ${PriceFormatter.formatPrice(rawMax, tab.decimals)}`;
    placeCallout(hiX, hiY, hiText, true);

    const loX = idxToX(lowCandleIdx);
    const loY = Math.min(topPad + chartH - 6, priceToY(rawMin) + 11);
    const loText = `L ${PriceFormatter.formatPrice(rawMin, tab.decimals)}`;
    placeCallout(loX, loY, loText, true);
    ctx.restore();
  }

  // Category 1: Moving Averages Family (Cohesive Graduated Spectrum + Distinct Line Widths/Styles)
  if (tab.showSma20 && candles.length >= 20) {
    drawSeriesLine(ctx, indCache.getSma20(), startIdx, visible.length, idxToX, priceToY, indPal.sma20, 1.4);
  }
  if (tab.showSma50 && candles.length >= 50) {
    drawSeriesLine(ctx, indCache.getSma50(), startIdx, visible.length, idxToX, priceToY, indPal.sma50, 1.7);
  }
  if (tab.showSma200) {
    if (candles.length >= 200) {
      drawSeriesLine(ctx, indCache.getSma200(), startIdx, visible.length, idxToX, priceToY, indPal.sma200, 2.2);
    } else {
      const warnTpl =
        (i18n && typeof i18n.t === 'function' && i18n.t('chart_sma200_insufficient')) ||
        'SMA200: Insufficient Data ({n}/200)';
      const warnText = String(warnTpl).replace('{n}', String(candles.length));
      ctx.save();
      ctx.font = '600 10px "JetBrains Mono", sans-serif';
      const wBoxW = ctx.measureText(warnText).width + 14;
      const wBoxX = 8;
      const wBoxY = topPad + chartH - 46;
      ctx.fillStyle = isDark ? hexToRgba(indPal.sma200, 0.16) : hexToRgba(indPal.sma200, 0.18);
      ctx.strokeStyle = hexToRgba(indPal.sma200, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(wBoxX, wBoxY, wBoxW, 18, 4);
      else ctx.rect(wBoxX, wBoxY, wBoxW, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = indPal.sma200;
      ctx.fillText(warnText, wBoxX + 7, wBoxY + 12.5);
      ctx.restore();
    }
  }
  if (tab.showEma20 && candles.length >= 20) {
    drawSeriesLine(ctx, indCache.getEma20(), startIdx, visible.length, idxToX, priceToY, indPal.ema20, 1.5);
  }
  if (tab.showEma50 && candles.length >= 50) {
    drawSeriesLine(ctx, indCache.getEma50(), startIdx, visible.length, idxToX, priceToY, indPal.ema50, 1.8);
  }
  if (tab.showEma200 && candles.length >= 200) {
    drawSeriesLine(ctx, indCache.getEma200(), startIdx, visible.length, idxToX, priceToY, indPal.ema200, 2.3);
  }
  if (tab.showMtfEma && candles.length >= 20) {
    drawSeriesLine(ctx, indCache.getMtfEma(), startIdx, visible.length, idxToX, priceToY, indPal.mtfEma, 1.8, true);
  }
  if (tab.showVwap && candles.length >= 2) {
    drawSeriesLine(ctx, indCache.getVwap(), startIdx, visible.length, idxToX, priceToY, indPal.vwap, 1.7, true);
  }
  if (tab.showKeltner && candles.length >= 20) {
    const kcArr = indCache.getKeltner();
    const uPts = [];
    const lPts = [];
    const mArr = [];
    visible.forEach((_, idx) => {
      const k = kcArr[startIdx + idx];
      mArr.push(k ? k.middle : null);
      if (k) {
        const x = idxToX(idx);
        uPts.push({ x, y: priceToY(k.upper) });
        lPts.push({ x, y: priceToY(k.lower) });
      }
    });
    if (uPts.length > 1) {
      ctx.save();
      ctx.fillStyle = indPal.keltnerFill;
      ctx.beginPath();
      uPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      for (let i = lPts.length - 1; i >= 0; i--) ctx.lineTo(lPts[i].x, lPts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = indPal.keltnerStroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      uPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.beginPath();
      lPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
      drawSeriesLine(ctx, mArr, 0, visible.length, idxToX, priceToY, indPal.keltner, 1.1, true);
    }
  }
  if (tab.showDonchian && candles.length >= 20) {
    const dcArr = indCache.getDonchian();
    const uArr = dcArr.map((d) => (d ? d.upper : null));
    const lArr = dcArr.map((d) => (d ? d.lower : null));
    const mArr = dcArr.map((d) => (d ? d.middle : null));
    drawSeriesLine(ctx, uArr, startIdx, visible.length, idxToX, priceToY, indPal.donchian, 1.35);
    drawSeriesLine(ctx, lArr, startIdx, visible.length, idxToX, priceToY, indPal.donchian, 1.35);
    drawSeriesLine(ctx, mArr, startIdx, visible.length, idxToX, priceToY, indPal.donchianMid, 1.1, true);
  }
  if (tab.showIchimoku && candles.length >= 26) {
    const ich = indCache.getIchimoku();
    ctx.save();
    for (let idx = 1; idx < visible.length; idx++) {
      const a0 = ich.senkouA[startIdx + idx - 1];
      const b0 = ich.senkouB[startIdx + idx - 1];
      const a1 = ich.senkouA[startIdx + idx];
      const b1 = ich.senkouB[startIdx + idx];
      if (a0 === null || b0 === null || a1 === null || b1 === null) continue;
      const x0 = idxToX(idx - 1);
      const x1 = idxToX(idx);
      ctx.fillStyle = a1 >= b1 ? hexToRgba(indPal.ichimokuCloud, 0.14) : 'rgba(239, 83, 80, 0.14)';
      ctx.beginPath();
      ctx.moveTo(x0, priceToY(a0));
      ctx.lineTo(x1, priceToY(a1));
      ctx.lineTo(x1, priceToY(b1));
      ctx.lineTo(x0, priceToY(b0));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    drawSeriesLine(ctx, ich.tenkan, startIdx, visible.length, idxToX, priceToY, indPal.ichimokuTenkan, 1.3);
    drawSeriesLine(ctx, ich.kijun, startIdx, visible.length, idxToX, priceToY, indPal.ichimokuKijun, 1.4);
    drawSeriesLine(ctx, ich.senkouA, startIdx, visible.length, idxToX, priceToY, hexToRgba(indPal.ichimokuCloud, 0.85), 1.1);
    drawSeriesLine(ctx, ich.senkouB, startIdx, visible.length, idxToX, priceToY, 'rgba(239,83,80,0.8)', 1.1);
    drawSeriesLine(ctx, ich.chikou, startIdx, visible.length, idxToX, priceToY, hexToRgba(indPal.ichimokuChikou, 0.78), 1.1, true);
  }
  if (tab.showPsar && candles.length >= 3) {
    const psarArr = indCache.getPsar();
    const dotR = Math.max(1.8, Math.min(3.5, slotW * 0.22));
    for (let idx = 0; idx < visible.length; idx++) {
      const pt = psarArr[startIdx + idx];
      if (!pt) continue;
      ctx.fillStyle = pt.isUp ? indPal.psar : '#EF5350';
      ctx.beginPath();
      ctx.arc(idxToX(idx), priceToY(pt.sar), dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (tab.showSupertrend && candles.length >= 10) {
    const stArr = indCache.getSupertrend();
    ctx.save();
    ctx.lineWidth = 2.0;
    for (let idx = 1; idx < visible.length; idx++) {
      const prevSt = stArr[startIdx + idx - 1];
      const curSt = stArr[startIdx + idx];
      if (!prevSt || !curSt) continue;
      ctx.strokeStyle = curSt.direction === 1 ? indPal.supertrend : '#EF5350';
      ctx.beginPath();
      ctx.moveTo(idxToX(idx - 1), priceToY(prevSt.value));
      ctx.lineTo(idxToX(idx), priceToY(curSt.value));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Overlay Classic MACD (12, 26, 9) directly on Main Price Chart (Lower 28% band of Price Pane)
  if (tab.showOverlayMacd && candles.length >= 26) {
    const { macd: macdArr } = indCache.getMacd();
    const visMacd = macdArr.slice(startIdx, endIdx).filter(Boolean);
    if (visMacd.length > 0) {
      let maxAbs = 0.0001;
      for (const m of visMacd) {
        maxAbs = Math.max(
          maxAbs,
          Math.abs(Number(m.macd || 0)),
          Math.abs(Number(m.signal || 0)),
          Math.abs(Number(m.histogram || 0))
        );
      }
      const bandTopY = topPad + chartH * 0.70;
      const bandBottomY = topPad + chartH - 6;
      const zeroY = (bandTopY + bandBottomY) / 2;
      const halfBandH = Math.max(12, (bandBottomY - bandTopY) * 0.45);
      const macdToY = (v) => zeroY - (Number(v || 0) / maxAbs) * halfBandH;

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, zeroY);
      ctx.lineTo(chartW, zeroY);
      ctx.stroke();
      ctx.restore();

      // Histogram bars
      for (let idx = 0; idx < visible.length; idx++) {
        const pt = macdArr[startIdx + idx];
        if (!pt || !Number.isFinite(pt.histogram)) continue;
        const x = idxToX(idx);
        const hY = macdToY(pt.histogram);
        const topBarY = Math.min(zeroY, hY);
        const barH = Math.max(1.5, Math.abs(hY - zeroY));
        ctx.fillStyle = pt.histogram >= 0 ? hexToRgba(indPal.macdHistBull, 0.42) : hexToRgba(indPal.macdHistBear, 0.42);
        ctx.fillRect(x - bodyW * 0.42, topBarY, Math.max(1.5, bodyW * 0.84), barH);
      }

      // MACD Line
      ctx.save();
      ctx.strokeStyle = indPal.overlayMacd;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let startedM = false;
      for (let idx = 0; idx < visible.length; idx++) {
        const pt = macdArr[startIdx + idx];
        if (!pt || !Number.isFinite(pt.macd)) continue;
        const x = idxToX(idx);
        const y = macdToY(pt.macd);
        if (!startedM) {
          ctx.moveTo(x, y);
          startedM = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      if (startedM) ctx.stroke();

      // Signal Line
      ctx.strokeStyle = indPal.macdSignal;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      let startedS = false;
      for (let idx = 0; idx < visible.length; idx++) {
        const pt = macdArr[startIdx + idx];
        if (!pt || !Number.isFinite(pt.signal)) continue;
        const x = idxToX(idx);
        const y = macdToY(pt.signal);
        if (!startedS) {
          ctx.moveTo(x, y);
          startedS = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      if (startedS) ctx.stroke();
      ctx.restore();
    }
  }

  // IND-01: Multi-Variant Pivot Points (Standard, Fibonacci, Camarilla, Woodie) Overlay
  if (tab.showPivotPoints && candles.length >= 2) {
    const piv = indCache.getPivotPoints();
    if (piv) {
      const levels = [
        { key: 'R4', val: piv.r4, col: indPal.pivotR4 || indPal.pivotR2 },
        { key: 'R3', val: piv.r3, col: indPal.pivotR3 || indPal.pivotR2 },
        { key: 'R2', val: piv.r2, col: indPal.pivotR2 },
        { key: 'R1', val: piv.r1, col: indPal.pivotR1 },
        { key: 'P', val: piv.p, col: indPal.pivotP },
        { key: 'S1', val: piv.s1, col: indPal.pivotS1 },
        { key: 'S2', val: piv.s2, col: indPal.pivotS2 },
        { key: 'S3', val: piv.s3, col: indPal.pivotS3 || indPal.pivotS2 },
        { key: 'S4', val: piv.s4, col: indPal.pivotS4 || indPal.pivotS2 },
      ].filter((lv) => Number.isFinite(Number(lv.val)));
      ctx.save();
      for (const lv of levels) {
        const py = priceToY(lv.val);
        if (py < topPad + 6 || py > topPad + chartH - 6) continue;
        ctx.strokeStyle = lv.col;
        ctx.lineWidth = lv.key === 'P' ? 1.5 : 1.1;
        ctx.setLineDash(lv.key === 'P' ? [5, 3] : [3, 4]);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(chartW, py);
        ctx.stroke();

        queueRightLevelLabel(py, `${lv.key} ${PriceFormatter.formatPrice(lv.val, tab.decimals)}`, lv.col);
      }
      ctx.restore();
    }
  }

  // TA-Core Phase C: Evidence-Backed Support & Resistance Zones (>= 2 touches)
  if (tab.showSrZones && candles.length >= 10) {
    const srZones = indCache.getSrZones();
    if (Array.isArray(srZones) && srZones.length > 0) {
      ctx.save();
      for (const zone of srZones) {
        const visStart = Math.max(0, zone.startIndex - startIdx);
        if (visStart >= visible.length) continue;
        const x1 = Math.max(0, idxToX(visStart) - slotW * 0.25);
        const x2 = chartW;
        const yHigh = priceToY(zone.highPrice);
        const yLow = priceToY(zone.lowPrice);
        const topY = Math.min(yHigh, yLow);
        const boxH = Math.max(3, Math.abs(yLow - yHigh));
        if (topY + boxH < topPad || topY > topPad + chartH) continue;

        const isSupport = zone.role === 'SUPPORT';
        const baseColor = isSupport ? '#10B981' : '#EF5350';
        const isBroken = zone.status === 'BROKEN';
        const isRetested = zone.status === 'RETESTED';
        const fillAlpha = isBroken ? 0.06 : isRetested ? 0.11 : 0.14;
        const strokeAlpha = isBroken ? 0.36 : isRetested ? 0.64 : 0.58;

        ctx.fillStyle = hexToRgba(baseColor, fillAlpha);
        ctx.fillRect(x1, topY, Math.max(8, x2 - x1), boxH);

        ctx.strokeStyle = hexToRgba(baseColor, strokeAlpha);
        ctx.lineWidth = isBroken ? 1 : 1.25;
        ctx.setLineDash(isBroken || isRetested ? [5, 3] : []);
        ctx.beginPath();
        ctx.moveTo(x1, topY);
        ctx.lineTo(x2, topY);
        ctx.moveTo(x1, topY + boxH);
        ctx.lineTo(x2, topY + boxH);
        ctx.stroke();

        const yMid = priceToY(zone.centerPrice);
        ctx.strokeStyle = hexToRgba(baseColor, strokeAlpha * 0.55);
        ctx.lineWidth = 0.9;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, yMid);
        ctx.lineTo(x2, yMid);
        ctx.stroke();

        if (yMid >= topPad + 6 && yMid <= topPad + chartH - 6) {
          const prefix = isBroken
            ? isSupport ? 'BRK-S' : 'BRK-R'
            : isRetested
              ? isSupport ? 'SUP*' : 'RES*'
              : isSupport ? 'SUP' : 'RES';
          queueRightLevelLabel(yMid, `${prefix} ×${zone.touchCount}`, baseColor);
        }
      }
      ctx.restore();
    }
  }

  // TA-Core Phase D: Deterministic Candlestick Pattern Markers anchored strictly to real candles
  if (tab.showCandlePatterns && candles.length >= 2) {
    const patterns = indCache.getCandlePatterns();
    if (Array.isArray(patterns) && patterns.length > 0) {
      ctx.save();
      const markerR = Math.max(4, Math.min(7.5, slotW * 0.34));
      const placedPatternBoxes = [];
      ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
      for (const pat of patterns) {
        if (pat.anchorIndex < startIdx || pat.anchorIndex >= endIdx) continue;
        const localIdx = pat.anchorIndex - startIdx;
        const cx = idxToX(localIdx);
        const col = pat.direction > 0 ? '#10B981' : pat.direction < 0 ? '#EF5350' : '#F59E0B';
        let labelY = 0;

        ctx.fillStyle = col;
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(15,23,42,0.45)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        if (pat.direction > 0) {
          const baseY = Math.max(topPad + markerR * 2, Math.min(topPad + chartH - markerR * 1.6, priceToY(pat.priceLow) + markerR * 1.5));
          ctx.moveTo(cx, baseY - markerR);
          ctx.lineTo(cx - markerR, baseY + markerR * 0.85);
          ctx.lineTo(cx + markerR, baseY + markerR * 0.85);
          labelY = baseY + markerR + 10;
        } else if (pat.direction < 0) {
          const baseY = Math.max(topPad + markerR * 1.6, Math.min(topPad + chartH - markerR * 2, priceToY(pat.priceHigh) - markerR * 1.5));
          ctx.moveTo(cx, baseY + markerR);
          ctx.lineTo(cx - markerR, baseY - markerR * 0.85);
          ctx.lineTo(cx + markerR, baseY - markerR * 0.85);
          labelY = baseY - markerR - 3;
        } else {
          const baseY = Math.max(topPad + markerR * 1.6, Math.min(topPad + chartH - markerR * 2, priceToY(pat.priceHigh) - markerR * 1.5));
          ctx.moveTo(cx, baseY - markerR);
          ctx.lineTo(cx + markerR, baseY);
          ctx.lineTo(cx, baseY + markerR);
          ctx.lineTo(cx - markerR, baseY);
          labelY = baseY - markerR - 3;
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (slotW >= 6 && pat.shortLabel) {
          const tw = ctx.measureText(pat.shortLabel).width;
          const bx = cx - tw * 0.5 - 2;
          const by = labelY - 9;
          const bw = tw + 4;
          const bh = 11;
          const overlaps = placedPatternBoxes.some(
            (p) => !(bx + bw + 2 < p.x || p.x + p.w + 2 < bx || by + bh + 2 < p.y || p.y + p.h + 2 < by)
          );
          if (!overlaps && by >= topPad && by + bh <= topPad + chartH) {
            placedPatternBoxes.push({ x: bx, y: by, w: bw, h: bh });
            ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.82)' : 'rgba(255, 255, 255, 0.88)';
            ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = col;
            ctx.fillText(pat.shortLabel, bx + 2, by + 8.5);
          }
        }
      }
      ctx.restore();
    }
  }

  // CLASSICAL STRATEGY SIGNAL OVERLAY (`signal-gen/1.0`, strictly validated Net R:R >= 2.0 ONLY — NEVER plots rejected/NO_TRADE signals)
  if (
    tab.showStrategySignal &&
    tab.activeStrategySignal &&
    tab.activeStrategySignal.status === 'valid' &&
    Number(tab.activeStrategySignal.risk_reward?.net_rr || 0) >= 2.0
  ) {
    const sig = tab.activeStrategySignal;
    const expectedChartId = `${tab.symbolCode}_${tab.provider || 'tvdatafeed'}_${tab.timeframe}`;
    const chartMatches = !sig.chart_id || sig.chart_id === expectedChartId || sig.chart_id === `${tab.symbolCode}_${tab.timeframe}`;
    if (chartMatches) {
      const entryP = Number(sig.entry_price_suggested);
      const slP = Number(sig.stop_loss_suggested);
      const tp1P = Number(sig.take_profit_suggested?.[0]);
      const tp2P = Number(sig.take_profit_suggested?.[1]);
      if (Number.isFinite(entryP) && Number.isFinite(slP) && Number.isFinite(tp1P)) {
        // Resolve anchored bar index cleanly by UTC timestamp (fallback to bar_index)
        let sigGlobalIdx = -1;
        const sigMs = Number(sig.signal_time_utc_ms || 0);
        if (sigMs > 0) {
          for (let i = candles.length - 1; i >= 0; i--) {
            const cMs = Number(candles[i].open_time_utc_ms || (candles[i].openTimeSec ? candles[i].openTimeSec * 1000 : 0));
            if (cMs === sigMs) {
              sigGlobalIdx = i;
              break;
            }
          }
        }
        if (sigGlobalIdx < 0 && Number.isFinite(sig.bar_index) && sig.bar_index >= 0 && sig.bar_index < candles.length) {
          sigGlobalIdx = Math.trunc(sig.bar_index);
        }

        const isLongSig = String(sig.side || '').toLowerCase() === 'long';
        const anchorX =
          sigGlobalIdx >= 0
            ? Math.max(0, Math.min(chartW - 40, idxToX(sigGlobalIdx - startIdx)))
            : Math.max(0, chartW * 0.45);
        const endX = chartW;

        const yEntry = priceToY(entryP);
        const ySl = priceToY(slP);
        const yTp1 = priceToY(tp1P);
        const hasTp2 = Number.isFinite(tp2P) && tp2P > 0;
        const yTp2 = hasTp2 ? priceToY(tp2P) : null;

        const entryCol = '#2962FF';
        const slCol = '#EF4444';
        const tp1Col = '#10B981';
        const tp2Col = '#06B6D4';

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, topPad, chartW, chartH);
        ctx.clip();

        // 1. Risk (Entry -> SL) and Reward (Entry -> TP1) translucent bands
        const riskTop = Math.min(yEntry, ySl);
        const riskH = Math.max(1, Math.abs(ySl - yEntry));
        ctx.fillStyle = hexToRgba(slCol, isDark ? 0.13 : 0.11);
        ctx.fillRect(anchorX, riskTop, Math.max(24, endX - anchorX), riskH);

        const rewTop = Math.min(yEntry, yTp1);
        const rewH = Math.max(1, Math.abs(yTp1 - yEntry));
        ctx.fillStyle = hexToRgba(tp1Col, isDark ? 0.13 : 0.11);
        ctx.fillRect(anchorX, rewTop, Math.max(24, endX - anchorX), rewH);

        // 2. Horizontal levels (Entry, SL, TP1, optional TP2)
        const drawSigLine = (yVal, color, dash, lw) => {
          if (yVal < topPad - 2 || yVal > topPad + chartH + 2) return;
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(anchorX, yVal);
          ctx.lineTo(endX, yVal);
          ctx.stroke();
          ctx.restore();
        };
        drawSigLine(yEntry, entryCol, [], 1.5);
        drawSigLine(ySl, slCol, [5, 4], 1.4);
        drawSigLine(yTp1, tp1Col, [6, 3], 1.4);
        if (hasTp2 && yTp2 != null) {
          drawSigLine(yTp2, tp2Col, [3, 4], 1.15);
        }

        // 3. Signal anchor arrow marker at entry bar
        if (sigGlobalIdx >= startIdx && sigGlobalIdx <= endIdx) {
          const mx = idxToX(sigGlobalIdx - startIdx);
          const mCol = isLongSig ? tp1Col : slCol;
          const mR = 5.5;
          ctx.fillStyle = mCol;
          ctx.strokeStyle = isDark ? '#0F172A' : '#FFFFFF';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          if (isLongSig) {
            ctx.moveTo(mx, yEntry - mR);
            ctx.lineTo(mx - mR, yEntry + mR * 0.9);
            ctx.lineTo(mx + mR, yEntry + mR * 0.9);
          } else {
            ctx.moveTo(mx, yEntry + mR);
            ctx.lineTo(mx - mR, yEntry - mR * 0.9);
            ctx.lineTo(mx + mR, yEntry - mR * 0.9);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // 4. Compact floating signal banner on canvas (Strategy · Direction · Net R:R · UTC Time)
        const stratTitle = String(sig.strategy_name_en || sig.strategy_id || 'Signal').split('(')[0].trim();
        const netRrStr = Number(sig.risk_reward?.net_rr || 0).toFixed(2);
        const grossRrStr = Number(sig.risk_reward?.gross_rr || 0).toFixed(2);
        const timeStr = sig.signal_time_utc ? String(sig.signal_time_utc).slice(5, 16).replace('T', ' ') : '';
        const pillText = `${isLongSig ? '▲ LONG' : '▼ SHORT'} · ${stratTitle} · Net R:R 1:${netRrStr} (Gross 1:${grossRrStr})${timeStr ? ` · ${timeStr} UTC` : ''}`;
        ctx.font = '700 10.5px "JetBrains Mono", "Inter", monospace';
        const pillW = Math.min(chartW - 24, ctx.measureText(pillText).width + 18);
        const pillX = Math.max(8, Math.min(chartW - pillW - 8, anchorX + 6));
        const pillY = Math.max(topPad + 8, Math.min(topPad + chartH - 28, Math.min(yEntry, yTp1) - 22));
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = isLongSig ? tp1Col : slCol;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isLongSig ? tp1Col : slCol;
        ctx.fillText(pillText, pillX + 9, pillY + 13.5, pillW - 14);
        ctx.restore();

        // 5. Right price-axis badges via existing collision-safe queue
        queueRightLevelLabel(yEntry, `ENT ${formatPrice(entryP)}`, entryCol);
        queueRightLevelLabel(ySl, `SL ${formatPrice(slP)}`, slCol);
        queueRightLevelLabel(yTp1, `TP1 ${formatPrice(tp1P)}`, tp1Col);
        if (hasTp2 && yTp2 != null) {
          queueRightLevelLabel(yTp2, `TP2 ${formatPrice(tp2P)}`, tp2Col);
        }
      }
    }
  }

  // NATIVE BROWSER STRUCTURAL WAVE & NATIVE FORECAST OVERLAY (Zero PHP exec / Zero Python / Zero Cron)
  // Pinned Previous Forecasts (kept on chart when user refreshes forecast after new candles)
  if (pinnedProgressList.length > 0) {
    const pinPalette = ['#F59E0B', '#94A3B8', '#64748B'];
    // Render oldest to newest so newest previous forecast sits cleanly above older pins
    for (let pinRank = pinnedProgressList.length - 1; pinRank >= 0; pinRank--) {
      const { payload: pf, originGlobalIdx: pGlobalOriginIdx, progress: pProgress } = pinnedProgressList[pinRank];
      if (pGlobalOriginIdx < 0 || !candles[pGlobalOriginIdx]) continue;
      const pOriginIdx = pGlobalOriginIdx - startIdx;
      const pOriginClose = Number(candles[pGlobalOriginIdx].close);
      if (!Number.isFinite(pOriginClose)) continue;
      const pOriginX = idxToX(pOriginIdx);
      const pOriginY = priceToY(pOriginClose);
      const pinColor = pinPalette[Math.min(pinRank, pinPalette.length - 1)];
      const isNewestPin = pinRank === 0;

      const isPinAnalog =
        pf.engine?.engine_id !== 'native_model_adapter' &&
        String(pf.pinnedModelId || pf.model?.id || '') === 'empirical_analogs';
      const pinAnalogPath = isPinAnalog
        ? (pf.model_paths || []).find((mp) => mp.model_id === 'empirical_analogs' && Array.isArray(mp.points) && mp.points.length > 0)
        : null;
      const rawPinForecast =
        isPinAnalog && pinAnalogPath
          ? pinAnalogPath.points.map((pt) => ({
              step: Number(pt.step),
              q50_median: Number(pt.price),
              q25: Number(pt.price),
              q75: Number(pt.price),
            }))
          : pf.forecast || [];

      const pPts = rawPinForecast
        .map((fp, idx) => {
          const stepNum = Number(fp.step || idx + 1);
          const x = idxToX(pOriginIdx + stepNum);
          const q50 = Number(fp.q50_median);
          const q25 = Number(fp.q25);
          const q75 = Number(fp.q75);
          const q10 = Number.isFinite(Number(fp.q10)) && Number(fp.q10) > 0 ? Number(fp.q10) : q25;
          const q90 = Number.isFinite(Number(fp.q90)) && Number(fp.q90) > 0 ? Number(fp.q90) : q75;
          return {
            step: stepNum,
            x,
            q10,
            q25,
            q50,
            q75,
            q90,
            yQ10: priceToY(q10),
            yQ25: priceToY(q25),
            yQ50: priceToY(q50),
            yQ75: priceToY(q75),
            yQ90: priceToY(q90),
          };
        })
        .filter((p) => Number.isFinite(p.q50) && p.x >= -slotW && p.x <= chartW + slotW);

      if (pPts.length === 0) continue;

      ctx.save();
      // Subtle vertical origin anchor divider for previous forecast
      if (pOriginX >= 0 && pOriginX <= chartW) {
        ctx.strokeStyle = hexToRgba(pinColor, isNewestPin ? 0.45 : 0.28);
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(pOriginX, topPad);
        ctx.lineTo(pOriginX, topPad + chartH);
        ctx.stroke();
        ctx.setLineDash([]);

        const originTimeLabel = PriceFormatter.formatCandleUtc(
          pf.series?.origin_open_time_utc_ms,
          tab.timeframe,
          tzMode
        );
        const shortOriginTime = originTimeLabel.length > 11 ? originTimeLabel.slice(-5) : originTimeLabel;
        const originTag = `Prev #${pinRank + 1} · ${shortOriginTime}`;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        const otW = ctx.measureText(originTag).width + 8;
        const otX = Math.max(4, Math.min(chartW - otW - 4, pOriginX - otW / 2));
        const otY = topPad + chartH - 18 - pinRank * 16;
        ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.86)' : 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = hexToRgba(pinColor, 0.65);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(otX, otY, otW, 14, 3);
        else ctx.rect(otX, otY, otW, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pinColor;
        ctx.fillText(originTag, otX + 4, otY + 10);
      }

      // Subtle dashed uncertainty band outline for pinned forecast
      if (tab.showForecastBand !== false && !isPinAnalog) {
        ctx.fillStyle = hexToRgba(pinColor, isNewestPin ? (isDark ? 0.06 : 0.05) : 0.03);
        ctx.beginPath();
        ctx.moveTo(pOriginX, pOriginY);
        for (let i = 0; i < pPts.length; i++) ctx.lineTo(pPts[i].x, pPts[i].yQ90);
        for (let i = pPts.length - 1; i >= 0; i--) ctx.lineTo(pPts[i].x, pPts[i].yQ10);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = hexToRgba(pinColor, isNewestPin ? 0.34 : 0.22);
        ctx.lineWidth = 0.9;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(pOriginX, pOriginY);
        for (let i = 0; i < pPts.length; i++) ctx.lineTo(pPts[i].x, pPts[i].yQ90);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pOriginX, pOriginY);
        for (let i = 0; i < pPts.length; i++) ctx.lineTo(pPts[i].x, pPts[i].yQ10);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dashed previous Q50 path
      ctx.strokeStyle = hexToRgba(pinColor, isNewestPin ? 0.88 : 0.62);
      ctx.lineWidth = isNewestPin ? 1.9 : 1.4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pOriginX, pOriginY);
      for (let i = 0; i < pPts.length; i++) ctx.lineTo(pPts[i].x, pPts[i].yQ50);
      ctx.stroke();
      ctx.setLineDash([]);

      // Origin anchor dot
      if (pOriginX >= -slotW && pOriginX <= chartW) {
        ctx.fillStyle = pinColor;
        ctx.beginPath();
        ctx.arc(pOriginX, pOriginY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Realized comparison dots for newest pinned forecast
      if (isNewestPin && pProgress && pProgress.items.length > 0) {
        for (const item of pProgress.items) {
          const vIdx = item.candleIdx - startIdx;
          if (vIdx < 0 || vIdx >= visible.length) continue;
          const cx = idxToX(vIdx);
          const cyActual = priceToY(item.actualClose);
          ctx.strokeStyle = item.inBand ? '#10B981' : '#EF4444';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cyActual, 3.3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Compact end-of-path comparison label for pinned forecast
      const pLast = pPts[pPts.length - 1];
      const pModelShort = String(pf.pinnedModelName || pf.model?.name || pf.model?.id || 'Prev').slice(0, 14);
      const pStatTxt =
        pProgress && pProgress.evaluatedBars > 0
          ? `Prev #${pinRank + 1} (${pModelShort}) · ${pProgress.inBandCount}/${pProgress.evaluatedBars} ✓${Number.isFinite(pProgress.meanErrPct) ? ` · ${pProgress.meanErrPct.toFixed(2)}%` : ''}`
          : `Prev #${pinRank + 1} (${pModelShort})`;
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      const pLblW = Math.min(chartW - 16, ctx.measureText(pStatTxt).width + 10);
      const pLblX = Math.max(6, Math.min(chartW - pLblW - 6, pLast.x - pLblW + 4));
      const pLblY = Math.max(topPad + 32 + pinRank * 18, Math.min(topPad + chartH - 36, pLast.yQ50 - 18));
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.88)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = hexToRgba(pinColor, 0.72);
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(pLblX, pLblY, pLblW, 15, 3);
      else ctx.rect(pLblX, pLblY, pLblW, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pinColor;
      ctx.fillText(pStatTxt, pLblX + 5, pLblY + 10.5, pLblW - 10);
      ctx.restore();
    }
  }

  if (tab.showStructuralForecast) {
    const rawRenderMode = String(
      tab.forecastRenderMode ||
      state.chartPreferences?.forecastRenderMode ||
      tab.structuralForecast?.engine?.params?.render_mode ||
      'FAN_CHART'
    ).toUpperCase();
    const activeRenderMode = ['FAN_CHART', 'HYBRID', 'GHOST_CANDLES'].includes(rawRenderMode)
      ? rawRenderMode
      : 'FAN_CHART';
    const isCoordinatedLayer =
      isNativeModelAdapter &&
      String(tab.structuralForecast?.engine?.params?.coord_mode || 'independent').toLowerCase() === 'coordinated';
    const fcColor = isHistoricalAnalogSelected
      ? '#F59E0B'
      : isCoordinatedLayer
        ? '#A855F7'
        : (indPal.structuralForecastPath || '#8B5CF6');
    const fcBandCol = isCoordinatedLayer ? '#A855F7' : (indPal.structuralForecastBand || fcColor);

    if (hasValidStructuralForecast && structuralPoints.length > 0) {
      const globalOriginIdx = activeGlobalOriginIdx;
      const originIdx = globalOriginIdx >= 0 ? globalOriginIdx - startIdx : -1;

      // Highlight historical Swing Highs / Lows used for structural wave calibration when visible
      const histSwings = !isHistoricalAnalogSelected && Array.isArray(tab.structuralForecast.swings) ? tab.structuralForecast.swings : [];
      if (histSwings.length > 0) {
        ctx.save();
        const visibleByMs = new Map();
        for (let i = 0; i < visible.length; i++) {
          const cMs = Number(visible[i].open_time_utc_ms || (visible[i].openTimeSec ? visible[i].openTimeSec * 1000 : 0));
          visibleByMs.set(cMs, i);
        }
        for (const sw of histSwings) {
          const vIdx = visibleByMs.get(Number(sw.open_time_utc_ms));
          if (vIdx === undefined) continue;
          const sx = idxToX(vIdx);
          const sy = priceToY(Number(sw.price));
          if (sy < topPad || sy > topPad + chartH) continue;
          ctx.fillStyle = sw.type === 'HIGH' ? 'rgba(239, 83, 80, 0.82)' : 'rgba(38, 166, 154, 0.82)';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (globalOriginIdx >= 0) {
        const originCandle = candles[globalOriginIdx];
        const originClose = Number(originCandle.close);
        const originX = idxToX(originIdx);
        const originY = priceToY(originClose);

        const pts = structuralPoints
          .map((fp, idx) => {
            const stepNum = Number(fp.step || idx + 1);
            const x = idxToX(originIdx + stepNum);
            const q50 = Number(fp.q50_median);
            const q25 = Number(fp.q25);
            const q75 = Number(fp.q75);
            const q10 = Number.isFinite(Number(fp.q10)) && Number(fp.q10) > 0 ? Number(fp.q10) : q25;
            const q90 = Number.isFinite(Number(fp.q90)) && Number(fp.q90) > 0 ? Number(fp.q90) : q75;
            return {
              step: stepNum,
              x,
              q10,
              q25,
              q50,
              q75,
              q90,
              hasOuterFan: Number.isFinite(Number(fp.q10)) && Number.isFinite(Number(fp.q90)) && (q10 < q25 || q90 > q75),
              yQ10: priceToY(q10),
              yQ25: priceToY(q25),
              yQ50: priceToY(q50),
              yQ75: priceToY(q75),
              yQ90: priceToY(q90),
            };
          })
          .filter((p) => Number.isFinite(p.q50) && p.x >= -slotW);

        if (pts.length > 0) {
          const lastPt = pts[pts.length - 1];
          const params = tab.structuralForecast.engine?.params || {};
          const quality = tab.structuralForecast.data_quality || {};
          const drawFanBands = showForecastBand && (activeRenderMode === 'FAN_CHART' || activeRenderMode === 'HYBRID' || !isNativeModelAdapter);
          const drawQuantileBars = isNativeModelAdapter && !isHistoricalAnalogSelected && (activeRenderMode === 'GHOST_CANDLES' || activeRenderMode === 'HYBRID');

          ctx.save();
          // 1. Future Forecast Zone background & vertical anchor divider at origin closed candle
          const zoneLeftX = Math.max(0, originX);
          const zoneRightX = Math.min(chartW, lastPt.x + slotW * 0.5);
          ctx.fillStyle = isDark ? hexToRgba(fcColor, 0.04) : hexToRgba(fcColor, 0.032);
          if (zoneRightX > zoneLeftX) {
            ctx.fillRect(zoneLeftX, topPad, zoneRightX - zoneLeftX, chartH);
          }

          ctx.strokeStyle = hexToRgba(fcColor, 0.55);
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(originX, topPad);
          ctx.lineTo(originX, topPad + chartH);
          ctx.stroke();
          if (activeForecastProgress && activeForecastProgress.elapsedBars > pts.length && lastPt.x >= 0 && lastPt.x <= chartW) {
            ctx.beginPath();
            ctx.moveTo(lastPt.x, topPad);
            ctx.lineTo(lastPt.x, topPad + chartH);
            ctx.stroke();
          }
          ctx.setLineDash([]);

          // 2. Optional Calibrated Outer Fan (Q10..Q90) & Inner Uncertainty Band (Q25..Q75)
          if (drawFanBands) {
            if (pts.some((p) => p.hasOuterFan)) {
              ctx.fillStyle = isCoordinatedLayer
                ? (isDark ? 'rgba(168, 85, 247, 0.12)' : 'rgba(147, 51, 234, 0.10)')
                : hexToRgba(fcBandCol, isDark ? 0.10 : 0.08);
              ctx.beginPath();
              ctx.moveTo(originX, originY);
              for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ90);
              for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].yQ10);
              ctx.closePath();
              ctx.fill();

              ctx.strokeStyle = hexToRgba(fcBandCol, 0.34);
              ctx.lineWidth = 0.9;
              ctx.setLineDash([2, 4]);
              ctx.beginPath();
              ctx.moveTo(originX, originY);
              for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ90);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(originX, originY);
              for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ10);
              ctx.stroke();
              ctx.setLineDash([]);

              queueRightLevelLabel(
                lastPt.yQ90,
                `Q90 ${PriceFormatter.formatPrice(lastPt.q90, tab.decimals)}`,
                hexToRgba(fcBandCol, 0.72)
              );
              queueRightLevelLabel(
                lastPt.yQ10,
                `Q10 ${PriceFormatter.formatPrice(lastPt.q10, tab.decimals)}`,
                hexToRgba(fcBandCol, 0.72)
              );
            }

            ctx.fillStyle = hexToRgba(fcBandCol, isDark ? 0.18 : 0.14);
            ctx.beginPath();
            ctx.moveTo(originX, originY);
            for (let i = 0; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].yQ75);
            }
            for (let i = pts.length - 1; i >= 0; i--) {
              ctx.lineTo(pts[i].x, pts[i].yQ25);
            }
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = hexToRgba(fcBandCol, 0.62);
            ctx.lineWidth = 1.1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(originX, originY);
            for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ75);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(originX, originY);
            for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ25);
            ctx.stroke();
            ctx.setLineDash([]);

            queueRightLevelLabel(
              lastPt.yQ75,
              `Q75 ${PriceFormatter.formatPrice(lastPt.q75, tab.decimals)}`,
              hexToRgba(fcBandCol, 0.92)
            );
            queueRightLevelLabel(
              lastPt.yQ25,
              `Q25 ${PriceFormatter.formatPrice(lastPt.q25, tab.decimals)}`,
              hexToRgba(fcBandCol, 0.92)
            );
          }

          // 2b. Optional Quantile Envelope Bars (GHOST_CANDLES / HYBRID) derived strictly from q25..q75 and q50 (zero synthetic OHLC)
          if (drawQuantileBars) {
            const qBarW = Math.max(2, Math.min(bodyW, slotW * 0.62));
            let prevMed = originClose;
            ctx.save();
            for (let i = 0; i < pts.length; i++) {
              const p = pts[i];
              const openP = prevMed;
              const closeP = p.q50;
              const highP = Math.max(openP, closeP, p.q75);
              const lowP = Math.min(openP, closeP, p.q25);
              prevMed = closeP;
              const bull = closeP >= openP;
              ctx.strokeStyle = bull ? 'rgba(38, 166, 154, 0.80)' : 'rgba(239, 83, 80, 0.80)';
              ctx.lineWidth = 1.15;
              ctx.beginPath();
              ctx.moveTo(p.x, priceToY(highP));
              ctx.lineTo(p.x, priceToY(lowP));
              ctx.stroke();
              const oY = priceToY(openP);
              const cY = priceToY(closeP);
              ctx.fillStyle = bull ? 'rgba(38, 166, 154, 0.56)' : 'rgba(239, 83, 80, 0.56)';
              ctx.fillRect(p.x - qBarW / 2, Math.min(oY, cY), qBarW, Math.max(2, Math.abs(cY - oY)));
            }
            ctx.restore();
          }

          // 3. Central Structured Wave / Median Q50 Path
          ctx.strokeStyle = hexToRgba(fcColor, 0.25);
          ctx.lineWidth = 4.6;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(originX, originY);
          for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ50);
          ctx.stroke();

          ctx.strokeStyle = fcColor;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(originX, originY);
          for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].yQ50);
          ctx.stroke();

          // 3b. Live Realized-vs-Forecast Comparison Markers when newer closed candles have formed after origin
          if (activeForecastProgress && activeForecastProgress.evaluatedBars > 0) {
            ctx.save();
            for (const evalItem of activeForecastProgress.items) {
              const vIdx = evalItem.candleIdx - startIdx;
              if (vIdx < 0 || vIdx >= visible.length) continue;
              const cx = idxToX(vIdx);
              const yPred = priceToY(evalItem.predQ50);
              const yActual = priceToY(evalItem.actualClose);
              const hitColor = evalItem.inBand ? '#10B981' : '#EF4444';

              // Vertical deviation stem between predicted Q50 and realized Close
              ctx.strokeStyle = evalItem.inBand ? 'rgba(16, 185, 129, 0.72)' : 'rgba(239, 68, 68, 0.80)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(cx, yPred);
              ctx.lineTo(cx, yActual);
              ctx.stroke();

              // Predicted node on forecast path
              ctx.fillStyle = fcColor;
              ctx.beginPath();
              ctx.arc(cx, yPred, 2.3, 0, Math.PI * 2);
              ctx.fill();

              // Realized close hit/miss marker
              ctx.fillStyle = hitColor;
              ctx.strokeStyle = isDark ? '#0F172A' : '#FFFFFF';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(cx, yActual, 3.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }

          // Optional main-chart comparison overlays: q50 paths only, no fabricated OHLC or bands.
          if (isNativeModelAdapter && compareTrajectories.length > 0) {
            const comparePalette = ['#38BDF8', '#F59E0B', '#A78BFA', '#34D399', '#FB7185', '#94A3B8'];
            compareTrajectories.forEach((trajectory, trajectoryIndex) => {
              const color = comparePalette[trajectoryIndex % comparePalette.length];
              const comparePoints = trajectory.points.map((point, pointIndex) => ({
                x: idxToX(originIdx + Number(point.step || pointIndex + 1)),
                y: priceToY(Number(point.q50_median)),
                price: Number(point.q50_median),
              })).filter((point) => Number.isFinite(point.price) && point.price > 0 && Number.isFinite(point.y) && point.x >= -slotW);
              if (comparePoints.length === 0) return;
              ctx.save();
              ctx.strokeStyle = color;
              ctx.globalAlpha = 0.88;
              ctx.lineWidth = 1.7;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(originX, originY);
              for (const point of comparePoints) ctx.lineTo(point.x, point.y);
              ctx.stroke();
              ctx.setLineDash([]);
              const lastCompare = comparePoints[comparePoints.length - 1];
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(lastCompare.x, lastCompare.y, 2.7, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = '600 9px "JetBrains Mono", monospace';
              ctx.fillText(trajectory.modelName.slice(0, 18), Math.max(4, Math.min(chartW - 100, lastCompare.x + 5)), Math.max(topPad + 24, lastCompare.y - 5));
              ctx.restore();
            });
          }

          // Historical Analogs is rendered through the selected-model path above.
          // Never draw it as a secondary overlay while Structural JS is selected.

          // Anchor point on origin closed candle Close
          ctx.fillStyle = fcColor;
          ctx.beginPath();
          ctx.arc(originX, originY, 3.6, 0, Math.PI * 2);
          ctx.fill();

          // Probable Turning Points (reversal nodes along future path)
          const tps = !isHistoricalAnalogSelected && Array.isArray(tab.structuralForecast.turning_points) ? tab.structuralForecast.turning_points : [];
          for (const tp of tps) {
            const pMatch = pts.find((p) => p.step === Number(tp.step));
            if (!pMatch) continue;
            ctx.save();
            ctx.translate(pMatch.x, pMatch.yQ50);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = fcColor;
            ctx.lineWidth = 1.8;
            ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
            ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
            ctx.restore();
          }

          // Info badge inside forecast zone (explicitly identifies Active Native/Structural Engine & Live Realized Progress)
          const biasShort =
            params.structure_bias === 'BULLISH_STRUCTURE'
              ? 'Bullish'
              : params.structure_bias === 'BEARISH_STRUCTURE'
                ? 'Bearish'
                : 'Range';
          const volShort =
            params.volatility_regime === 'EXPANDING'
              ? 'HighVol'
              : params.volatility_regime === 'COMPRESSING'
                ? 'LowVol'
                : 'NormVol';
          const gradeTag = quality.confidence_grade || 'LOW';
          const analogCount = Number((tab.structuralForecast.model_diagnostics || {}).empirical_analogs?.matched_count || 0);
          const modeTag = activeRenderMode === 'HYBRID' ? 'Hybrid' : activeRenderMode === 'GHOST_CANDLES' ? 'QBars' : 'Fan';
          const coordTag = isCoordinatedLayer ? ' · MTF:Coord' : '';
          const autoPrefix = tab.structuralForecast.isLedgerSnapshotReplay
            ? `Snapshot #${tab.structuralForecast.ledgerSeq || ''} · `
            : tab.structuralForecast.model?.requested_id === 'AUTO'
              ? 'AUTO → '
              : '';
          const liveCompareSuffix =
            activeForecastProgress && activeForecastProgress.evaluatedBars > 0
              ? ` · ${tab.structuralForecast.isLedgerSnapshotReplay ? 'Realized' : 'Live'} +${activeForecastProgress.elapsedBars}b · ${activeForecastProgress.inBandCount}/${activeForecastProgress.evaluatedBars} in-band (${Math.round(activeForecastProgress.hitRatePct || 0)}%)${Number.isFinite(activeForecastProgress.meanErrPct) ? ` · err ${activeForecastProgress.meanErrPct.toFixed(2)}%` : ''}`
              : '';
          const badgeTxt = isNativeModelAdapter
            ? `${autoPrefix}${tab.structuralForecast.model?.name || tab.structuralForecast.model?.id || 'Native Model'} (+${pts.length} · ${modeTag}${coordTag} · OOS ${tab.structuralForecast.model?.oos?.status || 'NOT_EVALUATED'} · engine ${tab.structuralForecast.model?.source_engine_status || 'UNASSESSED'})${liveCompareSuffix}`
            : isHistoricalAnalogSelected
              ? `Historical Analogs (+${pts.length} · ${analogCount} matches · illustrative)${liveCompareSuffix}`
              : `Structural JS (+${pts.length} · ${biasShort} · ${volShort} · ${gradeTag})${liveCompareSuffix}`;
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          const bTw = Math.min(chartW - 24, ctx.measureText(badgeTxt).width + 14);
          const bX = Math.min(chartW - bTw - 8, Math.max(8, originX + 6));
          const bY = topPad + 10;
          ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.90)' : 'rgba(255, 255, 255, 0.94)';
          ctx.strokeStyle = hexToRgba(fcColor, 0.78);
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bX, bY, bTw, 18, 4);
          else ctx.rect(bX, bY, bTw, 18);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = fcColor;
          ctx.fillText(badgeTxt, bX + 7, bY + 12.5, bTw - 12);

          queueRightLevelLabel(
            lastPt.yQ50,
            `${isNativeModelAdapter ? (tab.structuralForecast.model?.id || 'Model') : isHistoricalAnalogSelected ? 'Analog' : 'Fcst'} ${PriceFormatter.formatPrice(lastPt.q50, tab.decimals)}`,
            fcColor
          );
          ctx.restore();
        }
      }
    } else if (tab.structuralForecastStatus === 'COMPUTING') {
      ctx.save();
      const procText =
        i18n && i18n.getCurrentLanguage() === 'fa'
          ? 'پیش‌بینی ساختاری: در حال تحلیل امواج و نوسان...'
          : 'Structural Forecast: Analyzing swings & volatility...';
      ctx.font = 'bold 11px "JetBrains Mono", sans-serif';
      const pTw = Math.min(chartW - 24, ctx.measureText(procText).width + 18);
      const pX = Math.max(12, chartW - pTw - 12);
      const pY = topPad + 12;
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = hexToRgba(fcColor, 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(pX, pY, pTw, 22, 5);
      else ctx.rect(pX, pY, pTw, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fcColor;
      ctx.fillText(procText, pX + 9, pY + 14.5, pTw - 18);
      ctx.restore();
    } else if (tab.structuralForecastStatus === 'INSUFFICIENT_EVIDENCE' || tab.structuralForecastStatus === 'ERROR') {
      ctx.save();
      const rawErr = String(tab.structuralForecastError || '').trim();
      const errMsg = rawErr.length > 78 ? rawErr.slice(0, 75) + '...' : rawErr;
      const errText = errMsg
        ? `Forecast Limitation: ${errMsg}`
        : i18n && i18n.getCurrentLanguage() === 'fa'
          ? 'شواهد ساختاری کافی برای ترسیم پیش‌بینی معتبر وجود ندارد'
          : 'Insufficient structural evidence for forecast';
      ctx.font = 'bold 11px "JetBrains Mono", sans-serif';
      const eTw = Math.min(chartW - 24, ctx.measureText(errText).width + 20);
      const eX = Math.max(12, chartW - eTw - 12);
      const eY = topPad + 12;
      ctx.fillStyle = isDark ? 'rgba(42, 28, 16, 0.94)' : 'rgba(255, 251, 235, 0.96)';
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(eX, eY, eTw, 24, 5);
      else ctx.rect(eX, eY, eTw, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDark ? '#FCD34D' : '#B45309';
      ctx.fillText(errText, eX + 10, eY + 15.5, eTw - 20);
      ctx.restore();
    } else {
      ctx.save();
      const staleText =
        i18n && i18n.getCurrentLanguage() === 'fa'
          ? 'پیش‌بینی ساختاری: برای محاسبه مجدد روی Forecast کلیک کنید'
          : 'Structural Forecast: Click Forecast to calculate';
      ctx.font = 'bold 11px "JetBrains Mono", sans-serif';
      const sTw = Math.min(chartW - 24, ctx.measureText(staleText).width + 20);
      const sX = Math.max(12, chartW - sTw - 12);
      const sY = topPad + 12;
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = hexToRgba(fcColor, 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(sX, sY, sTw, 22, 5);
      else ctx.rect(sX, sY, sTw, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fcColor;
      ctx.fillText(staleText, sX + 10, sY + 14.5, sTw - 20);
      ctx.restore();
    }
  } else if (tab.showChronosForecast) {
    // CHRONOS-2 REAL FORECAST OVERLAY (Preserved Independent Inactive Engine)
    const chronosColor = indPal.chronosQ50 || '#A855F7';
    const chronosBandCol = indPal.chronosBand || chronosColor;

    if (hasValidChronosForecast && chronosPoints.length > 0) {
      const originOpenMs = Number(tab.chronosForecast.series?.origin_open_time_utc_ms || 0);
      let originIdx = -1;
      for (let i = visible.length - 1; i >= 0; i--) {
        const cMs = Number(visible[i].open_time_utc_ms || (visible[i].openTimeSec ? visible[i].openTimeSec * 1000 : 0));
        if (cMs === originOpenMs) {
          originIdx = i;
          break;
        }
      }

      if (originIdx >= 0) {
        const originCandle = visible[originIdx];
        const originClose = Number(originCandle.close);
        const originX = idxToX(originIdx);
        const originY = priceToY(originClose);

        const pts = chronosPoints
          .map((fp, idx) => {
            const stepNum = Number(fp.step || idx + 1);
            const x = idxToX(originIdx + stepNum);
            const q50 = Number(fp.q50_median);
            const q25 = Number(fp.q25);
            const q75 = Number(fp.q75);
            return {
              step: stepNum,
              x,
              q50,
              q25,
              q75,
              yQ50: priceToY(q50),
              yQ25: priceToY(q25),
              yQ75: priceToY(q75),
              raw: fp,
            };
          })
          .filter((p) => Number.isFinite(p.q50) && p.x <= chartW + slotW);

        if (pts.length > 0) {
          const lastPt = pts[pts.length - 1];

          ctx.save();
          // 1. Subtle future forecast zone background & vertical origin divider at last closed candle
          ctx.fillStyle = isDark ? hexToRgba(chronosColor, 0.035) : hexToRgba(chronosColor, 0.03);
          ctx.fillRect(originX, topPad, Math.max(0, Math.min(chartW, lastPt.x + slotW * 0.5) - originX), chartH);

          ctx.strokeStyle = hexToRgba(chronosColor, 0.55);
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(originX, topPad);
          ctx.lineTo(originX, topPad + chartH);
          ctx.stroke();
          ctx.setLineDash([]);

          // 2. Optional Uncertainty Band (Q25 to Q75)
          if (showChronosBand) {
            ctx.fillStyle = hexToRgba(chronosBandCol, isDark ? 0.19 : 0.15);
            ctx.beginPath();
            ctx.moveTo(originX, originY);
            for (let i = 0; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].yQ75);
            }
            for (let i = pts.length - 1; i >= 0; i--) {
              ctx.lineTo(pts[i].x, pts[i].yQ25);
            }
            ctx.closePath();
            ctx.fill();

            // Upper Q75 and Lower Q25 dashed boundary curves
            ctx.strokeStyle = hexToRgba(chronosBandCol, 0.65);
            ctx.lineWidth = 1.15;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(originX, originY);
            for (let i = 0; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].yQ75);
            }
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(originX, originY);
            for (let i = 0; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].yQ25);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            queueRightLevelLabel(
              lastPt.yQ75,
              `Q75 ${PriceFormatter.formatPrice(lastPt.q75, tab.decimals)}`,
              hexToRgba(chronosBandCol, 0.92)
            );
            queueRightLevelLabel(
              lastPt.yQ25,
              `Q25 ${PriceFormatter.formatPrice(lastPt.q25, tab.decimals)}`,
              hexToRgba(chronosBandCol, 0.92)
            );
          }

          // 3. Central Forecast Path (Q50 Median) — visually distinct from actual price
          ctx.strokeStyle = hexToRgba(chronosColor, 0.26);
          ctx.lineWidth = 4.6;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(originX, originY);
          for (let i = 0; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].yQ50);
          }
          ctx.stroke();

          ctx.strokeStyle = chronosColor;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(originX, originY);
          for (let i = 0; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].yQ50);
          }
          ctx.stroke();

          // Anchor circle on last closed candle Close & step nodes along Q50
          ctx.fillStyle = chronosColor;
          ctx.beginPath();
          ctx.arc(originX, originY, 3.6, 0, Math.PI * 2);
          ctx.fill();

          for (let i = 0; i < pts.length; i++) {
            const isMilestone = (i + 1) % 5 === 0 || i === pts.length - 1;
            if (!isMilestone) continue;
            ctx.fillStyle = i === pts.length - 1 ? '#FFFFFF' : chronosColor;
            ctx.beginPath();
            ctx.arc(pts[i].x, pts[i].yQ50, i === pts.length - 1 ? 4.0 : 2.3, 0, Math.PI * 2);
            ctx.fill();
            if (i === pts.length - 1) {
              ctx.strokeStyle = chronosColor;
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }
          }

          // Header label inside forecast zone
          const badgeTxt = `Chronos-2 Q50 (+${pts.length})`;
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          const bTw = ctx.measureText(badgeTxt).width + 12;
          const bX = Math.min(chartW - bTw - 8, Math.max(8, originX + 6));
          const bY = topPad + 10;
          ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.88)' : 'rgba(255, 255, 255, 0.92)';
          ctx.strokeStyle = hexToRgba(chronosColor, 0.75);
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bX, bY, bTw, 18, 4);
          else ctx.rect(bX, bY, bTw, 18);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = chronosColor;
          ctx.fillText(badgeTxt, bX + 6, bY + 12.5);

          queueRightLevelLabel(
            lastPt.yQ50,
            `Q50 ${PriceFormatter.formatPrice(lastPt.q50, tab.decimals)}`,
            chronosColor
          );
          ctx.restore();
        }
      }
    } else if (tab.chronosStatus === 'PROCESSING') {
      ctx.save();
      const procText =
        i18n && i18n.getCurrentLanguage() === 'fa'
          ? 'Chronos-2: در حال پردازش پیش‌بینی...'
          : 'Chronos-2: Running model...';
      ctx.font = 'bold 11px "JetBrains Mono", sans-serif';
      const pTw = ctx.measureText(procText).width + 18;
      const pX = Math.max(12, chartW - pTw - 12);
      const pY = topPad + 12;
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = hexToRgba(chronosColor, 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(pX, pY, pTw, 22, 5);
      else ctx.rect(pX, pY, pTw, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = chronosColor;
      ctx.fillText(procText, pX + 9, pY + 14.5);
      ctx.restore();
    } else if (tab.chronosStatus === 'ERROR') {
      ctx.save();
      const rawErr = String(tab.chronosError || '').trim();
      const errMsg = rawErr.length > 78 ? rawErr.slice(0, 75) + '...' : rawErr;
      const errText = errMsg
        ? `Chronos-2 Error: ${errMsg}`
        : i18n && i18n.getCurrentLanguage() === 'fa'
          ? 'Chronos-2: خطا در اجرای مدل پایتون'
          : 'Chronos-2: Execution failed';
      ctx.font = 'bold 11px "JetBrains Mono", sans-serif';
      const eTw = Math.min(chartW - 24, ctx.measureText(errText).width + 20);
      const eX = Math.max(12, chartW - eTw - 12);
      const eY = topPad + 12;
      ctx.fillStyle = isDark ? 'rgba(42, 18, 22, 0.94)' : 'rgba(254, 242, 242, 0.96)';
      ctx.strokeStyle = 'rgba(239, 83, 80, 0.9)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(eX, eY, eTw, 24, 5);
      else ctx.rect(eX, eY, eTw, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDark ? '#FCA5A5' : '#DC2626';
      ctx.fillText(errText, eX + 10, eY + 15.5, eTw - 20);
      ctx.restore();
    }
  }

  // Render Unified Right-Docked Horizontal Labels (VAH, POC, VAL, Pivots) with collision-avoidance
  if (rightLevelLabels.length > 0) {
    rightLevelLabels.sort((a, b) => a.y - b.y);
    const minGap = 15;
    const minTopY = topPad + 12 + estVolBadgeReservedTop;
    for (let i = 0; i < rightLevelLabels.length; i++) {
      if (rightLevelLabels[i].y < minTopY) {
        rightLevelLabels[i].y = minTopY;
      }
      if (i > 0 && rightLevelLabels[i].y - rightLevelLabels[i - 1].y < minGap) {
        rightLevelLabels[i].y = rightLevelLabels[i - 1].y + minGap;
      }
    }
    const maxY = topPad + chartH - 8 - estVolBadgeReservedBottom;
    if (rightLevelLabels[rightLevelLabels.length - 1].y > maxY) {
      rightLevelLabels[rightLevelLabels.length - 1].y = maxY;
      for (let i = rightLevelLabels.length - 2; i >= 0; i--) {
        if (rightLevelLabels[i + 1].y - rightLevelLabels[i].y < minGap) {
          rightLevelLabels[i].y = Math.max(minTopY, rightLevelLabels[i + 1].y - minGap);
        }
      }
    }
    ctx.save();
    ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    for (const item of rightLevelLabels) {
      const tw = ctx.measureText(item.text).width;
      const boxW = tw + 8;
      const boxH = 12;
      const boxX = chartW - boxW - 6;
      const boxY = item.y - boxH + 2;
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = hexToRgba(item.color, 0.65);
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, boxH, 3);
      else ctx.rect(boxX, boxY, boxW, boxH);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, boxX + 4, boxY + 9.2);
    }
    ctx.restore();
  }

  // MSB & OB Probability Toolkit Mini-Dashboard HUD (Smart non-overlapping quadrant inside Price Pane)
  let renderedMsbHudRect = null;
  if (tab.showMsbOb && tab.msbShowDashboard !== false && candles.length >= 15 && chartW >= 220 && chartH >= 130) {
    const msbDash = indCache.getMsbOb().dashboard;
    const msbBullCol = indPal.msbObBull || '#10B981';
    const msbBearCol = indPal.msbObBear || '#F43F5E';
    const msbHpCol = indPal.msbHpOb || '#F59E0B';
    const hudRect =
      preselectedMsbHudRect ||
      selectMsbHudPlacement({
        chartW,
        chartH,
        topPad,
        cardW: Math.min(172, Math.max(146, chartW * 0.22)),
        cardH: 88,
        visible,
        idxToX,
        priceToY,
        bodyW,
        rightLabelLaneW: rightEdgeLaneW,
        estVolBadgeRect,
        hasBottomLeftPill,
        hasVolumeProfile: Boolean(tab.showVolumeProfile && visible.length >= 5),
        vrvpMaxW: vrvpMaxProfileW,
      });
    renderedMsbHudRect = hudRect;
    const cardW = hudRect.w;
    const cardH = hudRect.h;
    const cardX = hudRect.x;
    const cardY = hudRect.y;

    ctx.save();
    // Rounded card background
    const r = 8;
    ctx.beginPath();
    ctx.moveTo(cardX + r, cardY);
    ctx.lineTo(cardX + cardW - r, cardY);
    ctx.quadraticCurveTo(cardX + cardW, cardY, cardX + cardW, cardY + r);
    ctx.lineTo(cardX + cardW, cardY + cardH - r);
    ctx.quadraticCurveTo(cardX + cardW, cardY + cardH, cardX + cardW - r, cardY + cardH);
    ctx.lineTo(cardX + r, cardY + cardH);
    ctx.quadraticCurveTo(cardX, cardY + cardH, cardX, cardY + cardH - r);
    ctx.lineTo(cardX, cardY + r);
    ctx.quadraticCurveTo(cardX, cardY, cardX + r, cardY);
    ctx.closePath();

    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Header
    ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
    ctx.textAlign = 'left';
    ctx.fillText('MSB & OB Toolkit', cardX + 9, cardY + 14);
    ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
    ctx.fillStyle = msbHpCol;
    ctx.textAlign = 'right';
    ctx.fillText(`Z≥${Number(msbDash.zScoreThreshold).toFixed(1)}`, cardX + cardW - 9, cardY + 14);

    // Subtle divider
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.09)';
    ctx.beginPath();
    ctx.moveTo(cardX + 8, cardY + 19);
    ctx.lineTo(cardX + cardW - 8, cardY + 19);
    ctx.stroke();

    const relCol =
      msbDash.reliabilityPct >= 70 ? msbBullCol : msbDash.reliabilityPct >= 45 ? msbHpCol : msbBearCol;
    const mutedCol = isDark ? '#94A3B8' : '#64748B';
    const valCol = isDark ? '#E2E8F0' : '#0F172A';

    // Row 1: Reliability
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = mutedCol;
    ctx.fillText('OB Reliability', cardX + 9, cardY + 32);
    ctx.textAlign = 'right';
    ctx.fillStyle = relCol;
    ctx.fillText(`${msbDash.reliabilityPct}%`, cardX + cardW - 9, cardY + 32);

    // Mini reliability progress bar
    const barX = cardX + 9;
    const barY = cardY + 36;
    const barW = cardW - 18;
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.10)';
    ctx.fillRect(barX, barY, barW, 3.5);
    ctx.fillStyle = relCol;
    ctx.fillRect(barX, barY, (barW * Math.max(0, Math.min(100, msbDash.reliabilityPct))) / 100, 3.5);

    // Row 2: Active HP-OBs
    ctx.textAlign = 'left';
    ctx.fillStyle = mutedCol;
    ctx.fillText('Active HP-OB', cardX + 9, cardY + 53);
    ctx.textAlign = 'right';
    ctx.fillStyle = msbHpCol;
    ctx.fillText(
      `${msbDash.activeHpObs} (↑${msbDash.activeBullHpObs}/↓${msbDash.activeBearHpObs})`,
      cardX + cardW - 9,
      cardY + 53
    );

    // Row 3: Active OBs / MSBs
    ctx.textAlign = 'left';
    ctx.fillStyle = mutedCol;
    ctx.fillText('Active OB / MSB', cardX + 9, cardY + 67);
    ctx.textAlign = 'right';
    ctx.fillStyle = valCol;
    ctx.fillText(`${msbDash.activeObs} / ${msbDash.msbCount}`, cardX + cardW - 9, cardY + 67);

    // Row 4: Live Momentum Z-Score
    const zVal = Number(msbDash.lastZScore || 0);
    const zCol =
      zVal >= msbDash.zScoreThreshold
        ? msbBullCol
        : zVal <= -msbDash.zScoreThreshold
          ? msbBearCol
          : mutedCol;
    ctx.textAlign = 'left';
    ctx.fillStyle = mutedCol;
    ctx.fillText('Mom Z-Score', cardX + 9, cardY + 81);
    ctx.textAlign = 'right';
    ctx.fillStyle = zCol;
    ctx.fillText(`${zVal >= 0 ? '+' : ''}${zVal.toFixed(2)}σ`, cardX + cardW - 9, cardY + 81);

    ctx.restore();
  }

  ctx.restore(); // End Price Pane clip

  // Separate Volume Sub-Pane
  if (showVol && volPaneH > 16) {
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, volTopY);
    ctx.lineTo(w, volTopY);
    ctx.stroke();

    let maxVol = 0;
    for (const c of visible) {
      maxVol = Math.max(maxVol, Number(c.volume || 0));
    }
    const hasVol = TechnicalIndicators.hasNonZeroVolume(visible);
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';

    if (!hasVol || maxVol <= 0) {
      ctx.fillStyle = textColor;
      ctx.fillText(
        i18n ? i18n.t('chart_volume_unavailable') : 'No volume data provided by source',
        10,
        volTopY + 15
      );
    } else {
      const volAvailH = Math.max(10, volPaneH - 18);
      visible.forEach((c, idx) => {
        const v = Number(c.volume || 0);
        if (v <= 0) return;
        const barH = Math.max(2, (v / maxVol) * volAvailH);
        const x = idxToX(idx);
        const isBull = Number(c.close) >= Number(c.open);
        ctx.fillStyle = isBull ? bullColor + '77' : bearColor + '77';
        ctx.fillRect(x - bodyW / 2, volTopY + volPaneH - barH, bodyW, barH);
      });

      ctx.fillStyle = textColor;
      ctx.fillText(PriceFormatter.formatVolume(maxVol), chartW + 6, volTopY + 12);
      ctx.fillText(PriceFormatter.formatVolume(maxVol / 2), chartW + 6, volTopY + volPaneH / 2 + 4);

      ctx.fillStyle = textColor;
      ctx.fillText('Volume', 10, volTopY + 13);
    }
  }

  // Synchronized Multi-Pane Oscillators (RSI 14, MACD 12,26,9, ATR 14)
  let currentSubTopY = volTopY + volPaneH;
  const eachOscH = oscCount > 0 ? totalOscH / oscCount : 0;
  const activeIdxGlobal =
    tab.hoverIndex !== null && tab.hoverIndex !== undefined && visible[tab.hoverIndex]
      ? startIdx + tab.hoverIndex
      : candles.length - 1;

  for (const oscType of activeOscillators) {
    const paneTop = currentSubTopY;
    const paneH = eachOscH;
    currentSubTopY += paneH;
    if (paneH < 24) continue;

    // Top border of oscillator pane
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, paneTop);
    ctx.lineTo(w, paneTop);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, paneTop, chartW, paneH);
    ctx.clip();

    if (oscType === 'RSI') {
      const rsiArr = indCache.getRsi14();
      const rsiToY = (val) => paneTop + 6 + (paneH - 12) * (1 - Math.max(0, Math.min(100, val)) / 100);
      const y70 = rsiToY(70);
      const y50 = rsiToY(50);
      const y30 = rsiToY(30);

      // 30..70 channel fill
      ctx.fillStyle = 'rgba(168, 85, 247, 0.07)';
      ctx.fillRect(0, y70, chartW, Math.max(2, y30 - y70));

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, y70);
      ctx.lineTo(chartW, y70);
      ctx.moveTo(0, y30);
      ctx.lineTo(chartW, y30);
      ctx.strokeStyle = gridColor;
      ctx.moveTo(0, y50);
      ctx.lineTo(chartW, y50);
      ctx.stroke();
      ctx.restore();

      drawSeriesLine(ctx, rsiArr, startIdx, visible.length, idxToX, rsiToY, indPal.rsi14, 1.6);

      const curRsi = rsiArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.rsi14;
      ctx.fillText(
        `RSI (14): ${curRsi !== null && curRsi !== undefined ? curRsi.toFixed(2) : '—'}`,
        10,
        paneTop + 13
      );
      ctx.restore();

      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('70', chartW + 6, y70 + 3);
      ctx.fillText('30', chartW + 6, y30 + 3);
    } else if (oscType === 'MACD') {
      const { macd: macdArr, macdLine, sigLine } = indCache.getMacd();
      let maxAbs = 0.0001;
      for (let idx = 0; idx < visible.length; idx++) {
        const item = macdArr[startIdx + idx];
        if (!item) continue;
        if (item.macd !== null) maxAbs = Math.max(maxAbs, Math.abs(item.macd));
        if (item.signal !== null) maxAbs = Math.max(maxAbs, Math.abs(item.signal));
        if (item.histogram !== null) maxAbs = Math.max(maxAbs, Math.abs(item.histogram));
      }
      const macdToY = (val) =>
        paneTop + 6 + (paneH - 12) * (0.5 - Math.max(-maxAbs, Math.min(maxAbs, val)) / (2 * maxAbs));
      const zeroY = macdToY(0);

      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, zeroY);
      ctx.lineTo(chartW, zeroY);
      ctx.stroke();

      // Histogram bars
      for (let idx = 0; idx < visible.length; idx++) {
        const item = macdArr[startIdx + idx];
        if (!item || item.histogram === null) continue;
        const x = idxToX(idx);
        const hy = macdToY(item.histogram);
        const topBar = Math.min(zeroY, hy);
        const barH = Math.max(1.5, Math.abs(hy - zeroY));
        ctx.fillStyle = item.histogram >= 0 ? hexToRgba(indPal.macdHistBull, 0.55) : hexToRgba(indPal.macdHistBear, 0.55);
        ctx.fillRect(x - bodyW / 2, topBar, bodyW, barH);
      }

      drawSeriesLine(ctx, macdLine, startIdx, visible.length, idxToX, macdToY, indPal.macdLine, 1.5);
      drawSeriesLine(ctx, sigLine, startIdx, visible.length, idxToX, macdToY, indPal.macdSignal, 1.4);

      const curM = macdArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.macdLine;
      const mStr = curM && curM.macd !== null ? curM.macd.toFixed(tab.decimals) : '—';
      const sStr = curM && curM.signal !== null ? curM.signal.toFixed(tab.decimals) : '—';
      const hStr = curM && curM.histogram !== null ? curM.histogram.toFixed(tab.decimals) : '—';
      ctx.fillText(`MACD (12,26,9): ${mStr}  Sig: ${sStr}  Hist: ${hStr}`, 10, paneTop + 13);
      ctx.restore();

      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('0.00', chartW + 6, zeroY + 3);
    } else if (oscType === 'ATR') {
      const atrArr = indCache.getAtr14();
      let minA = Infinity;
      let maxA = -Infinity;
      for (let idx = 0; idx < visible.length; idx++) {
        const v = atrArr[startIdx + idx];
        if (v !== null && v !== undefined) {
          minA = Math.min(minA, v);
          maxA = Math.max(maxA, v);
        }
      }
      if (!isFinite(minA) || !isFinite(maxA) || maxA <= minA) {
        minA = 0;
        maxA = 1;
      }
      const spanA = Math.max(1e-8, maxA - minA);
      const atrToY = (val) => paneTop + 8 + (paneH - 16) * (1 - (val - minA) / spanA);

      drawSeriesLine(ctx, atrArr, startIdx, visible.length, idxToX, atrToY, indPal.atr14, 1.6);

      const curAtr = atrArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.atr14;
      ctx.fillText(
        `ATR (14): ${curAtr !== null && curAtr !== undefined ? PriceFormatter.formatPrice(curAtr, tab.decimals) : '—'}`,
        10,
        paneTop + 13
      );
      ctx.restore();

      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText(PriceFormatter.formatPrice(maxA, tab.decimals), chartW + 6, paneTop + 12);
      ctx.fillText(PriceFormatter.formatPrice(minA, tab.decimals), chartW + 6, paneTop + paneH - 4);
    } else if (oscType === 'ADX') {
      const adxArr = indCache.getAdx14();
      const adxToY = (val) => paneTop + 6 + (paneH - 12) * (1 - Math.max(0, Math.min(100, val)) / 100);
      const y25 = adxToY(25);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, y25);
      ctx.lineTo(chartW, y25);
      ctx.stroke();
      ctx.restore();

      const adxLine = adxArr.map((x) => (x ? x.adx : null));
      const pDiLine = adxArr.map((x) => (x ? x.plusDi : null));
      const mDiLine = adxArr.map((x) => (x ? x.minusDi : null));
      drawSeriesLine(ctx, pDiLine, startIdx, visible.length, idxToX, adxToY, indPal.plusDi, 1.2);
      drawSeriesLine(ctx, mDiLine, startIdx, visible.length, idxToX, adxToY, indPal.minusDi, 1.2);
      drawSeriesLine(ctx, adxLine, startIdx, visible.length, idxToX, adxToY, indPal.adxLine, 1.7);

      const cur = adxArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.adxLine;
      ctx.fillText(
        `ADX(14): ${cur ? cur.adx.toFixed(1) : '—'} +DI:${cur ? cur.plusDi.toFixed(1) : '—'} -DI:${cur ? cur.minusDi.toFixed(1) : '—'}`,
        10,
        paneTop + 13
      );
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('25', chartW + 6, y25 + 3);
    } else if (oscType === 'STOCH') {
      const stArr = indCache.getStoch14();
      const stToY = (val) => paneTop + 6 + (paneH - 12) * (1 - Math.max(0, Math.min(100, val)) / 100);
      const y80 = stToY(80);
      const y20 = stToY(20);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, y80);
      ctx.lineTo(chartW, y80);
      ctx.moveTo(0, y20);
      ctx.lineTo(chartW, y20);
      ctx.stroke();
      ctx.restore();

      const kLine = stArr.map((x) => (x ? x.k : null));
      const dLine = stArr.map((x) => (x ? x.d : null));
      drawSeriesLine(ctx, kLine, startIdx, visible.length, idxToX, stToY, indPal.stochK, 1.5);
      drawSeriesLine(ctx, dLine, startIdx, visible.length, idxToX, stToY, indPal.stochD, 1.3);

      const cur = stArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.stochK;
      ctx.fillText(
        `Stoch(14,3,3): %K ${cur ? cur.k.toFixed(1) : '—'} %D ${cur && cur.d !== null ? cur.d.toFixed(1) : '—'}`,
        10,
        paneTop + 13
      );
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('80', chartW + 6, y80 + 3);
      ctx.fillText('20', chartW + 6, y20 + 3);
    } else if (oscType === 'CCI') {
      const cciArr = indCache.getCci20();
      let maxAbs = 150;
      for (let idx = 0; idx < visible.length; idx++) {
        const v = cciArr[startIdx + idx];
        if (v !== null && v !== undefined) maxAbs = Math.max(maxAbs, Math.abs(v));
      }
      const cciToY = (val) => paneTop + 6 + (paneH - 12) * (0.5 - Math.max(-maxAbs, Math.min(maxAbs, val)) / (2 * maxAbs));
      const y100 = cciToY(100);
      const yN100 = cciToY(-100);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, y100);
      ctx.lineTo(chartW, y100);
      ctx.moveTo(0, yN100);
      ctx.lineTo(chartW, yN100);
      ctx.stroke();
      ctx.restore();

      drawSeriesLine(ctx, cciArr, startIdx, visible.length, idxToX, cciToY, indPal.cci20, 1.5);
      const cur = cciArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.cci20;
      ctx.fillText(`CCI(20): ${cur !== null && cur !== undefined ? cur.toFixed(1) : '—'}`, 10, paneTop + 13);
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('+100', chartW + 6, y100 + 3);
      ctx.fillText('-100', chartW + 6, yN100 + 3);
    } else if (oscType === 'WILLR') {
      const wrArr = indCache.getWillR14();
      const wrToY = (val) => paneTop + 6 + (paneH - 12) * (Math.abs(Math.max(-100, Math.min(0, val))) / 100);
      const y20 = wrToY(-20);
      const y80 = wrToY(-80);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, y20);
      ctx.lineTo(chartW, y20);
      ctx.moveTo(0, y80);
      ctx.lineTo(chartW, y80);
      ctx.stroke();
      ctx.restore();

      drawSeriesLine(ctx, wrArr, startIdx, visible.length, idxToX, wrToY, indPal.willr14, 1.5);
      const cur = wrArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.willr14;
      ctx.fillText(`Will%R(14): ${cur !== null && cur !== undefined ? cur.toFixed(1) : '—'}`, 10, paneTop + 13);
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('-20', chartW + 6, y20 + 3);
      ctx.fillText('-80', chartW + 6, y80 + 3);
    } else if (oscType === 'OBV') {
      const obvArr = indCache.getObv();
      let minO = Infinity;
      let maxO = -Infinity;
      for (let idx = 0; idx < visible.length; idx++) {
        const v = obvArr[startIdx + idx];
        if (v !== null && v !== undefined) {
          minO = Math.min(minO, v);
          maxO = Math.max(maxO, v);
        }
      }
      if (!isFinite(minO) || !isFinite(maxO) || maxO <= minO) {
        minO = 0;
        maxO = 1;
      }
      const spanO = Math.max(1e-6, maxO - minO);
      const obvToY = (val) => paneTop + 8 + (paneH - 16) * (1 - (val - minO) / spanO);
      drawSeriesLine(ctx, obvArr, startIdx, visible.length, idxToX, obvToY, indPal.obv, 1.6);
      const cur = obvArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.obv;
      ctx.fillText(`OBV: ${cur !== null && cur !== undefined ? PriceFormatter.formatVolume(cur) : '—'}`, 10, paneTop + 13);
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText(PriceFormatter.formatVolume(maxO), chartW + 6, paneTop + 12);
    } else if (oscType === 'CMF') {
      const cmfArr = indCache.getCmf20();
      const maxAbs = 0.5;
      const cmfToY = (val) => paneTop + 6 + (paneH - 12) * (0.5 - Math.max(-maxAbs, Math.min(maxAbs, val)) / (2 * maxAbs));
      const zeroY = cmfToY(0);
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, zeroY);
      ctx.lineTo(chartW, zeroY);
      ctx.stroke();

      for (let idx = 0; idx < visible.length; idx++) {
        const v = cmfArr[startIdx + idx];
        if (v === null || v === undefined) continue;
        const x = idxToX(idx);
        const y = cmfToY(v);
        ctx.fillStyle = v >= 0 ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)';
        ctx.fillRect(x - bodyW / 2, Math.min(zeroY, y), bodyW, Math.max(1.5, Math.abs(y - zeroY)));
      }
      drawSeriesLine(ctx, cmfArr, startIdx, visible.length, idxToX, cmfToY, indPal.cmf20, 1.4);
      const cur = cmfArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.cmf20;
      ctx.fillText(`CMF(20): ${cur !== null && cur !== undefined ? cur.toFixed(3) : '—'}`, 10, paneTop + 13);
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('0.0', chartW + 6, zeroY + 3);
    } else if (oscType === 'ROC') {
      const rocArr = indCache.getRoc12();
      let maxAbs = 1;
      for (let idx = 0; idx < visible.length; idx++) {
        const v = rocArr[startIdx + idx];
        if (v !== null && v !== undefined) maxAbs = Math.max(maxAbs, Math.abs(v));
      }
      const rocToY = (val) => paneTop + 6 + (paneH - 12) * (0.5 - Math.max(-maxAbs, Math.min(maxAbs, val)) / (2 * maxAbs));
      const zeroY = rocToY(0);
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, zeroY);
      ctx.lineTo(chartW, zeroY);
      ctx.stroke();

      drawSeriesLine(ctx, rocArr, startIdx, visible.length, idxToX, rocToY, indPal.roc12, 1.5);
      const cur = rocArr[activeIdxGlobal];
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = indPal.roc12;
      ctx.fillText(`ROC(12): ${cur !== null && cur !== undefined ? cur.toFixed(2) + '%' : '—'}`, 10, paneTop + 13);
      ctx.restore();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.fillText('0%', chartW + 6, zeroY + 3);
    } else {
      ctx.restore();
    }
  }

  // Last Closed Price Right-Axis Current Price Pill + Live UTC Countdown Pill
  const lastCandle = candles[candles.length - 1];
  const lastClose = Number(lastCandle.close);
  const lastY = priceToY(lastClose);
  const isLastBull = lastClose >= Number(lastCandle.open);
  const pillBg = isLastBull ? bullColor : bearColor;

  if (lastY >= topPad && lastY <= topPad + chartH) {
    const countdownStr =
      prefs.showCountdownToBarClose !== false
        ? computeCandleCountdownLabel(lastCandle.openTimeSec, tab.timeframe, tab.symbolCode)
        : '';
    const pillH = countdownStr ? 30 : 20;
    const pillTop = Math.max(topPad, Math.min(topPad + chartH - pillH, lastY - 10));

    ctx.fillStyle = pillBg;
    ctx.fillRect(chartW, pillTop, rightAxisW, pillH);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(PriceFormatter.formatPrice(lastClose, tab.decimals), chartW + 6, pillTop + 13);

    if (countdownStr) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillText(countdownStr, chartW + 6, pillTop + 25);
    }
  }

  // ENG-02: Read-only Live Quote Pill (dashed line removed)
  if (tab.liveQuoteMode === 'LIVE_TICK' && Number.isFinite(Number(tab.liveQuotePrice))) {
    const liveP = Number(tab.liveQuotePrice);
    const liveY = priceToY(liveP);
    if (liveY >= topPad && liveY <= topPad + chartH && Math.abs(liveP - lastClose) > 1e-8) {
      const livePillTop = Math.max(topPad, Math.min(topPad + chartH - 18, liveY - 9));
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(chartW, livePillTop, rightAxisW, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(PriceFormatter.formatPrice(liveP, tab.decimals), chartW + 6, livePillTop + 12);
    }
  }

  // User Drawings
  const drawings = tab.drawings || [];
  const visibleTimestamps = visible.map((c) =>
    Number(c.open_time_utc_ms || (c.openTimeSec ? c.openTimeSec * 1000 : 0))
  );
  const stepMs = PriceFormatter.stepMilliseconds(tab.timeframe);
  const timeToX = (tMs) => DrawingGeometry.timeUtcToX(Number(tMs), visibleTimestamps, stepMs, 0, candlesPlotW);
  const xToTime = (xPx) => DrawingGeometry.xToTimeUtc(xPx, visibleTimestamps, stepMs, 0, candlesPlotW, tab.timeframe);
  const spec = getInstrumentSpec(tab.symbolCode, tab.provider);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, topPad, chartW, chartH);
  ctx.clip();

  drawings.forEach((d) => {
    if (!d || d.visible === false) return;
    const isSel = tab.selectedDrawingId === d.id;
    const isHLine = d.type === 'hline' || d.type === 'horizontal_line';
    const isVLine = d.type === 'vline' || d.type === 'vertical_line';
    const isTrend = d.type === 'trend' || d.type === 'trend_line';
    const strokeCol =
      d.colorHex ||
      (isHLine
        ? prefs.hLineColor || '#F59E0B'
        : isVLine
          ? prefs.vLineColor || '#A855F7'
          : prefs.trendColor || '#2962FF');
    const baseW = Number(d.lineWidthPx || d.strokeWidthPx || d.strokeWidthDp || 2);
    ctx.strokeStyle = isSel ? '#FFFFFF' : strokeCol;
    ctx.lineWidth = isSel ? baseW + 1.2 : baseW;

    if (isHLine) {
      const pVal = Number(d.price1 !== undefined ? d.price1 : d.price);
      const y = priceToY(pVal);
      if (y >= topPad && y <= topPad + chartH) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(chartW, y);
        ctx.stroke();
        if (d.label) {
          ctx.fillStyle = strokeCol;
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillText(d.label, 12, Math.max(topPad + 12, y - 4));
        }
      }
    } else if (isVLine) {
      const tMs = Number(d.timeUtcMillis || (d.time1EpochSec ? d.time1EpochSec * 1000 : 0));
      const x = timeToX(tMs);
      if (x >= 0 && x <= chartW) {
        ctx.beginPath();
        ctx.moveTo(x, topPad);
        ctx.lineTo(x, topPad + chartH);
        ctx.stroke();
      }
    } else if (isTrend) {
      const t1Ms = Number(d.startTimeUtcMillis || (d.time1EpochSec ? d.time1EpochSec * 1000 : 0));
      const t2Ms = Number(d.endTimeUtcMillis || (d.time2EpochSec ? d.time2EpochSec * 1000 : 0));
      const p1 = Number(d.startPrice !== undefined ? d.startPrice : d.price1);
      const p2 = Number(d.endPrice !== undefined ? d.endPrice : d.price2);
      const x1 = timeToX(t1Ms);
      const x2 = timeToX(t2Ms);
      const y1 = priceToY(p1);
      const y2 = priceToY(p2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else if (d.type === 'fib' || d.type === 'fib_retracement') {
      const t1Ms = Number(d.startTimeUtcMillis || (d.time1EpochSec ? d.time1EpochSec * 1000 : 0));
      const t2Ms = Number(d.endTimeUtcMillis || (d.time2EpochSec ? d.time2EpochSec * 1000 : 0));
      const p1 = Number(d.startPrice !== undefined ? d.startPrice : d.price1);
      const p2 = Number(d.endPrice !== undefined ? d.endPrice : d.price2);
      const x1 = timeToX(t1Ms);
      const x2 = timeToX(t2Ms);
      const y1 = priceToY(p1);
      const y2 = priceToY(p2);
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2, minX + 50);

      const levels = DrawingGeometry.computeFibLevels(p1, p2);
      const p05 = levels.find((l) => l.ratio === 0.5)?.price || p1;
      const p0618 = levels.find((l) => l.ratio === 0.618)?.price || p2;
      const y05 = priceToY(p05);
      const y0618 = priceToY(p0618);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.20)';
      ctx.fillRect(minX, Math.min(y05, y0618), maxX - minX, Math.max(2, Math.abs(y0618 - y05)));

      const p0382 = levels.find((l) => l.ratio === 0.382)?.price;
      if (p0382 !== undefined) {
        const y0382 = priceToY(p0382);
        ctx.fillStyle = 'rgba(38, 166, 154, 0.10)';
        ctx.fillRect(minX, Math.min(y0382, y05), maxX - minX, Math.max(2, Math.abs(y05 - y0382)));
      }

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();

      levels.forEach((lvl) => {
        const ly = priceToY(lvl.price);
        const isGolden = lvl.ratio === 0.5 || lvl.ratio === 0.618;
        ctx.strokeStyle = isGolden ? '#F59E0B' : isSel ? '#FFFFFF' : strokeCol;
        ctx.lineWidth = isGolden ? baseW + 0.4 : baseW;
        ctx.beginPath();
        ctx.moveTo(minX, ly);
        ctx.lineTo(maxX, ly);
        ctx.stroke();

        ctx.fillStyle = isGolden ? '#F59E0B' : '#758696';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(lvl.label, minX + 4, ly - 3);
      });
    } else if (d.type === 'long_position' || d.type === 'short_position') {
      const isLong = d.type === 'long_position';
      const x1 = timeToX(d.startTimeUtcMillis);
      const x2 = timeToX(d.endTimeUtcMillis);
      const leftX = Math.min(x1, x2);
      const rightX = Math.max(x1, x2, leftX + 50);
      const boxW = rightX - leftX;
      const yEntry = priceToY(d.entryPrice);
      const yTarget = priceToY(d.targetPrice);
      const yStop = priceToY(d.stopPrice);

      const targetTop = isLong ? Math.min(yTarget, yEntry) : Math.min(yEntry, yTarget);
      const targetH = Math.max(2, Math.abs(yEntry - yTarget));
      ctx.fillStyle = 'rgba(38, 166, 154, 0.22)';
      ctx.fillRect(leftX, targetTop, boxW, targetH);
      ctx.strokeStyle = '#26A69A';
      ctx.lineWidth = baseW + 0.5;
      ctx.beginPath();
      ctx.moveTo(leftX, yTarget);
      ctx.lineTo(rightX, yTarget);
      ctx.stroke();

      const stopTop = isLong ? Math.min(yEntry, yStop) : Math.min(yStop, yEntry);
      const stopH = Math.max(2, Math.abs(yStop - yEntry));
      ctx.fillStyle = 'rgba(239, 83, 80, 0.22)';
      ctx.fillRect(leftX, stopTop, boxW, stopH);
      ctx.strokeStyle = '#EF5350';
      ctx.lineWidth = baseW + 0.5;
      ctx.beginPath();
      ctx.moveTo(leftX, yStop);
      ctx.lineTo(rightX, yStop);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = baseW;
      ctx.beginPath();
      ctx.moveTo(leftX, yEntry);
      ctx.lineTo(rightX, yEntry);
      ctx.stroke();

      const risk = Math.abs(d.stopPrice - d.entryPrice);
      const reward = Math.abs(d.targetPrice - d.entryPrice);
      const rr = risk > 1e-8 ? (reward / risk).toFixed(2) : '1.00';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.fillText(`${isLong ? 'Long' : 'Short'} · R/R: ${rr}`, leftX + 4, yEntry - 4);
    } else {
      const anchors = DrawingGeometry.extractAnchors(d);
      if (anchors.length > 0) {
        const lineCol = isSel ? '#FFFFFF' : strokeCol;
        if (d.type === 'avwap') {
          const pts = DrawingGeometry.computeAnchoredVwap(candles, anchors[0].timeUtcMillis);
          if (pts.length > 0) {
            ctx.strokeStyle = lineCol;
            ctx.lineWidth = baseW + 0.3;
            ctx.beginPath();
            pts.forEach((pt, idx) => {
              const px = timeToX(pt.timeUtcMillis);
              const py = priceToY(pt.price);
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.stroke();
            const firstPt = pts[0];
            ctx.fillStyle = lineCol;
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.fillText('AVWAP', timeToX(firstPt.timeUtcMillis) + 4, priceToY(firstPt.price) - 6);
          }
        } else if (d.type === 'regression_channel' && anchors.length >= 2) {
          const reg = DrawingGeometry.computeRegressionChannel(
            candles,
            anchors[0].timeUtcMillis,
            anchors[1].timeUtcMillis,
            anchors[0].price,
            anchors[1].price
          );
          const x1 = timeToX(reg.startTimeMs);
          const x2 = timeToX(reg.endTimeMs);
          const yMid1 = priceToY(reg.midStart);
          const yMid2 = priceToY(reg.midEnd);
          const yUp1 = priceToY(reg.midStart + 2 * reg.stdDev);
          const yUp2 = priceToY(reg.midEnd + 2 * reg.stdDev);
          const yDn1 = priceToY(reg.midStart - 2 * reg.stdDev);
          const yDn2 = priceToY(reg.midEnd - 2 * reg.stdDev);

          ctx.fillStyle = 'rgba(41, 98, 255, 0.12)';
          ctx.beginPath();
          ctx.moveTo(x1, yUp1);
          ctx.lineTo(x2, yUp2);
          ctx.lineTo(x2, yDn2);
          ctx.lineTo(x1, yDn1);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = lineCol;
          ctx.lineWidth = baseW;
          ctx.beginPath();
          ctx.moveTo(x1, yUp1);
          ctx.lineTo(x2, yUp2);
          ctx.moveTo(x1, yDn1);
          ctx.lineTo(x2, yDn2);
          ctx.stroke();

          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(x1, yMid1);
          ctx.lineTo(x2, yMid2);
          ctx.stroke();
          ctx.restore();
        } else if (d.type === 'frvp' && anchors.length >= 2) {
          const loT = Math.min(anchors[0].timeUtcMillis, anchors[1].timeUtcMillis);
          const hiT = Math.max(anchors[0].timeUtcMillis, anchors[1].timeUtcMillis);
          const rangeCandles = candles.filter((c) => {
            const t = Number(c.open_time_utc_ms || (c.openTimeSec ? c.openTimeSec * 1000 : 0));
            return t >= loT && t <= hiT;
          });
          const x1 = timeToX(loT);
          const x2 = Math.max(x1 + 36, timeToX(hiT));
          const vp = TechnicalIndicators.computeVolumeProfile(rangeCandles, 24, 0.7, spec.volumeType);
          ctx.fillStyle = 'rgba(41, 98, 255, 0.06)';
          ctx.fillRect(x1, topPad, x2 - x1, chartH);
          ctx.strokeStyle = lineCol;
          ctx.strokeRect(x1, topPad, x2 - x1, chartH);
          if (vp && Array.isArray(vp.bins)) {
            const maxBarW = Math.max(24, (x2 - x1) * 0.55);
            vp.bins.forEach((b) => {
              const yT = priceToY(b.high);
              const yB = priceToY(b.low);
              const bh = Math.max(1.5, Math.abs(yB - yT) - 0.8);
              const bw = Math.max(2, b.normWidth * maxBarW);
              ctx.fillStyle = b.isPoc
                ? 'rgba(245, 158, 11, 0.78)'
                : b.inValueArea
                  ? 'rgba(56, 189, 248, 0.45)'
                  : 'rgba(148, 163, 184, 0.25)';
              ctx.fillRect(x1, Math.min(yT, yB), bw, bh);
            });
            const pocY = priceToY(vp.pocPrice);
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x1, pocY);
            ctx.lineTo(x2, pocY);
            ctx.stroke();
            ctx.fillStyle = '#F59E0B';
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.fillText('FRVP POC', x1 + 4, pocY - 3);
          }
        } else if (d.type === 'gann_fan' && anchors.length >= 2) {
          const x1 = timeToX(anchors[0].timeUtcMillis);
          const y1 = priceToY(anchors[0].price);
          const x2 = timeToX(anchors[1].timeUtcMillis);
          const y2 = priceToY(anchors[1].price);
          const dx = Math.abs(x2 - x1) < 2 ? 40 : x2 - x1;
          const dy = y2 - y1;
          const dirSign = dx >= 0 ? 1 : -1;
          const targetEdgeX = dirSign >= 0 ? chartW + 40 : -40;
          const scaleT = (targetEdgeX - x1) / dx;
          DrawingGeometry.gannAngleSpecs().forEach((g) => {
            const endY = y1 + g.mult * dy * scaleT;
            ctx.strokeStyle = g.label === '1x1' ? '#F59E0B' : lineCol;
            ctx.lineWidth = g.label === '1x1' ? baseW + 0.5 : Math.max(1, baseW - 0.4);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(targetEdgeX, endY);
            ctx.stroke();
            const lblX = Math.max(8, Math.min(chartW - 28, x1 + (x2 - x1) * 0.9));
            const lblY = Math.max(topPad + 12, Math.min(topPad + chartH - 6, y1 + g.mult * dy * 0.9));
            ctx.fillStyle = g.label === '1x1' ? '#F59E0B' : lineCol;
            ctx.font = '600 8.5px "JetBrains Mono", monospace';
            ctx.fillText(g.label, lblX, lblY);
          });
        } else if (d.type === 'gann_box' && anchors.length >= 2) {
          const x1 = timeToX(anchors[0].timeUtcMillis);
          const y1 = priceToY(anchors[0].price);
          const x2 = timeToX(anchors[1].timeUtcMillis);
          const y2 = priceToY(anchors[1].price);
          const minX = Math.min(x1, x2);
          const maxX = Math.max(x1, x2);
          const minY = Math.min(y1, y2);
          const maxY = Math.max(y1, y2);
          const wBox = maxX - minX;
          const hBox = maxY - minY;
          ctx.fillStyle = 'rgba(168, 85, 247, 0.06)';
          ctx.fillRect(minX, minY, wBox, hBox);
          const ratios = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1.0];
          ratios.forEach((r) => {
            const isMid = r === 0.5 || r === 0 || r === 1;
            ctx.strokeStyle = r === 0.5 ? '#F59E0B' : lineCol;
            ctx.lineWidth = isMid ? baseW : 1;
            const gy = minY + r * hBox;
            const gx = minX + r * wBox;
            ctx.beginPath();
            ctx.moveTo(minX, gy);
            ctx.lineTo(maxX, gy);
            ctx.moveTo(gx, minY);
            ctx.lineTo(gx, maxY);
            ctx.stroke();
          });
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = lineCol;
          ctx.beginPath();
          ctx.moveTo(minX, minY);
          ctx.lineTo(maxX, maxY);
          ctx.moveTo(minX, maxY);
          ctx.lineTo(maxX, minY);
          ctx.stroke();
          ctx.restore();
        } else if (d.type === 'pitchfork' && anchors.length >= 3) {
          const pf = DrawingGeometry.computePitchforkGeometry(anchors, d.variant || 'original');
          if (pf) {
            const hx = timeToX(pf.handle.timeUtcMillis);
            const hy = priceToY(pf.handle.price);
            const tx = timeToX(pf.target.timeUtcMillis);
            const ty = priceToY(pf.target.price);
            const bx = timeToX(pf.b.timeUtcMillis);
            const by = priceToY(pf.b.price);
            const cx = timeToX(pf.c.timeUtcMillis);
            const cy = priceToY(pf.c.price);
            const dx = Math.abs(tx - hx) < 1 ? 1 : tx - hx;
            const dy = ty - hy;
            const extFactor = (chartW - hx) / dx;
            const extLen = Math.max(1.5, extFactor);

            // Channel fill between B and C rays
            ctx.fillStyle = 'rgba(41, 98, 255, 0.10)';
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + dx * extLen, by + dy * extLen);
            ctx.lineTo(cx + dx * extLen, cy + dy * extLen);
            ctx.lineTo(cx, cy);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = lineCol;
            ctx.lineWidth = baseW;
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + dx * extLen, hy + dy * extLen);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + dx * extLen, by + dy * extLen);
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + dx * extLen, cy + dy * extLen);
            ctx.moveTo(bx, by);
            ctx.lineTo(cx, cy);
            ctx.stroke();
            ctx.fillStyle = lineCol;
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.fillText(`PF (${pf.variant})`, hx + 4, hy - 5);
          }
        } else if (d.type === 'fib_time_zone' && anchors.length >= 2) {
          const zones = DrawingGeometry.computeFibTimeZones(
            anchors[0].timeUtcMillis,
            anchors[1].timeUtcMillis,
            stepMs
          );
          zones.forEach((z) => {
            const x = timeToX(z.timeUtcMillis);
            if (x >= 0 && x <= chartW) {
              ctx.strokeStyle = z.fib === 1 || z.fib === 8 ? '#F59E0B' : lineCol;
              ctx.lineWidth = baseW;
              ctx.beginPath();
              ctx.moveTo(x, topPad);
              ctx.lineTo(x, topPad + chartH);
              ctx.stroke();
              ctx.fillStyle = '#F59E0B';
              ctx.font = 'bold 9px "JetBrains Mono", monospace';
              ctx.fillText(String(z.fib), x + 3, topPad + 14);
            }
          });
        } else if (d.type === 'cyclic_lines' && anchors.length >= 2) {
          const t0 = Number(anchors[0].timeUtcMillis);
          const dt = Math.max(stepMs, Math.abs(Number(anchors[1].timeUtcMillis) - t0));
          for (let k = -20; k <= 40; k++) {
            const x = timeToX(t0 + k * dt);
            if (x >= 0 && x <= chartW) {
              ctx.strokeStyle = lineCol;
              ctx.lineWidth = baseW;
              ctx.beginPath();
              ctx.moveTo(x, topPad);
              ctx.lineTo(x, topPad + chartH);
              ctx.stroke();
            }
          }
        } else if (d.type === 'fib_speed_fan' && anchors.length >= 2) {
          const x1 = timeToX(anchors[0].timeUtcMillis);
          const y1 = priceToY(anchors[0].price);
          const x2 = timeToX(anchors[1].timeUtcMillis);
          const y2 = priceToY(anchors[1].price);
          const dx = x2 - x1;
          const dy = y2 - y1;
          const ext = Math.max(1.8, Math.abs(dx) > 4 ? (chartW - x1) / dx : 2);
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
          ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(dx), Math.abs(dy));
          ctx.restore();
          [0.236, 0.382, 0.5, 0.618, 0.786, 1.0].forEach((r) => {
            const isGold = r === 0.5 || r === 0.618;
            ctx.strokeStyle = isGold ? '#F59E0B' : lineCol;
            ctx.lineWidth = isGold ? baseW + 0.3 : Math.max(1, baseW - 0.3);
            const ryY = y1 + r * dy;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + dx * ext, y1 + (ryY - y1) * ext);
            ctx.stroke();
            if (r < 1.0) {
              const rxX = x1 + r * dx;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x1 + (rxX - x1) * ext, y1 + dy * ext);
              ctx.stroke();
            }
          });
        } else if ((d.type === 'abcd_pattern' && anchors.length >= 4) || (d.type === 'xabcd_pattern' && anchors.length >= 5)) {
          const pts = anchors.map((a) => ({ x: timeToX(a.timeUtcMillis), y: priceToY(a.price) }));
          const labels = d.type === 'abcd_pattern' ? ['A', 'B', 'C', 'D'] : ['X', 'A', 'B', 'C', 'D'];
          ctx.fillStyle = 'rgba(41, 98, 255, 0.14)';
          if (pts.length === 4) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            ctx.lineTo(pts[1].x, pts[1].y);
            ctx.lineTo(pts[2].x, pts[2].y);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(pts[1].x, pts[1].y);
            ctx.lineTo(pts[2].x, pts[2].y);
            ctx.lineTo(pts[3].x, pts[3].y);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            ctx.lineTo(pts[1].x, pts[1].y);
            ctx.lineTo(pts[2].x, pts[2].y);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(pts[2].x, pts[2].y);
            ctx.lineTo(pts[3].x, pts[3].y);
            ctx.lineTo(pts[4].x, pts[4].y);
            ctx.closePath();
            ctx.fill();
          }
          ctx.strokeStyle = lineCol;
          ctx.lineWidth = baseW;
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
          const ratios = DrawingGeometry.computeHarmonicRatios(anchors);
          ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
          pts.forEach((p, idx) => {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(labels[idx], p.x - 3, p.y - 7);
          });
          if (ratios.bcAb) {
            const mx = (pts[0].x + pts[2].x) / 2;
            const my = (pts[0].y + pts[2].y) / 2;
            ctx.fillStyle = '#F59E0B';
            ctx.fillText(ratios.bcAb.toFixed(3), mx, my);
          }
          if (ratios.cdBc) {
            const pEnd = pts[pts.length - 1];
            const pPrev2 = pts[pts.length - 3];
            ctx.fillStyle = '#F59E0B';
            ctx.fillText(ratios.cdBc.toFixed(3), (pEnd.x + pPrev2.x) / 2, (pEnd.y + pPrev2.y) / 2);
          }
        } else if (d.type === 'head_shoulders' && anchors.length >= 5) {
          const pts = anchors.map((a) => ({ x: timeToX(a.timeUtcMillis), y: priceToY(a.price) }));
          const labels = ['LS', 'NL', 'H', 'NR', 'RS'];
          // Neckline through pts[1] & pts[3]
          const nx1 = pts[1].x;
          const ny1 = pts[1].y;
          const nx2 = pts[3].x;
          const ny2 = pts[3].y;
          ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = lineCol;
          ctx.lineWidth = baseW;
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();

          ctx.strokeStyle = '#EF5350';
          ctx.lineWidth = baseW + 0.3;
          const ndx = nx2 - nx1 || 1;
          const ndy = ny2 - ny1;
          ctx.beginPath();
          ctx.moveTo(nx1 - ndx * 0.4, ny1 - ndy * 0.4);
          ctx.lineTo(nx2 + ndx * 0.8, ny2 + ndy * 0.8);
          ctx.stroke();

          // Measured height dashed vertical guide at Head (pts[2])
          const tFrac = (pts[2].x - nx1) / ndx;
          const neckAtHeadY = ny1 + tFrac * ndy;
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(pts[2].x, pts[2].y);
          ctx.lineTo(pts[2].x, neckAtHeadY);
          ctx.stroke();
          ctx.restore();

          ctx.font = 'bold 9px "JetBrains Mono", monospace';
          pts.forEach((p, idx) => {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(labels[idx], p.x - 6, p.y - 7);
          });
        }

        // Anchor handles for Phase 2 drawings
        anchors.forEach((a) => {
          const ax = timeToX(a.timeUtcMillis);
          const ay = priceToY(a.price);
          ctx.fillStyle = lineCol;
          ctx.beginPath();
          ctx.arc(ax, ay, isSel ? 5 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }
  });

  // Pending anchors live preview
  const pending = Array.isArray(tab.pendingAnchors) && tab.pendingAnchors.length > 0
    ? tab.pendingAnchors
    : tab.pendingTrendStart
      ? [{ timeUtcMillis: tab.pendingTrendStart.timeUtcMillis, price: tab.pendingTrendStart.price1 }]
      : [];
  if (pending.length > 0) {
    const pCol = tab.activeDrawingColorHex || '#2962FF';
    ctx.strokeStyle = pCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pending.forEach((pt, idx) => {
      const px = timeToX(pt.timeUtcMillis);
      const py = priceToY(pt.price);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    pending.forEach((pt, idx) => {
      const px = timeToX(pt.timeUtcMillis);
      const py = priceToY(pt.price);
      ctx.fillStyle = pCol;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.fillText(String(idx + 1), px + 6, py - 4);
    });
  }

  ctx.restore();

  // Crosshair (Vertical + Horizontal + Price Pill + Adaptive Time Pill, including future Forecast slots)
  const hoverForecastPoints = hasValidStructuralForecast
    ? structuralPoints
    : hasValidChronosForecast
      ? chronosPoints
      : [];
  const hoverForecastColor = hasValidStructuralForecast
    ? indPal.structuralForecastPath || '#8B5CF6'
    : indPal.chronosQ50 || '#A855F7';
  const maxInteractiveSlot =
    offset === 0 && forecastHorizonSlots > 0
      ? visible.length + forecastHorizonSlots - 1
      : visible.length - 1;
  const hoverIdx =
    tab.hoverIndex !== null && tab.hoverIndex !== undefined
      ? tab.hoverIndex
      : tab.crosshairX !== null && tab.crosshairX !== undefined
        ? Math.max(0, Math.min(maxInteractiveSlot, Math.floor(tab.crosshairX / Math.max(1, slotW))))
        : null;
  const hoverYVal =
    tab.hoverY !== null && tab.hoverY !== undefined ? tab.hoverY : tab.crosshairY;

  if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx <= maxInteractiveSlot) {
    const isFutureHover = hoverIdx >= visible.length;
    const globalHoverIdx = startIdx + hoverIdx;
    const futureStepIdx =
      isFutureHover && activeGlobalOriginIdx >= 0
        ? globalHoverIdx - activeGlobalOriginIdx - 1
        : isFutureHover
          ? hoverIdx - visible.length
          : -1;
    const fPt =
      isFutureHover && futureStepIdx >= 0 && hoverForecastPoints[futureStepIdx]
        ? hoverForecastPoints[futureStepIdx]
        : null;
    const hc = !isFutureHover ? visible[hoverIdx] : null;
    const hx = idxToX(hoverIdx);
    const defaultPrice = fPt ? Number(fPt.q50_median) : hc ? Number(hc.close) : minP;
    const hy =
      hoverYVal !== null &&
      hoverYVal !== undefined &&
      hoverYVal >= topPad &&
      hoverYVal <= topPad + chartH
        ? hoverYVal
        : priceToY(defaultPrice);
    const hoverPrice = yToPrice(hy);

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = isDark ? 'rgba(209, 212, 220, 0.55)' : 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, topPad);
    ctx.lineTo(hx, topPad + totalChartH);
    ctx.moveTo(0, hy);
    ctx.lineTo(chartW, hy);
    ctx.stroke();
    ctx.restore();

    const pillBgCross = isFutureHover ? hoverForecastColor : isDark ? '#2A2E39' : '#1E293B';
    ctx.fillStyle = pillBgCross;
    ctx.fillRect(chartW, hy - 10, rightAxisW, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(PriceFormatter.formatPrice(hoverPrice, tab.decimals), chartW + 6, hy + 4);

    const rawTimeMs = fPt
      ? fPt.open_time_utc_ms || fPt.target_open_time_utc_ms
      : isFutureHover && lastVisOpenMs > 0
        ? lastVisOpenMs + (hoverIdx - visible.length + 1) * stepMsAxis
        : hc
          ? hc.open_time_utc_ms || hc.openTimeUtc || hc.open_time_utc_iso
          : 0;
    const timeText = PriceFormatter.formatCandleUtc(rawTimeMs, tab.timeframe, tzMode);
    ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
    const tw = ctx.measureText(timeText).width + 14;
    const tx = Math.max(2, Math.min(chartW - tw - 2, hx - tw / 2));
    ctx.fillStyle = pillBgCross;
    ctx.fillRect(tx, topPad + totalChartH + 2, tw, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(timeText, tx + 7, topPad + totalChartH + 16);

    if (fPt) {
      const prefix = hasValidStructuralForecast
        ? (isHistoricalAnalogSelected
            ? 'Historical Analogs'
            : isNativeModelAdapter
              ? String(tab.structuralForecast.model?.name || tab.structuralForecast.model?.id || 'Model')
              : 'Structural JS')
        : 'Chronos-2';
      const tipText = isHistoricalAnalogSelected
        ? `${prefix} (+${fPt.step}) · Path: ${PriceFormatter.formatPrice(fPt.q50_median, tab.decimals)} · Illustrative`
        : `${prefix} (+${fPt.step}) · Path: ${PriceFormatter.formatPrice(fPt.q50_median, tab.decimals)} · Band: [${PriceFormatter.formatPrice(fPt.q25, tab.decimals)} – ${PriceFormatter.formatPrice(fPt.q75, tab.decimals)}]`;
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      const tipW = ctx.measureText(tipText).width + 14;
      const tipX = Math.max(8, Math.min(chartW - tipW - 8, hx - tipW / 2));
      const tipY = Math.max(topPad + 8, priceToY(Number(fPt.q75)) - 26);
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = hoverForecastColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(tipX, tipY, tipW, 19, 4);
      else ctx.rect(tipX, tipY, tipW, 19);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
      ctx.fillText(tipText, tipX + 7, tipY + 13);
    } else if (hc) {
      // Live realized candle vs active/pinned forecast comparison tooltip
      const activeEval = activeForecastProgress?.items?.find((item) => item.candleIdx === globalHoverIdx) || null;
      const pinEval =
        pinnedProgressList.length > 0
          ? pinnedProgressList[0].progress?.items?.find((item) => item.candleIdx === globalHoverIdx) || null
          : null;
      const primaryEval = activeEval || pinEval;
      if (primaryEval) {
        const isFromActive = Boolean(activeEval);
        const sign = Number(primaryEval.signedErrPct || 0) >= 0 ? '+' : '';
        const errStr = Number.isFinite(primaryEval.signedErrPct) ? `${sign}${primaryEval.signedErrPct.toFixed(2)}%` : '—';
        const statusStr = primaryEval.inBand ? '✓ In Band' : '✗ Out Band';
        const pinExtra =
          isFromActive && pinEval
            ? ` | Prev: ${PriceFormatter.formatPrice(pinEval.predQ50, tab.decimals)} (${pinEval.inBand ? '✓' : '✗'})`
            : '';
        const tipText = `${isFromActive ? 'Forecast' : 'Prev'} (+${primaryEval.step}) · Pred ${PriceFormatter.formatPrice(primaryEval.predQ50, tab.decimals)} vs Real ${PriceFormatter.formatPrice(primaryEval.actualClose, tab.decimals)} (${errStr}) · ${statusStr}${pinExtra}`;
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        const tipW = Math.min(chartW - 16, ctx.measureText(tipText).width + 14);
        const tipX = Math.max(8, Math.min(chartW - tipW - 8, hx - tipW / 2));
        const tipY = Math.max(topPad + 30, priceToY(Number(hc.high || hc.close)) - 26);
        ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = primaryEval.inBand ? '#10B981' : '#EF4444';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(tipX, tipY, tipW, 19, 4);
        else ctx.rect(tipX, tipY, tipW, 19);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
        ctx.fillText(tipText, tipX + 7, tipY + 13, tipW - 14);
      }
    }
  }

  canvas._chartMeta = {
    chartW,
    chartH,
    topPad,
    totalChartH,
    visible,
    slotW,
    rightMarginSlots,
    effectiveSlots,
    candlesPlotW,
    rightEdgeLaneW,
    msbHudRect: renderedMsbHudRect,
    estVolBadgeRect,
    minP,
    maxP,
    yToPrice,
    priceToY,
  };

  canvas._chartLayout = {
    padLeft: 0,
    padTop: topPad,
    plotW: candlesPlotW,
    plotH: chartH,
    visible,
    visibleTimestamps,
    stepMs,
    minP,
    maxP,
    spanP: Math.max(maxP - minP, 0.0001),
    priceToY,
    yToPrice,
    timeToX,
    xToTime,
  };
}

export function computeChartGeometry(canvas, tab) {
  if (canvas && canvas._chartLayout) {
    return canvas._chartLayout;
  }
  if (!canvas || !tab || !Array.isArray(tab.candles) || tab.candles.length === 0) {
    return null;
  }
  renderCandlestickCanvas(canvas, tab, null);
  return canvas._chartLayout || null;
}

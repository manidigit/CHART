import { PriceFormatter } from '../algorithms/priceFormatter.js?v=1.47.43';
import { TimeframeAggregator } from '../algorithms/timeframeAggregator.js?v=1.47.43';

const STORAGE_KEY_THEME = 'ci_theme_dark';
const STORAGE_KEY_PREFS = 'ci_chart_prefs_v4';
const STORAGE_KEY_SYMBOLS = 'ci_symbols_v5';
const STORAGE_KEY_DRAWINGS = 'ci_drawings_v2';
const STORAGE_KEY_LAST_SYMBOL = 'ci_last_opened_symbol';
const STORAGE_KEY_OPEN_TABS = 'ci_open_tabs_v2';
const STORAGE_KEY_ACTIVE_TAB = 'ci_active_tab_v1';
const STORAGE_KEY_BYOK_LOCAL = 'ci_byok_keys_v1';
const STORAGE_CANDLES_PREFIX = 'ci_candles_v4_';
const LOCAL_CANDLE_CACHE_MAX_BARS = 250;
const LEGACY_CANDLE_PREFIXES = ['ci_candles_v1_', 'ci_candles_v2_', 'ci_candles_v3_', STORAGE_CANDLES_PREFIX];

export function evictCandleCachesFromLocalStorage(excludeKey = '', maxToRemove = 6) {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return 0;
    const keys = [];
    if (typeof ls.length === 'number' && typeof ls.key === 'function') {
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k && k !== excludeKey && LEGACY_CANDLE_PREFIXES.some((p) => k.startsWith(p))) {
          const val = ls.getItem(k);
          keys.push({
            key: k,
            size: val ? val.length : 0,
            isLegacy: !k.startsWith(STORAGE_CANDLES_PREFIX),
          });
        }
      }
    } else if (typeof Object.keys === 'function') {
      for (const k of Object.keys(ls)) {
        if (k && k !== excludeKey && LEGACY_CANDLE_PREFIXES.some((p) => k.startsWith(p))) {
          const val = ls.getItem(k);
          keys.push({
            key: k,
            size: val ? val.length : 0,
            isLegacy: !k.startsWith(STORAGE_CANDLES_PREFIX),
          });
        }
      }
    }
    if (keys.length === 0) return 0;
    keys.sort((a, b) => Number(b.isLegacy) - Number(a.isLegacy) || b.size - a.size);
    const limit = maxToRemove > 0 ? Math.min(keys.length, maxToRemove) : keys.length;
    let removed = 0;
    for (let i = 0; i < limit; i++) {
      try {
        ls.removeItem(keys[i].key);
        removed++;
      } catch {
        // Ignore individual removal errors
      }
    }
    return removed;
  } catch {
    return 0;
  }
}

export function safeLocalStorageSet(key, value, { isCandleCache = false } = {}) {
  try {
    const ls = globalThis.localStorage;
    if (!ls || typeof ls.setItem !== 'function') return false;
    const strVal = String(value ?? '');
    try {
      ls.setItem(key, strVal);
      return true;
    } catch {
      const freedFirst = evictCandleCachesFromLocalStorage(isCandleCache ? key : '', isCandleCache ? 4 : 8);
      if (freedFirst > 0) {
        try {
          ls.setItem(key, strVal);
          return true;
        } catch {
          // Fall through to full candle cache purge for critical non-candle state
        }
      }
      if (!isCandleCache) {
        const freedAll = evictCandleCachesFromLocalStorage('', 0);
        if (freedAll > 0) {
          try {
            ls.setItem(key, strVal);
            return true;
          } catch {
            // Storage still full or blocked; never crash UI/click handlers
          }
        }
      }
      return false;
    }
  } catch {
    return false;
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeSymbolCode(raw) {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._:-]/g, '')
    .slice(0, 20);
}

export function sanitizeColorHex(raw, fallback = '#2962FF') {
  const s = String(raw ?? '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9A-Fa-f]{8}$/.test(s)) return '#' + s.slice(3).toUpperCase();
  return fallback;
}

export function getLocalByokKeys() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BYOK_LOCAL);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      twelveDataApiKey: String(parsed?.twelveDataApiKey || ''),
      stooqApiKey: String(parsed?.stooqApiKey || ''),
      alphaVantageApiKey: String(parsed?.alphaVantageApiKey || ''),
      finnhubApiKey: String(parsed?.finnhubApiKey || ''),
    };
  } catch {
    return { twelveDataApiKey: '', stooqApiKey: '', alphaVantageApiKey: '', finnhubApiKey: '' };
  }
}

export function saveLocalByokKeys(keys = {}) {
  const clean = {
    twelveDataApiKey: String(keys.twelveDataApiKey || '').trim(),
    stooqApiKey: String(keys.stooqApiKey || '').trim(),
    alphaVantageApiKey: String(keys.alphaVantageApiKey || '').trim(),
    finnhubApiKey: String(keys.finnhubApiKey || '').trim(),
  };
  safeLocalStorageSet(STORAGE_KEY_BYOK_LOCAL, JSON.stringify(clean));
  return clean;
}

export const DEFAULT_PREFS = {
  bullColor: '#26A69A',
  bearColor: '#EF5350',
  trendColor: '#2962FF',
  hLineColor: '#F59E0B',
  vLineColor: '#A855F7',
  candleFetchLimit: 2500,
  zoomStepCandles: 8,
  drawingHitTolerancePx: 28,
  hideWatchlistLogos: false,
  showSymbolScreen: true,
  chartVibrations: true,
  isLogScale: false,
  rememberLastChart: true,
  hideTabBarInLandscape: true,
  pickerVibrates: true,
  showScrollMagnifier: true,
  showCountdownToBarClose: true,
  showPrevCloseLine: true,
  showHighLowLabels: true,
  defaultDrawingColorHex: '#2962FF',
  defaultDrawingWidthPx: 2.0,
  timezoneMode: 'UTC',
  volumePaneRatio: 0.22,
  bollingerPeriod: 20,
  bollingerStdDev: 2.0,
  showSma20: false,
  showSma50: false,
  showSma200: false,
  showEma20: false,
  showEma50: false,
  showEma200: false,
  showSupertrend: false,
  showVwap: false,
  showPsar: false,
  showIchimoku: false,
  showKeltner: false,
  showDonchian: false,
  showMtfEma: false,
  showKillzones: false,
  showBollinger: false,
  showOverlayMacd: false,
  showRsi14: false,
  showMacd: false,
  showAtr14: false,
  showAdx14: false,
  showStoch14: false,
  showCci20: false,
  showWillR14: false,
  showObv: false,
  showCmf20: false,
  showRoc12: false,
  showSmcStructure: false,
  showMsbOb: false,
  msbZScoreThreshold: 0.5,
  msbShowSessions: true,
  msbShowDashboard: true,
  showFvg: false,
  showVolumeProfile: false,
  showPivotPoints: false,
  showSrZones: false,
  showCandlePatterns: false,
  pivotType: 'STANDARD',
  showFutureProjection: false,
  showChronosForecast: false,
  showChronosBand: true,
  chronosHorizonBars: 30,
  showStructuralForecast: false,
  showForecastBand: true,
  forecastRenderMode: 'FAN_CHART',
  forecastHorizonBars: 30,
  forecastPluginConfig: null,
  forecastWorkerUrl: '',
  selectedForecastModelId: 'AUTO',
  forecastEngineMode: 'structural',
  forecastCompareModelIds: null,
  pitchforkVariant: 'original',
  indicatorCustomColors: {},
  preferencesUpdatedAtMs: 0,
};

export const UNIVERSAL_COLOR_PALETTE = [
  '#2962FF',
  '#38BDF8',
  '#06B6D4',
  '#14B8A6',
  '#10B981',
  '#22C55E',
  '#26A69A',
  '#EAB308',
  '#F59E0B',
  '#F97316',
  '#EF5350',
  '#F43F5E',
  '#EC4899',
  '#D946EF',
  '#A855F7',
  '#8B5CF6',
  '#6366F1',
  '#94A3B8',
];

export const DEFAULT_INDICATOR_COLORS = {
  // Moving Averages Family: Graduated Harmonious Blue/Cyan/Indigo Spectrum
  sma20: '#38BDF8', // Light Sky Blue
  sma50: '#2563EB', // Royal Blue
  sma200: '#1D4ED8', // Deep Bold Blue
  ema20: '#06B6D4', // Vibrant Cyan
  ema50: '#3B82F6', // Electric Blue
  ema200: '#6366F1', // Indigo Bold
  mtfEma: '#818CF8', // Periwinkle Step

  // Volatility Bands & Channels: Warm Gold / Amber / Orange
  bollinger: '#F59E0B', // Amber / Gold
  keltner: '#FB923C', // Vibrant Orange
  donchian: '#F97316', // Deep Orange

  // Institutional Levels & Anchors: Distinct accents
  vwap: '#EAB308', // Yellow Gold
  pivotPoints: '#EC4899', // Magenta / Pink
  volumeProfile: '#14B8A6', // Teal

  // Trend Systems & Cloud
  supertrend: '#10B981', // Emerald Green
  psar: '#A855F7', // Purple Dots
  ichimoku: '#06B6D4', // Turquoise Cloud
  overlayMacd: '#3B82F6', // Blue Overlay
  futureProjection: '#8B5CF6', // Violet Projection
  structuralForecastPath: '#8B5CF6', // Native Structural Forecast Path (Violet)
  structuralForecastBand: '#8B5CF6', // Native Structural Forecast Uncertainty Band
  chronosQ50: '#A855F7', // Chronos-2 Q50 Central Path (Preserved Inactive)
  chronosBand: '#A855F7', // Chronos-2 Q25-Q75 Band (Preserved Inactive)

  // Smart Money Concepts & Killzones
  smcStructure: '#38BDF8', // Sky Blue
  smcBullBos: '#26A69A',   // Bullish BOS (Teal Green)
  smcBearBos: '#EF5350',   // Bearish BOS (Red)
  smcBullChoch: '#38BDF8', // Bullish CHoCH (Sky Blue)
  smcBearChoch: '#F43F5E', // Bearish CHoCH (Rose)
  smcEqh: '#F59E0B',       // Equal Highs (Amber)
  smcEql: '#10B981',       // Equal Lows (Emerald)
  fvg: '#F43F5E', // Rose
  fvgBull: '#26A69A', // Bullish FVG (Teal Green)
  fvgBear: '#EF5350', // Bearish FVG (Red)
  killzones: '#6366F1', // Indigo
  msbOb: '#10B981', // MSB & OB Probability Toolkit (Emerald)
  msbObBull: '#10B981', // Bullish MSB & Order Block
  msbObBear: '#F43F5E', // Bearish MSB & Order Block
  msbHpOb: '#F59E0B', // High-Probability OB (>=80% Gold Accent)

  // Synchronized Sub-Pane Oscillators & Multi-Element Components
  rsi14: '#A855F7', // Purple
  macd: '#2962FF', // Blue
  macdLine: '#2962FF',
  macdSignal: '#F59E0B',
  macdHistBull: '#26A69A',
  macdHistBear: '#EF5350',
  atr14: '#F43F5E', // Coral / Red
  adx14: '#F59E0B', // Amber
  adxLine: '#F59E0B',
  plusDi: '#26A69A',
  minusDi: '#EF5350',
  stoch14: '#06B6D4', // Cyan
  stochK: '#06B6D4',
  stochD: '#F59E0B',
  cci20: '#10B981', // Emerald
  willr14: '#EC4899', // Pink
  obv: '#3B82F6', // Blue
  cmf20: '#22C55E', // Green
  roc12: '#EAB308', // Yellow

  // Ichimoku Components
  ichimokuTenkan: '#2962FF',
  ichimokuKijun: '#EF5350',
  ichimokuCloud: '#06B6D4',
  ichimokuChikou: '#10B981',
};

export function isProviderEnabled(providerId) {
  return String(providerId || '').trim().toLowerCase() === 'tvdatafeed';
}

export const PROVIDER_METHODS_CATALOG = [
  {
    providerId: 'tvdatafeed',
    enabled: true,
    badgeLabel: 'TradingView Wick',
    titleFa: 'الگوریتم استخراج کندل و شدو از TradingView (tvdatafeed)',
    titleEn: 'TradingView Wick & WebSocket Engine (tvdatafeed)',
    methodType: 'WSS_STREAM_AND_SEED',
    requiresApiKey: false,
    formulaFa: 'آرشیو پایه ۵۰۰۰ کندل در دیتابیس مرکزی + دریافت افزایشی کندل‌های جدید از سوکت زنده wss://data.tradingview.com با تراز دقیق UTC 00:00 و حفظ کامل شدوها (Wicks).',
    formulaEn: '5,000-bar base archive in MariaDB + incremental delta sync via wss://data.tradingview.com WebSocket with exact 00:00 UTC alignment and full wick preservation.',
    supportedTimeframes: ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
    storageKeyRule: 'UNIQUE(chart_id, "tvdatafeed", timeframe, open_time_utc)',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'PEPPERSTONE:SPOTBRENT', titleFa: 'نفت برنت اسپات', titleEn: 'Brent Crude (Spot)', category: 'ENERGY', decimals: 3 },
      { symbolCode: 'ETHUSD', providerTicker: 'BITSTAMP:ETHUSD', titleFa: 'اتریوم / دلار آمریکا', titleEn: 'Ethereum / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'BTCUSD', providerTicker: 'BITSTAMP:BTCUSD', titleFa: 'بیت‌کوین / دلار آمریکا', titleEn: 'Bitcoin / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'XAGUSD', providerTicker: 'OANDA:XAGUSD', titleFa: 'نقره جهانی / دلار آمریکا', titleEn: 'Silver / U.S. Dollar', category: 'METALS', decimals: 3 },
      { symbolCode: 'XAUUSD', providerTicker: 'OANDA:XAUUSD', titleFa: 'طلای جهانی اسپات / دلار', titleEn: 'Gold Spot / U.S. Dollar', category: 'METALS', decimals: 2 },
      { symbolCode: 'SPX500USD', providerTicker: 'OANDA:SPX500USD', titleFa: 'شاخص S&P 500 آمریکا', titleEn: 'US SPX 500', category: 'INDICES', decimals: 2 },
      { symbolCode: 'NDQ', providerTicker: 'NASDAQ:NDX', titleFa: 'شاخص نزدک ۱۰۰ آمریکا', titleEn: 'US 100 Index (Nasdaq 100)', category: 'INDICES', decimals: 2 },
      { symbolCode: 'EURUSD', providerTicker: 'OANDA:EURUSD', titleFa: 'یورو / دلار آمریکا', titleEn: 'Euro / U.S. Dollar', category: 'FX', decimals: 4 },
      { symbolCode: 'USOIL', providerTicker: 'TVC:USOIL', titleFa: 'نفت خام سبک تگزاس (WTI)', titleEn: 'CFDs on WTI Crude Oil', category: 'ENERGY', decimals: 2 },
      { symbolCode: 'NVDA', providerTicker: 'NASDAQ:NVDA', titleFa: 'سهام انویدیا (NVIDIA)', titleEn: 'NVIDIA Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMZN', providerTicker: 'NASDAQ:AMZN', titleFa: 'سهام آمازون (Amazon)', titleEn: 'Amazon.com, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TSLA', providerTicker: 'NASDAQ:TSLA', titleFa: 'سهام تسلا (Tesla)', titleEn: 'Tesla, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AAPL', providerTicker: 'NASDAQ:AAPL', titleFa: 'سهام اپل (Apple)', titleEn: 'Apple Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GOOGL', providerTicker: 'NASDAQ:GOOGL', titleFa: 'سهام آلفابت / گوگل (Google)', titleEn: 'Alphabet Inc (Google) Class A', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MSFT', providerTicker: 'NASDAQ:MSFT', titleFa: 'سهام مایکروسافت (Microsoft)', titleEn: 'Microsoft Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'META', providerTicker: 'NASDAQ:META', titleFa: 'سهام متا / فیسبوک (Meta)', titleEn: 'Meta Platforms, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NFLX', providerTicker: 'NASDAQ:NFLX', titleFa: 'سهام نتفلیکس (Netflix)', titleEn: 'Netflix, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMD', providerTicker: 'NASDAQ:AMD', titleFa: 'سهام ای‌ام‌دی (AMD)', titleEn: 'Advanced Micro Devices Inc', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UBER', providerTicker: 'NYSE:UBER', titleFa: 'سهام اوبر (Uber)', titleEn: 'Uber Technologies, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NKE', providerTicker: 'NYSE:NKE', titleFa: 'سهام نایکی (Nike)', titleEn: 'Nike, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'IBM', providerTicker: 'NYSE:IBM', titleFa: 'سهام آی‌بی‌ام (IBM)', titleEn: 'International Business Machines', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SAN', providerTicker: 'NYSE:SAN', titleFa: 'سهام بانک سانتاندر (Santander)', titleEn: 'Banco Santander, S.A.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AVGO', providerTicker: 'NASDAQ:AVGO', titleFa: 'سهام برودکام (AVGO)', titleEn: 'Broadcom Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MU', providerTicker: 'NASDAQ:MU', titleFa: 'سهام مایکرون تکنولوژی (MU)', titleEn: 'Micron Technology, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'INTC', providerTicker: 'NASDAQ:INTC', titleFa: 'سهام اینتل (INTC)', titleEn: 'Intel Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MRVL', providerTicker: 'NASDAQ:MRVL', titleFa: 'سهام مارول تکنولوژی (MRVL)', titleEn: 'Marvell Technology, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMAT', providerTicker: 'NASDAQ:AMAT', titleFa: 'سهام اپلاید متریالز (AMAT)', titleEn: 'Applied Materials, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LRCX', providerTicker: 'NASDAQ:LRCX', titleFa: 'سهام لم ریسرچ (LRCX)', titleEn: 'Lam Research Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'QCOM', providerTicker: 'NASDAQ:QCOM', titleFa: 'سهام کوالکام (QCOM)', titleEn: 'Qualcomm Incorporated', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SMCI', providerTicker: 'NASDAQ:SMCI', titleFa: 'سهام سوپرمیکرو کامپیوتر (SMCI)', titleEn: 'Super Micro Computer, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DELL', providerTicker: 'NYSE:DELL', titleFa: 'سهام دل تکنولوژی (DELL)', titleEn: 'Dell Technologies Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SNDK', providerTicker: 'NASDAQ:SNDK', titleFa: 'سهام سن‌دیسک (SNDK)', titleEn: 'Sandisk Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ANET', providerTicker: 'NYSE:ANET', titleFa: 'سهام آریستا نتورکس (ANET)', titleEn: 'Arista Networks, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PLTR', providerTicker: 'NASDAQ:PLTR', titleFa: 'سهام پالانتیر (PLTR)', titleEn: 'Palantir Technologies Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ORCL', providerTicker: 'NYSE:ORCL', titleFa: 'سهام اوراکل (ORCL)', titleEn: 'Oracle Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRM', providerTicker: 'NYSE:CRM', titleFa: 'سهام سیلزفورس (CRM)', titleEn: 'Salesforce, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ADBE', providerTicker: 'NASDAQ:ADBE', titleFa: 'سهام ادوبی (ADBE)', titleEn: 'Adobe Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRWD', providerTicker: 'NASDAQ:CRWD', titleFa: 'سهام کراوداسترایک (CRWD)', titleEn: 'CrowdStrike Holdings, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CSCO', providerTicker: 'NASDAQ:CSCO', titleFa: 'سهام سیسکو (CSCO)', titleEn: 'Cisco Systems, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'APP', providerTicker: 'NASDAQ:APP', titleFa: 'سهام اپ‌لاوین (APP)', titleEn: 'AppLovin Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NBIS', providerTicker: 'NASDAQ:NBIS', titleFa: 'سهام نبیوس گروپ (NBIS)', titleEn: 'Nebius Group N.V.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRWV', providerTicker: 'NASDAQ:CRWV', titleFa: 'سهام کورویو (CRWV)', titleEn: 'CoreWeave, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SPCX', providerTicker: 'AMEX:SPCX', titleFa: 'سهام اسپیس‌ایکس (SPCX)', titleEn: 'The SpaceX / Crossover Fund (SPCX)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'RKLB', providerTicker: 'NASDAQ:RKLB', titleFa: 'سهام راکت لب (RKLB)', titleEn: 'Rocket Lab USA, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GEV', providerTicker: 'NYSE:GEV', titleFa: 'سهام جی‌ای ورنووا (GEV)', titleEn: 'GE Vernova Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BE', providerTicker: 'NYSE:BE', titleFa: 'سهام بلوم انرژی (BE)', titleEn: 'Bloom Energy Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'IONQ', providerTicker: 'NYSE:IONQ', titleFa: 'سهام آی‌اان‌کیو (IONQ)', titleEn: 'IonQ, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'RIVN', providerTicker: 'NASDAQ:RIVN', titleFa: 'سهام ریویان (RIVN)', titleEn: 'Rivian Automotive, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'JPM', providerTicker: 'NYSE:JPM', titleFa: 'سهام جی‌پی مورگان چیس (JPM)', titleEn: 'JPMorgan Chase & Co.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BAC', providerTicker: 'NYSE:BAC', titleFa: 'سهام بنک آو آمریکا (BAC)', titleEn: 'Bank of America Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GS', providerTicker: 'NYSE:GS', titleFa: 'سهام گلدمن ساکس (GS)', titleEn: 'Goldman Sachs Group, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'V', providerTicker: 'NYSE:V', titleFa: 'سهام ویزا (V)', titleEn: 'Visa Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MA', providerTicker: 'NYSE:MA', titleFa: 'سهام مسترکارت (MA)', titleEn: 'Mastercard Incorporated', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BRK.B', providerTicker: 'NYSE:BRK.B', titleFa: 'سهام برکشایر هاتاوی (BRK.B)', titleEn: 'Berkshire Hathaway Inc. Class B', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HOOD', providerTicker: 'NASDAQ:HOOD', titleFa: 'سهام رابین‌هود (HOOD)', titleEn: 'Robinhood Markets, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MSTR', providerTicker: 'NASDAQ:MSTR', titleFa: 'سهام مایکرواستراتژی (MSTR)', titleEn: 'MicroStrategy Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PYPL', providerTicker: 'NASDAQ:PYPL', titleFa: 'سهام پی‌پال (PYPL)', titleEn: 'PayPal Holdings, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COIN', providerTicker: 'NASDAQ:COIN', titleFa: 'سهام کوین‌بیس (COIN)', titleEn: 'Coinbase Global, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'WMT', providerTicker: 'NYSE:WMT', titleFa: 'سهام والمارت (WMT)', titleEn: 'Walmart Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COST', providerTicker: 'NASDAQ:COST', titleFa: 'سهام کاستکو (COST)', titleEn: 'Costco Wholesale Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DIS', providerTicker: 'NYSE:DIS', titleFa: 'سهام والت دیزنی (DIS)', titleEn: 'The Walt Disney Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SBUX', providerTicker: 'NASDAQ:SBUX', titleFa: 'سهام استارباکس (SBUX)', titleEn: 'Starbucks Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MCD', providerTicker: 'NYSE:MCD', titleFa: 'سهام مک‌دونالد (MCD)', titleEn: "McDonald's Corporation", category: 'STOCKS', decimals: 2 },
      { symbolCode: 'KO', providerTicker: 'NYSE:KO', titleFa: 'سهام کوکاکولا (KO)', titleEn: 'The Coca-Cola Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LLY', providerTicker: 'NYSE:LLY', titleFa: 'سهام الی لیلی (LLY)', titleEn: 'Eli Lilly and Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UNH', providerTicker: 'NYSE:UNH', titleFa: 'سهام یونایتد هلث (UNH)', titleEn: 'UnitedHealth Group Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PFE', providerTicker: 'NYSE:PFE', titleFa: 'سهام فایزر (PFE)', titleEn: 'Pfizer Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'XOM', providerTicker: 'NYSE:XOM', titleFa: 'سهام اکسان موبیل (XOM)', titleEn: 'Exxon Mobil Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CVX', providerTicker: 'NYSE:CVX', titleFa: 'سهام شورون (CVX)', titleEn: 'Chevron Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TSM', providerTicker: 'NYSE:TSM', titleFa: 'سهام تی‌اس‌ام‌سی (TSM)', titleEn: 'Taiwan Semiconductor (TSMC)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ASML', providerTicker: 'NASDAQ:ASML', titleFa: 'سهام ای‌اس‌ام‌ال (ASML)', titleEn: 'ASML Holding N.V.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SSNLF', providerTicker: 'OTC:SSNLF', titleFa: 'سهام سامسونگ الکترونیکس (SSNLF)', titleEn: 'Samsung Electronics Co., Ltd.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SKHY', providerTicker: 'KRX:000660', titleFa: 'سهام اس‌کی هاینیکس (SKHY)', titleEn: 'SK hynix Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BABA', providerTicker: 'NYSE:BABA', titleFa: 'سهام علی‌بابا (BABA)', titleEn: 'Alibaba Group Holding Ltd.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NVO', providerTicker: 'NYSE:NVO', titleFa: 'سهام نوو نوردیسک (NVO)', titleEn: 'Novo Nordisk A/S', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TM', providerTicker: 'NYSE:TM', titleFa: 'سهام تویوتا موتور (TM)', titleEn: 'Toyota Motor Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SAP', providerTicker: 'NYSE:SAP', titleFa: 'سهام اس‌آی‌پی (SAP)', titleEn: 'SAP SE', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HSBC', providerTicker: 'NYSE:HSBC', titleFa: 'سهام اچ‌اس‌بی‌سی (HSBC)', titleEn: 'HSBC Holdings plc', category: 'STOCKS', decimals: 2 },
      { symbolCode: '2222.SR', providerTicker: 'TADAWUL:2222', titleFa: 'سهام سعودی آرامکو (2222.SR)', titleEn: 'Saudi Aramco (2222.SR)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LAES', providerTicker: 'NASDAQ:LAES', titleFa: 'سهام سیل‌اس‌کیو (LAES)', titleEn: 'SEALSQ Corp', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ARQQ', providerTicker: 'NASDAQ:ARQQ', titleFa: 'سهام آرکیت کوانتوم (ARQQ)', titleEn: 'Arqit Quantum Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BTQ', providerTicker: 'NASDAQ:BTQ', titleFa: 'سهام بی‌تی‌کیو تکنولوژیز (BTQ)', titleEn: 'BTQ Technologies Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NET', providerTicker: 'NYSE:NET', titleFa: 'سهام کلادفلر (NET)', titleEn: 'Cloudflare, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ZS', providerTicker: 'NASDAQ:ZS', titleFa: 'سهام زی‌اسکیلر (ZS)', titleEn: 'Zscaler, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PANW', providerTicker: 'NASDAQ:PANW', titleFa: 'سهام پالو آلتو نتورکس (PANW)', titleEn: 'Palo Alto Networks, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'STX', providerTicker: 'NASDAQ:STX', titleFa: 'سهام سی‌گیت (STX)', titleEn: 'Seagate Technology Holdings', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'WDC', providerTicker: 'NASDAQ:WDC', titleFa: 'سهام وسترن دیجیتال (WDC)', titleEn: 'Western Digital Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ABNB', providerTicker: 'NASDAQ:ABNB', titleFa: 'سهام ایربی‌ان‌بی (ABNB)', titleEn: 'Airbnb, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DASH', providerTicker: 'NASDAQ:DASH', titleFa: 'سهام دوردش (DASH)', titleEn: 'DoorDash, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HUM', providerTicker: 'NYSE:HUM', titleFa: 'سهام هیومانا (HUM)', titleEn: 'Humana Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'VEEV', providerTicker: 'NYSE:VEEV', titleFa: 'سهام ویوا سیستمز (VEEV)', titleEn: 'Veeva Systems Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COHR', providerTicker: 'NYSE:COHR', titleFa: 'سهام کوهرنت (COHR)', titleEn: 'Coherent Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CIEN', providerTicker: 'NYSE:CIEN', titleFa: 'سهام سینا (CIEN)', titleEn: 'Ciena Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UAL', providerTicker: 'NASDAQ:UAL', titleFa: 'سهام یونایتد ایرلاینز (UAL)', titleEn: 'United Airlines Holdings', category: 'STOCKS', decimals: 2 },
    ],
  },
  {
    providerId: 'biquote',
    enabled: false,
    badgeLabel: 'biquote Feed',
    titleFa: 'فید چنددارایی سریع و رایگان biquote (کریپتو، فلزات، انرژی و فارکس)',
    titleEn: 'biquote Multi-Asset Feed (Crypto, Metals, Energy & FX)',
    methodType: 'MULTI_ASSET_PUBLIC_FEED',
    requiresApiKey: false,
    formulaFa: 'اولویت اول برای بیت‌کوین، اتریوم و نقره؛ دریافت سریع کندل‌های بسته‌شده UTC بدون نیاز به کلید API پولی و ذخیره افزایشی فقط کندل‌های جدید در MariaDB.',
    formulaEn: 'Primary free feed for BTCUSD, ETHUSD, and XAGUSD; fetches closed UTC candles without paid API keys and appends only incremental delta bars to MariaDB.',
    supportedTimeframes: ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
    storageKeyRule: 'UNIQUE(chart_id, "biquote", timeframe, open_time_utc)',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'BIQUOTE:UKOIL', titleFa: 'نفت برنت اسپات', titleEn: 'Brent Crude (Spot)', category: 'ENERGY', decimals: 3 },
      { symbolCode: 'ETHUSD', providerTicker: 'BIQUOTE:ETHUSD', titleFa: 'اتریوم / دلار آمریکا', titleEn: 'Ethereum / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'BTCUSD', providerTicker: 'BIQUOTE:BTCUSD', titleFa: 'بیت‌کوین / دلار آمریکا', titleEn: 'Bitcoin / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'XAGUSD', providerTicker: 'BIQUOTE:XAGUSD', titleFa: 'نقره جهانی / دلار آمریکا', titleEn: 'Silver / U.S. Dollar', category: 'METALS', decimals: 3 },
      { symbolCode: 'XAUUSD', providerTicker: 'BIQUOTE:XAUUSD', titleFa: 'طلای جهانی اسپات / دلار', titleEn: 'Gold Spot / U.S. Dollar', category: 'METALS', decimals: 2 },
      { symbolCode: 'EURUSD', providerTicker: 'BIQUOTE:EURUSD', titleFa: 'یورو / دلار آمریکا', titleEn: 'Euro / U.S. Dollar', category: 'FX', decimals: 4 },
      { symbolCode: 'USOIL', providerTicker: 'BIQUOTE:USOIL', titleFa: 'نفت خام سبک تگزاس (WTI)', titleEn: 'CFDs on WTI Crude Oil', category: 'ENERGY', decimals: 2 },
    ],
  },
  {
    providerId: 'twelve_data',
    enabled: false,
    badgeLabel: 'Twelve Data API',
    titleFa: 'وب‌سرویس رسمی Twelve Data REST API',
    titleEn: 'Twelve Data REST Time-Series API',
    methodType: 'REST_API_KEY',
    requiresApiKey: true,
    formulaFa: 'اولویت اول برای طلای جهانی (XAUUSD)؛ فراخوانی اندپوینت api.twelvedata.com/time_series با کلید اختصاصی و دریافت صرفاً کندل‌های جدید جاافتاده (outputsize = deltaBars).',
    formulaEn: 'Primary feed for XAUUSD; queries api.twelvedata.com/time_series with API key using incremental outputsize = deltaBars after initial history is stored in MariaDB.',
    supportedTimeframes: ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
    storageKeyRule: 'UNIQUE(chart_id, "twelve_data", timeframe, open_time_utc)',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'XBR/USD', titleFa: 'نفت برنت اسپات', titleEn: 'Brent Crude (Spot)', category: 'ENERGY', decimals: 3 },
      { symbolCode: 'ETHUSD', providerTicker: 'ETH/USD', titleFa: 'اتریوم / دلار آمریکا', titleEn: 'Ethereum / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'BTCUSD', providerTicker: 'BTC/USD', titleFa: 'بیت‌کوین / دلار آمریکا', titleEn: 'Bitcoin / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'XAGUSD', providerTicker: 'XAG/USD', titleFa: 'نقره جهانی / دلار آمریکا', titleEn: 'Silver / U.S. Dollar', category: 'METALS', decimals: 3 },
      { symbolCode: 'XAUUSD', providerTicker: 'XAU/USD', titleFa: 'طلای جهانی اسپات / دلار', titleEn: 'Gold Spot / U.S. Dollar', category: 'METALS', decimals: 2 },
      { symbolCode: 'SPX500USD', providerTicker: 'SPX', titleFa: 'شاخص S&P 500 آمریکا', titleEn: 'US SPX 500', category: 'INDICES', decimals: 2 },
      { symbolCode: 'NDQ', providerTicker: 'NDX', titleFa: 'شاخص نزدک ۱۰۰ آمریکا', titleEn: 'US 100 Index (Nasdaq 100)', category: 'INDICES', decimals: 2 },
      { symbolCode: 'EURUSD', providerTicker: 'EUR/USD', titleFa: 'یورو / دلار آمریکا', titleEn: 'Euro / U.S. Dollar', category: 'FX', decimals: 4 },
      { symbolCode: 'USOIL', providerTicker: 'WTI/USD', titleFa: 'نفت خام سبک تگزاس (WTI)', titleEn: 'CFDs on WTI Crude Oil', category: 'ENERGY', decimals: 2 },
      { symbolCode: 'NVDA', providerTicker: 'NVDA', titleFa: 'سهام انویدیا (NVIDIA)', titleEn: 'NVIDIA Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMZN', providerTicker: 'AMZN', titleFa: 'سهام آمازون (Amazon)', titleEn: 'Amazon.com, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TSLA', providerTicker: 'TSLA', titleFa: 'سهام تسلا (Tesla)', titleEn: 'Tesla, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AAPL', providerTicker: 'AAPL', titleFa: 'سهام اپل (Apple)', titleEn: 'Apple Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GOOGL', providerTicker: 'GOOGL', titleFa: 'سهام آلفابت / گوگل (Google)', titleEn: 'Alphabet Inc (Google) Class A', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MSFT', providerTicker: 'MSFT', titleFa: 'سهام مایکروسافت (Microsoft)', titleEn: 'Microsoft Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'META', providerTicker: 'META', titleFa: 'سهام متا / فیسبوک (Meta)', titleEn: 'Meta Platforms, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NFLX', providerTicker: 'NFLX', titleFa: 'سهام نتفلیکس (Netflix)', titleEn: 'Netflix, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMD', providerTicker: 'AMD', titleFa: 'سهام ای‌ام‌دی (AMD)', titleEn: 'Advanced Micro Devices Inc', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UBER', providerTicker: 'UBER', titleFa: 'سهام اوبر (Uber)', titleEn: 'Uber Technologies, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NKE', providerTicker: 'NKE', titleFa: 'سهام نایکی (Nike)', titleEn: 'Nike, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'IBM', providerTicker: 'IBM', titleFa: 'سهام آی‌بی‌ام (IBM)', titleEn: 'International Business Machines', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SAN', providerTicker: 'SAN', titleFa: 'سهام بانک سانتاندر (Santander)', titleEn: 'Banco Santander, S.A.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AVGO', providerTicker: 'AVGO', titleFa: 'سهام برودکام (AVGO)', titleEn: 'Broadcom Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MU', providerTicker: 'MU', titleFa: 'سهام مایکرون تکنولوژی (MU)', titleEn: 'Micron Technology, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'INTC', providerTicker: 'INTC', titleFa: 'سهام اینتل (INTC)', titleEn: 'Intel Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MRVL', providerTicker: 'MRVL', titleFa: 'سهام مارول تکنولوژی (MRVL)', titleEn: 'Marvell Technology, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMAT', providerTicker: 'AMAT', titleFa: 'سهام اپلاید متریالز (AMAT)', titleEn: 'Applied Materials, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LRCX', providerTicker: 'LRCX', titleFa: 'سهام لم ریسرچ (LRCX)', titleEn: 'Lam Research Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'QCOM', providerTicker: 'QCOM', titleFa: 'سهام کوالکام (QCOM)', titleEn: 'Qualcomm Incorporated', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SMCI', providerTicker: 'SMCI', titleFa: 'سهام سوپرمیکرو کامپیوتر (SMCI)', titleEn: 'Super Micro Computer, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DELL', providerTicker: 'DELL', titleFa: 'سهام دل تکنولوژی (DELL)', titleEn: 'Dell Technologies Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SNDK', providerTicker: 'SNDK', titleFa: 'سهام سن‌دیسک (SNDK)', titleEn: 'Sandisk Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ANET', providerTicker: 'ANET', titleFa: 'سهام آریستا نتورکس (ANET)', titleEn: 'Arista Networks, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PLTR', providerTicker: 'PLTR', titleFa: 'سهام پالانتیر (PLTR)', titleEn: 'Palantir Technologies Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ORCL', providerTicker: 'ORCL', titleFa: 'سهام اوراکل (ORCL)', titleEn: 'Oracle Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRM', providerTicker: 'CRM', titleFa: 'سهام سیلزفورس (CRM)', titleEn: 'Salesforce, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ADBE', providerTicker: 'ADBE', titleFa: 'سهام ادوبی (ADBE)', titleEn: 'Adobe Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRWD', providerTicker: 'CRWD', titleFa: 'سهام کراوداسترایک (CRWD)', titleEn: 'CrowdStrike Holdings, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CSCO', providerTicker: 'CSCO', titleFa: 'سهام سیسکو (CSCO)', titleEn: 'Cisco Systems, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'APP', providerTicker: 'APP', titleFa: 'سهام اپ‌لاوین (APP)', titleEn: 'AppLovin Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NBIS', providerTicker: 'NBIS', titleFa: 'سهام نبیوس گروپ (NBIS)', titleEn: 'Nebius Group N.V.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRWV', providerTicker: 'CRWV', titleFa: 'سهام کورویو (CRWV)', titleEn: 'CoreWeave, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SPCX', providerTicker: 'SPCX', titleFa: 'سهام اسپیس‌ایکس (SPCX)', titleEn: 'The SpaceX / Crossover Fund (SPCX)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'RKLB', providerTicker: 'RKLB', titleFa: 'سهام راکت لب (RKLB)', titleEn: 'Rocket Lab USA, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GEV', providerTicker: 'GEV', titleFa: 'سهام جی‌ای ورنووا (GEV)', titleEn: 'GE Vernova Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BE', providerTicker: 'BE', titleFa: 'سهام بلوم انرژی (BE)', titleEn: 'Bloom Energy Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'IONQ', providerTicker: 'IONQ', titleFa: 'سهام آی‌اان‌کیو (IONQ)', titleEn: 'IonQ, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'RIVN', providerTicker: 'RIVN', titleFa: 'سهام ریویان (RIVN)', titleEn: 'Rivian Automotive, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'JPM', providerTicker: 'JPM', titleFa: 'سهام جی‌پی مورگان چیس (JPM)', titleEn: 'JPMorgan Chase & Co.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BAC', providerTicker: 'BAC', titleFa: 'سهام بنک آو آمریکا (BAC)', titleEn: 'Bank of America Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GS', providerTicker: 'GS', titleFa: 'سهام گلدمن ساکس (GS)', titleEn: 'Goldman Sachs Group, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'V', providerTicker: 'V', titleFa: 'سهام ویزا (V)', titleEn: 'Visa Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MA', providerTicker: 'MA', titleFa: 'سهام مسترکارت (MA)', titleEn: 'Mastercard Incorporated', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BRK.B', providerTicker: 'BRK.B', titleFa: 'سهام برکشایر هاتاوی (BRK.B)', titleEn: 'Berkshire Hathaway Inc. Class B', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HOOD', providerTicker: 'HOOD', titleFa: 'سهام رابین‌هود (HOOD)', titleEn: 'Robinhood Markets, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MSTR', providerTicker: 'MSTR', titleFa: 'سهام مایکرواستراتژی (MSTR)', titleEn: 'MicroStrategy Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PYPL', providerTicker: 'PYPL', titleFa: 'سهام پی‌پال (PYPL)', titleEn: 'PayPal Holdings, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COIN', providerTicker: 'COIN', titleFa: 'سهام کوین‌بیس (COIN)', titleEn: 'Coinbase Global, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'WMT', providerTicker: 'WMT', titleFa: 'سهام والمارت (WMT)', titleEn: 'Walmart Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COST', providerTicker: 'COST', titleFa: 'سهام کاستکو (COST)', titleEn: 'Costco Wholesale Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DIS', providerTicker: 'DIS', titleFa: 'سهام والت دیزنی (DIS)', titleEn: 'The Walt Disney Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SBUX', providerTicker: 'SBUX', titleFa: 'سهام استارباکس (SBUX)', titleEn: 'Starbucks Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MCD', providerTicker: 'MCD', titleFa: 'سهام مک‌دونالد (MCD)', titleEn: "McDonald's Corporation", category: 'STOCKS', decimals: 2 },
      { symbolCode: 'KO', providerTicker: 'KO', titleFa: 'سهام کوکاکولا (KO)', titleEn: 'The Coca-Cola Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LLY', providerTicker: 'LLY', titleFa: 'سهام الی لیلی (LLY)', titleEn: 'Eli Lilly and Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UNH', providerTicker: 'UNH', titleFa: 'سهام یونایتد هلث (UNH)', titleEn: 'UnitedHealth Group Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PFE', providerTicker: 'PFE', titleFa: 'سهام فایزر (PFE)', titleEn: 'Pfizer Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'XOM', providerTicker: 'XOM', titleFa: 'سهام اکسان موبیل (XOM)', titleEn: 'Exxon Mobil Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CVX', providerTicker: 'CVX', titleFa: 'سهام شورون (CVX)', titleEn: 'Chevron Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TSM', providerTicker: 'TSM', titleFa: 'سهام تی‌اس‌ام‌سی (TSM)', titleEn: 'Taiwan Semiconductor (TSMC)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ASML', providerTicker: 'ASML', titleFa: 'سهام ای‌اس‌ام‌ال (ASML)', titleEn: 'ASML Holding N.V.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SSNLF', providerTicker: 'SSNLF', titleFa: 'سهام سامسونگ الکترونیکس (SSNLF)', titleEn: 'Samsung Electronics Co., Ltd.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SKHY', providerTicker: 'SKHY', titleFa: 'سهام اس‌کی هاینیکس (SKHY)', titleEn: 'SK hynix Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BABA', providerTicker: 'BABA', titleFa: 'سهام علی‌بابا (BABA)', titleEn: 'Alibaba Group Holding Ltd.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NVO', providerTicker: 'NVO', titleFa: 'سهام نوو نوردیسک (NVO)', titleEn: 'Novo Nordisk A/S', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TM', providerTicker: 'TM', titleFa: 'سهام تویوتا موتور (TM)', titleEn: 'Toyota Motor Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SAP', providerTicker: 'SAP', titleFa: 'سهام اس‌آی‌پی (SAP)', titleEn: 'SAP SE', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HSBC', providerTicker: 'HSBC', titleFa: 'سهام اچ‌اس‌بی‌سی (HSBC)', titleEn: 'HSBC Holdings plc', category: 'STOCKS', decimals: 2 },
      { symbolCode: '2222.SR', providerTicker: '2222.SR', titleFa: 'سهام سعودی آرامکو (2222.SR)', titleEn: 'Saudi Aramco (2222.SR)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LAES', providerTicker: 'LAES', titleFa: 'سهام سیل‌اس‌کیو (LAES)', titleEn: 'SEALSQ Corp', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ARQQ', providerTicker: 'ARQQ', titleFa: 'سهام آرکیت کوانتوم (ARQQ)', titleEn: 'Arqit Quantum Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BTQ', providerTicker: 'BTQ', titleFa: 'سهام بی‌تی‌کیو تکنولوژیز (BTQ)', titleEn: 'BTQ Technologies Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NET', providerTicker: 'NET', titleFa: 'سهام کلادفلر (NET)', titleEn: 'Cloudflare, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ZS', providerTicker: 'ZS', titleFa: 'سهام زی‌اسکیلر (ZS)', titleEn: 'Zscaler, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PANW', providerTicker: 'PANW', titleFa: 'سهام پالو آلتو نتورکس (PANW)', titleEn: 'Palo Alto Networks, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'STX', providerTicker: 'STX', titleFa: 'سهام سی‌گیت (STX)', titleEn: 'Seagate Technology Holdings', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'WDC', providerTicker: 'WDC', titleFa: 'سهام وسترن دیجیتال (WDC)', titleEn: 'Western Digital Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ABNB', providerTicker: 'ABNB', titleFa: 'سهام ایربی‌ان‌بی (ABNB)', titleEn: 'Airbnb, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DASH', providerTicker: 'DASH', titleFa: 'سهام دوردش (DASH)', titleEn: 'DoorDash, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HUM', providerTicker: 'HUM', titleFa: 'سهام هیومانا (HUM)', titleEn: 'Humana Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'VEEV', providerTicker: 'VEEV', titleFa: 'سهام ویوا سیستمز (VEEV)', titleEn: 'Veeva Systems Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COHR', providerTicker: 'COHR', titleFa: 'سهام کوهرنت (COHR)', titleEn: 'Coherent Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CIEN', providerTicker: 'CIEN', titleFa: 'سهام سینا (CIEN)', titleEn: 'Ciena Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UAL', providerTicker: 'UAL', titleFa: 'سهام یونایتد ایرلاینز (UAL)', titleEn: 'United Airlines Holdings', category: 'STOCKS', decimals: 2 },
    ],
  },
  {
    providerId: 'dukascopy',
    enabled: false,
    badgeLabel: 'Dukascopy Swiss',
    titleFa: 'فید بین‌بانکی دوکاسکپی سوئیس (Dukascopy Bank)',
    titleEn: 'Dukascopy Swiss Bank Historical Feed',
    methodType: 'SWISS_BANK_FEED',
    requiresApiKey: false,
    formulaFa: 'استخراج کندل‌های استاندارد بین‌بانکی با حذف کامل کندل‌های مصنوعی تعطیلات آخر هفته (volume = 0) و ذخیره‌سازی ماندگار در جدول candles.',
    formulaEn: 'Interbank historical OHLC feed with strict weekend synthetic tick filtering and permanent MariaDB persistence.',
    supportedTimeframes: ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
    storageKeyRule: 'UNIQUE(chart_id, "dukascopy", timeframe, open_time_utc)',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'BRENT.CMD/USD', titleFa: 'نفت برنت اسپات', titleEn: 'Brent Crude (Spot)', category: 'ENERGY', decimals: 3 },
      { symbolCode: 'XAGUSD', providerTicker: 'XAG/USD', titleFa: 'نقره جهانی / دلار آمریکا', titleEn: 'Silver / U.S. Dollar', category: 'METALS', decimals: 3 },
      { symbolCode: 'XAUUSD', providerTicker: 'XAU/USD', titleFa: 'طلای جهانی اسپات / دلار', titleEn: 'Gold Spot / U.S. Dollar', category: 'METALS', decimals: 2 },
      { symbolCode: 'EURUSD', providerTicker: 'EUR/USD', titleFa: 'یورو / دلار آمریکا', titleEn: 'Euro / U.S. Dollar', category: 'FX', decimals: 4 },
    ],
  },
  {
    providerId: 'yahoo_finance',
    enabled: false,
    badgeLabel: 'Yahoo Finance v8',
    titleFa: 'موتور عمومی یاهو فایننس (Yahoo Finance Chart v8 — اولویت اول سهام و شاخص‌ها)',
    titleEn: 'Yahoo Finance v8 Chart Engine (Primary for US Equities & Indices)',
    methodType: 'PUBLIC_REST_V8',
    requiresApiKey: false,
    formulaFa: 'اولویت اول برای سهام آمریکا (NVDA تا SAN) و شاخص‌ها (SPX500USD، NDQ)؛ دریافت کندل از query1.finance.yahoo.com/v8/finance/chart با انتخاب هوشمند بازه کوتاه در حالت Delta Sync.',
    formulaEn: 'Primary free engine for US Equities (NVDA..SAN) and Indices (SPX500USD, NDQ); fetches from query1.finance.yahoo.com/v8/finance/chart with short delta windows.',
    supportedTimeframes: ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
    storageKeyRule: 'UNIQUE(chart_id, "yahoo_finance", timeframe, open_time_utc)',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'BZ=F', titleFa: 'نفت برنت اسپات', titleEn: 'Brent Crude (Spot)', category: 'ENERGY', decimals: 3 },
      { symbolCode: 'ETHUSD', providerTicker: 'ETH-USD', titleFa: 'اتریوم / دلار آمریکا', titleEn: 'Ethereum / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'BTCUSD', providerTicker: 'BTC-USD', titleFa: 'بیت‌کوین / دلار آمریکا', titleEn: 'Bitcoin / U.S. Dollar', category: 'CRYPTO', decimals: 2 },
      { symbolCode: 'XAGUSD', providerTicker: 'SI=F', titleFa: 'نقره جهانی / دلار آمریکا', titleEn: 'Silver / U.S. Dollar', category: 'METALS', decimals: 3 },
      { symbolCode: 'XAUUSD', providerTicker: 'GC=F', titleFa: 'طلای جهانی اسپات / دلار', titleEn: 'Gold Spot / U.S. Dollar', category: 'METALS', decimals: 2 },
      { symbolCode: 'SPX500USD', providerTicker: '^GSPC', titleFa: 'شاخص S&P 500 آمریکا', titleEn: 'US SPX 500', category: 'INDICES', decimals: 2 },
      { symbolCode: 'NDQ', providerTicker: '^NDX', titleFa: 'شاخص نزدک ۱۰۰ آمریکا', titleEn: 'US 100 Index (Nasdaq 100)', category: 'INDICES', decimals: 2 },
      { symbolCode: 'EURUSD', providerTicker: 'EURUSD=X', titleFa: 'یورو / دلار آمریکا', titleEn: 'Euro / U.S. Dollar', category: 'FX', decimals: 4 },
      { symbolCode: 'USOIL', providerTicker: 'CL=F', titleFa: 'نفت خام سبک تگزاس (WTI)', titleEn: 'CFDs on WTI Crude Oil', category: 'ENERGY', decimals: 2 },
      { symbolCode: 'NVDA', providerTicker: 'NVDA', titleFa: 'سهام انویدیا (NVIDIA)', titleEn: 'NVIDIA Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMZN', providerTicker: 'AMZN', titleFa: 'سهام آمازون (Amazon)', titleEn: 'Amazon.com, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TSLA', providerTicker: 'TSLA', titleFa: 'سهام تسلا (Tesla)', titleEn: 'Tesla, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AAPL', providerTicker: 'AAPL', titleFa: 'سهام اپل (Apple)', titleEn: 'Apple Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GOOGL', providerTicker: 'GOOGL', titleFa: 'سهام آلفابت / گوگل (Google)', titleEn: 'Alphabet Inc (Google) Class A', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MSFT', providerTicker: 'MSFT', titleFa: 'سهام مایکروسافت (Microsoft)', titleEn: 'Microsoft Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'META', providerTicker: 'META', titleFa: 'سهام متا / فیسبوک (Meta)', titleEn: 'Meta Platforms, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NFLX', providerTicker: 'NFLX', titleFa: 'سهام نتفلیکس (Netflix)', titleEn: 'Netflix, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMD', providerTicker: 'AMD', titleFa: 'سهام ای‌ام‌دی (AMD)', titleEn: 'Advanced Micro Devices Inc', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UBER', providerTicker: 'UBER', titleFa: 'سهام اوبر (Uber)', titleEn: 'Uber Technologies, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NKE', providerTicker: 'NKE', titleFa: 'سهام نایکی (Nike)', titleEn: 'Nike, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'IBM', providerTicker: 'IBM', titleFa: 'سهام آی‌بی‌ام (IBM)', titleEn: 'International Business Machines', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SAN', providerTicker: 'SAN', titleFa: 'سهام بانک سانتاندر (Santander)', titleEn: 'Banco Santander, S.A.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AVGO', providerTicker: 'AVGO', titleFa: 'سهام برودکام (AVGO)', titleEn: 'Broadcom Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MU', providerTicker: 'MU', titleFa: 'سهام مایکرون تکنولوژی (MU)', titleEn: 'Micron Technology, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'INTC', providerTicker: 'INTC', titleFa: 'سهام اینتل (INTC)', titleEn: 'Intel Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MRVL', providerTicker: 'MRVL', titleFa: 'سهام مارول تکنولوژی (MRVL)', titleEn: 'Marvell Technology, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'AMAT', providerTicker: 'AMAT', titleFa: 'سهام اپلاید متریالز (AMAT)', titleEn: 'Applied Materials, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LRCX', providerTicker: 'LRCX', titleFa: 'سهام لم ریسرچ (LRCX)', titleEn: 'Lam Research Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'QCOM', providerTicker: 'QCOM', titleFa: 'سهام کوالکام (QCOM)', titleEn: 'Qualcomm Incorporated', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SMCI', providerTicker: 'SMCI', titleFa: 'سهام سوپرمیکرو کامپیوتر (SMCI)', titleEn: 'Super Micro Computer, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DELL', providerTicker: 'DELL', titleFa: 'سهام دل تکنولوژی (DELL)', titleEn: 'Dell Technologies Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SNDK', providerTicker: 'SNDK', titleFa: 'سهام سن‌دیسک (SNDK)', titleEn: 'Sandisk Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ANET', providerTicker: 'ANET', titleFa: 'سهام آریستا نتورکس (ANET)', titleEn: 'Arista Networks, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PLTR', providerTicker: 'PLTR', titleFa: 'سهام پالانتیر (PLTR)', titleEn: 'Palantir Technologies Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ORCL', providerTicker: 'ORCL', titleFa: 'سهام اوراکل (ORCL)', titleEn: 'Oracle Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRM', providerTicker: 'CRM', titleFa: 'سهام سیلزفورس (CRM)', titleEn: 'Salesforce, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ADBE', providerTicker: 'ADBE', titleFa: 'سهام ادوبی (ADBE)', titleEn: 'Adobe Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRWD', providerTicker: 'CRWD', titleFa: 'سهام کراوداسترایک (CRWD)', titleEn: 'CrowdStrike Holdings, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CSCO', providerTicker: 'CSCO', titleFa: 'سهام سیسکو (CSCO)', titleEn: 'Cisco Systems, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'APP', providerTicker: 'APP', titleFa: 'سهام اپ‌لاوین (APP)', titleEn: 'AppLovin Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NBIS', providerTicker: 'NBIS', titleFa: 'سهام نبیوس گروپ (NBIS)', titleEn: 'Nebius Group N.V.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CRWV', providerTicker: 'CRWV', titleFa: 'سهام کورویو (CRWV)', titleEn: 'CoreWeave, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SPCX', providerTicker: 'SPCX', titleFa: 'سهام اسپیس‌ایکس (SPCX)', titleEn: 'The SpaceX / Crossover Fund (SPCX)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'RKLB', providerTicker: 'RKLB', titleFa: 'سهام راکت لب (RKLB)', titleEn: 'Rocket Lab USA, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GEV', providerTicker: 'GEV', titleFa: 'سهام جی‌ای ورنووا (GEV)', titleEn: 'GE Vernova Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BE', providerTicker: 'BE', titleFa: 'سهام بلوم انرژی (BE)', titleEn: 'Bloom Energy Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'IONQ', providerTicker: 'IONQ', titleFa: 'سهام آی‌اان‌کیو (IONQ)', titleEn: 'IonQ, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'RIVN', providerTicker: 'RIVN', titleFa: 'سهام ریویان (RIVN)', titleEn: 'Rivian Automotive, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'JPM', providerTicker: 'JPM', titleFa: 'سهام جی‌پی مورگان چیس (JPM)', titleEn: 'JPMorgan Chase & Co.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BAC', providerTicker: 'BAC', titleFa: 'سهام بنک آو آمریکا (BAC)', titleEn: 'Bank of America Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'GS', providerTicker: 'GS', titleFa: 'سهام گلدمن ساکس (GS)', titleEn: 'Goldman Sachs Group, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'V', providerTicker: 'V', titleFa: 'سهام ویزا (V)', titleEn: 'Visa Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MA', providerTicker: 'MA', titleFa: 'سهام مسترکارت (MA)', titleEn: 'Mastercard Incorporated', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BRK.B', providerTicker: 'BRK-B', titleFa: 'سهام برکشایر هاتاوی (BRK.B)', titleEn: 'Berkshire Hathaway Inc. Class B', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HOOD', providerTicker: 'HOOD', titleFa: 'سهام رابین‌هود (HOOD)', titleEn: 'Robinhood Markets, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MSTR', providerTicker: 'MSTR', titleFa: 'سهام مایکرواستراتژی (MSTR)', titleEn: 'MicroStrategy Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PYPL', providerTicker: 'PYPL', titleFa: 'سهام پی‌پال (PYPL)', titleEn: 'PayPal Holdings, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COIN', providerTicker: 'COIN', titleFa: 'سهام کوین‌بیس (COIN)', titleEn: 'Coinbase Global, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'WMT', providerTicker: 'WMT', titleFa: 'سهام والمارت (WMT)', titleEn: 'Walmart Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COST', providerTicker: 'COST', titleFa: 'سهام کاستکو (COST)', titleEn: 'Costco Wholesale Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DIS', providerTicker: 'DIS', titleFa: 'سهام والت دیزنی (DIS)', titleEn: 'The Walt Disney Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SBUX', providerTicker: 'SBUX', titleFa: 'سهام استارباکس (SBUX)', titleEn: 'Starbucks Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'MCD', providerTicker: 'MCD', titleFa: 'سهام مک‌دونالد (MCD)', titleEn: "McDonald's Corporation", category: 'STOCKS', decimals: 2 },
      { symbolCode: 'KO', providerTicker: 'KO', titleFa: 'سهام کوکاکولا (KO)', titleEn: 'The Coca-Cola Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LLY', providerTicker: 'LLY', titleFa: 'سهام الی لیلی (LLY)', titleEn: 'Eli Lilly and Company', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UNH', providerTicker: 'UNH', titleFa: 'سهام یونایتد هلث (UNH)', titleEn: 'UnitedHealth Group Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PFE', providerTicker: 'PFE', titleFa: 'سهام فایزر (PFE)', titleEn: 'Pfizer Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'XOM', providerTicker: 'XOM', titleFa: 'سهام اکسان موبیل (XOM)', titleEn: 'Exxon Mobil Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CVX', providerTicker: 'CVX', titleFa: 'سهام شورون (CVX)', titleEn: 'Chevron Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TSM', providerTicker: 'TSM', titleFa: 'سهام تی‌اس‌ام‌سی (TSM)', titleEn: 'Taiwan Semiconductor (TSMC)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ASML', providerTicker: 'ASML', titleFa: 'سهام ای‌اس‌ام‌ال (ASML)', titleEn: 'ASML Holding N.V.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SSNLF', providerTicker: 'SSNLF', titleFa: 'سهام سامسونگ الکترونیکس (SSNLF)', titleEn: 'Samsung Electronics Co., Ltd.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SKHY', providerTicker: '000660.KS', titleFa: 'سهام اس‌کی هاینیکس (SKHY)', titleEn: 'SK hynix Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BABA', providerTicker: 'BABA', titleFa: 'سهام علی‌بابا (BABA)', titleEn: 'Alibaba Group Holding Ltd.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NVO', providerTicker: 'NVO', titleFa: 'سهام نوو نوردیسک (NVO)', titleEn: 'Novo Nordisk A/S', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'TM', providerTicker: 'TM', titleFa: 'سهام تویوتا موتور (TM)', titleEn: 'Toyota Motor Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'SAP', providerTicker: 'SAP', titleFa: 'سهام اس‌آی‌پی (SAP)', titleEn: 'SAP SE', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HSBC', providerTicker: 'HSBC', titleFa: 'سهام اچ‌اس‌بی‌سی (HSBC)', titleEn: 'HSBC Holdings plc', category: 'STOCKS', decimals: 2 },
      { symbolCode: '2222.SR', providerTicker: '2222.SR', titleFa: 'سهام سعودی آرامکو (2222.SR)', titleEn: 'Saudi Aramco (2222.SR)', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'LAES', providerTicker: 'LAES', titleFa: 'سهام سیل‌اس‌کیو (LAES)', titleEn: 'SEALSQ Corp', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ARQQ', providerTicker: 'ARQQ', titleFa: 'سهام آرکیت کوانتوم (ARQQ)', titleEn: 'Arqit Quantum Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'BTQ', providerTicker: 'BTQ', titleFa: 'سهام بی‌تی‌کیو تکنولوژیز (BTQ)', titleEn: 'BTQ Technologies Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'NET', providerTicker: 'NET', titleFa: 'سهام کلادفلر (NET)', titleEn: 'Cloudflare, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ZS', providerTicker: 'ZS', titleFa: 'سهام زی‌اسکیلر (ZS)', titleEn: 'Zscaler, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'PANW', providerTicker: 'PANW', titleFa: 'سهام پالو آلتو نتورکس (PANW)', titleEn: 'Palo Alto Networks, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'STX', providerTicker: 'STX', titleFa: 'سهام سی‌گیت (STX)', titleEn: 'Seagate Technology Holdings', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'WDC', providerTicker: 'WDC', titleFa: 'سهام وسترن دیجیتال (WDC)', titleEn: 'Western Digital Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'ABNB', providerTicker: 'ABNB', titleFa: 'سهام ایربی‌ان‌بی (ABNB)', titleEn: 'Airbnb, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'DASH', providerTicker: 'DASH', titleFa: 'سهام دوردش (DASH)', titleEn: 'DoorDash, Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'HUM', providerTicker: 'HUM', titleFa: 'سهام هیومانا (HUM)', titleEn: 'Humana Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'VEEV', providerTicker: 'VEEV', titleFa: 'سهام ویوا سیستمز (VEEV)', titleEn: 'Veeva Systems Inc.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'COHR', providerTicker: 'COHR', titleFa: 'سهام کوهرنت (COHR)', titleEn: 'Coherent Corp.', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'CIEN', providerTicker: 'CIEN', titleFa: 'سهام سینا (CIEN)', titleEn: 'Ciena Corporation', category: 'STOCKS', decimals: 2 },
      { symbolCode: 'UAL', providerTicker: 'UAL', titleFa: 'سهام یونایتد ایرلاینز (UAL)', titleEn: 'United Airlines Holdings', category: 'STOCKS', decimals: 2 },
    ],
  },
  {
    providerId: 'eia_brent_spot',
    enabled: false,
    badgeLabel: 'EIA FOB D1',
    titleFa: 'مرجع رسمی روزانه نفت برنت اداره اطلاعات انرژی آمریکا (EIA FOB)',
    titleEn: 'U.S. EIA Official Daily Brent Spot FOB Benchmark',
    methodType: 'OFFICIAL_BENCHMARK_CSV',
    requiresApiKey: false,
    formulaFa: 'سری زمانی رسمی روزانه (D1) قیمت نقدی نفت برنت دریای شمال (Europe Brent Spot Price FOB)؛ ذخیره دائمی کندل‌های روزهای گذشته و دریافت فقط روزهای جدید.',
    formulaEn: 'Official daily (D1) Europe Brent Spot Price FOB benchmark; permanently caches past daily bars and appends only newly published sessions.',
    supportedTimeframes: ['D1'],
    storageKeyRule: 'UNIQUE(chart_id, "eia_brent_spot", "D1", open_time_utc)',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'EIA:RBRTE', titleFa: 'نفت برنت اسپات', titleEn: 'Brent Crude (Spot)', category: 'ENERGY', decimals: 3 },
    ],
  },
  {
    providerId: 'local_csv',
    enabled: false,
    badgeLabel: 'Local Import',
    titleFa: 'ورود تاریخچه محلی و دستی (CSV / EIA XLS / JSON / Manual)',
    titleEn: 'Local Historical Import & Manual OHLC (CSV / XLS / JSON)',
    methodType: 'LOCAL_BATCH_IMPORT',
    requiresApiKey: false,
    formulaFa: 'واردسازی فایل‌های CSV، اکسل EIA RBRTEd.xls (BIFF8/XML/HTML)، JSON و ثبت دستی کندل با ثبت دسته و تاریخچه اصلاحات (بدون ذخیره تصویر).',
    formulaEn: 'Audited import of CSV, EIA RBRTEd.xls, JSON, and manual OHLC rows with batch lineage and data corrections log (no image uploads).',
    supportedTimeframes: ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
    storageKeyRule: 'UNIQUE(chart_id, provider_id, timeframe, open_time_utc) + data_import_batches',
    symbols: [
      { symbolCode: 'SPOTBRENT', providerTicker: 'IMPORT:SPOTBRENT', titleFa: 'ورود فایل برنت / EIA XLS / CSV', titleEn: 'Brent Historical Import (CSV/XLS)', category: 'ENERGY', decimals: 3 },
      { symbolCode: 'XAUUSD', providerTicker: 'IMPORT:XAUUSD', titleFa: 'ورود تاریخچه طلا (CSV/JSON)', titleEn: 'Gold Historical Import (CSV/JSON)', category: 'METALS', decimals: 2 },
    ],
  },
];

export function getAssetClass(symbolCode) {
  const code = String(symbolCode || '').trim().toUpperCase();
  if (['SPOTBRENT', 'BRENT_FUTURES', 'USOIL', 'XAUUSD', 'XAGUSD'].includes(code) || code.includes('BRENT') || code.includes('OIL') || code.startsWith('XAU') || code.startsWith('XAG')) {
    return 'COMMODITIES';
  }
  if (['BTCUSD', 'ETHUSD'].includes(code) || code.endsWith('USDT') || (code.endsWith('USD') && (code.startsWith('BTC') || code.startsWith('ETH') || code.startsWith('SOL') || code.startsWith('XRP')))) {
    return 'CRYPTO';
  }
  if (['SPX500USD', 'NDQ'].includes(code) || code.includes('SPX') || code.includes('NDX') || code.includes('US100') || code.includes('US500')) {
    return 'INDICES';
  }
  if (['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF'].includes(code) || (code.length === 6 && (code.startsWith('EUR') || code.startsWith('GBP') || code.endsWith('JPY')))) {
    return 'FX';
  }
  return 'STOCKS';
}

export function getInstrumentSpec(symbolCode = 'XAUUSD', providerId = 'tvdatafeed') {
  const code = String(symbolCode || 'XAUUSD').trim().toUpperCase();
  const prov = String(providerId || 'tvdatafeed').trim().toLowerCase();
  let providerTicker = code;
  for (const cat of PROVIDER_METHODS_CATALOG) {
    if (cat.providerId === prov && Array.isArray(cat.symbols)) {
      const match = cat.symbols.find((s) => s.symbolCode === code);
      if (match && match.providerTicker) {
        providerTicker = match.providerTicker;
      }
      break;
    }
  }
  return {
    symbolCode: code,
    provider: prov,
    providerTicker,
    priceBasis: resolvePriceBasis(code, prov),
    timezone: PriceFormatter.getInstrumentTimezone(code),
    sessionCalendar: PriceFormatter.getSessionCalendar(code),
    volumeType: PriceFormatter.getVolumeType(code, prov),
  };
}

const DEFAULT_WATCHLIST = new Set(['SPOTBRENT', 'XAUUSD', 'BTCUSD', 'SPX500USD']);

function createDefaultSymbolEntry(symbolCode, decimals, activeProvider, allowedProviders, inWatchlist = DEFAULT_WATCHLIST.has(symbolCode)) {
  return {
    symbolCode,
    decimals,
    inWatchlist,
    activeProvider,
    allowedProviders,
    timeframe: 'D1',
    lastClose: 0,
    lastCandleUtc: '',
    lastCandleCloseMs: 0,
    lastSuccessfulFetchMs: 0,
    connectionStatus: 'OFFLINE',
    syncErrorMessage: '',
    lastSyncMode: 'NONE',
    priceBasis: resolvePriceBasis(symbolCode, activeProvider),
    instrumentSpec: getInstrumentSpec(symbolCode, activeProvider),
    fetchedNewBars: 0,
    candles: [],
    isSyncing: false,
    syncError: false,
  };
}

const DEFAULT_SYMBOLS = [
  // 1. SPOTBRENT — Brent Crude (Spot)
  createDefaultSymbolEntry('SPOTBRENT', 3, 'tvdatafeed', ['tvdatafeed', 'dukascopy', 'biquote', 'yahoo_finance', 'twelve_data', 'stooq', 'eia_brent_spot', 'local_csv']),
  // 2. ETHUSD — Ethereum / U.S. Dollar
  createDefaultSymbolEntry('ETHUSD', 2, 'tvdatafeed', ['tvdatafeed', 'biquote', 'yahoo_finance', 'twelve_data', 'local_csv']),
  // 3. BTCUSD — Bitcoin / U.S. Dollar
  createDefaultSymbolEntry('BTCUSD', 2, 'tvdatafeed', ['tvdatafeed', 'biquote', 'yahoo_finance', 'twelve_data', 'local_csv']),
  // 4. XAGUSD — Silver / U.S. Dollar
  createDefaultSymbolEntry('XAGUSD', 3, 'tvdatafeed', ['tvdatafeed', 'biquote', 'twelve_data', 'yahoo_finance', 'dukascopy', 'local_csv']),
  // 5. XAUUSD — Gold Spot / U.S. Dollar
  createDefaultSymbolEntry('XAUUSD', 2, 'tvdatafeed', ['tvdatafeed', 'twelve_data', 'biquote', 'dukascopy', 'yahoo_finance', 'local_csv']),
  // 6. SPX500USD — US SPX 500
  createDefaultSymbolEntry('SPX500USD', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 7. NDQ — US 100 Index (Nasdaq 100)
  createDefaultSymbolEntry('NDQ', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 8. EURUSD — Euro / U.S. Dollar
  createDefaultSymbolEntry('EURUSD', 4, 'tvdatafeed', ['tvdatafeed', 'twelve_data', 'biquote', 'dukascopy', 'yahoo_finance']),
  // 9. USOIL — CFDs on WTI Crude Oil
  createDefaultSymbolEntry('USOIL', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'biquote', 'twelve_data']),
  // 10. NVDA — NVIDIA Corporation
  createDefaultSymbolEntry('NVDA', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 11. AMZN — Amazon.com, Inc.
  createDefaultSymbolEntry('AMZN', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 12. TSLA — Tesla, Inc.
  createDefaultSymbolEntry('TSLA', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 13. AAPL — Apple Inc.
  createDefaultSymbolEntry('AAPL', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 14. GOOGL — Alphabet Inc (Google) Class A
  createDefaultSymbolEntry('GOOGL', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 15. MSFT — Microsoft Corp.
  createDefaultSymbolEntry('MSFT', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 16. META — Meta Platforms, Inc.
  createDefaultSymbolEntry('META', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 17. NFLX — Netflix, Inc.
  createDefaultSymbolEntry('NFLX', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 18. AMD — Advanced Micro Devices Inc
  createDefaultSymbolEntry('AMD', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 19. UBER — Uber Technologies, Inc.
  createDefaultSymbolEntry('UBER', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 20. NKE — Nike, Inc.
  createDefaultSymbolEntry('NKE', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 21. IBM — International Business Machines
  createDefaultSymbolEntry('IBM', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 22. SAN — Banco Santander, S.A.
  createDefaultSymbolEntry('SAN', 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data']),
  // 23–94. Expanded Global Equities & Tech Giants (Settings Catalog only; inWatchlist = false)
  ...[
    'AVGO', 'MU', 'INTC', 'MRVL', 'AMAT', 'LRCX', 'QCOM', 'SMCI', 'DELL', 'SNDK', 'ANET',
    'PLTR', 'ORCL', 'CRM', 'ADBE', 'CRWD', 'CSCO', 'APP', 'NBIS', 'CRWV',
    'SPCX', 'RKLB', 'GEV', 'BE', 'IONQ', 'RIVN',
    'JPM', 'BAC', 'GS', 'V', 'MA', 'BRK.B', 'HOOD', 'MSTR', 'PYPL', 'COIN',
    'WMT', 'COST', 'DIS', 'SBUX', 'MCD', 'KO',
    'LLY', 'UNH', 'PFE', 'XOM', 'CVX',
    'TSM', 'ASML', 'SSNLF', 'SKHY', 'BABA', 'NVO', 'TM', 'SAP', 'HSBC', '2222.SR',
    'LAES', 'ARQQ', 'BTQ', 'NET', 'ZS', 'PANW', 'STX', 'WDC', 'ABNB', 'DASH', 'HUM', 'VEEV', 'COHR', 'CIEN', 'UAL',
  ].map((sym) => createDefaultSymbolEntry(sym, 2, 'tvdatafeed', ['tvdatafeed', 'yahoo_finance', 'twelve_data'], false)),
];

export function filterSyntheticWeekendAndCombCandles(
  candles = [],
  symbolCode = 'XAUUSD',
  timeframe = 'M15'
) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const normTf = String(timeframe || 'M15').toUpperCase();
  const isIntraday = normTf !== 'D1' && normTf !== 'W1';
  const calendar = PriceFormatter.getSessionCalendar(symbolCode);
  if (calendar === 'CRYPTO_24_7') return candles;

  const step1 = candles.filter((bar) => {
    const openMs = Number(bar.open_time_utc_ms || 0);
    const o = Number(bar.open || 0);
    const h = Number(bar.high || 0);
    const l = Number(bar.low || 0);
    const v = Number(bar.volume || 0);
    const range = h - l;
    const isMicroRange = o > 0 && range / o < 0.00018;
    const isWeekendClosed =
      isIntraday &&
      calendar === 'OTC_FX_METALS' &&
      PriceFormatter.isOtcWeekendClosed(openMs, symbolCode);
    if (isWeekendClosed && (v <= 0 || isMicroRange)) {
      return false;
    }
    if (!isIntraday && normTf === 'D1') {
      const dow = new Date(openMs).getUTCDay();
      if (dow === 0 || dow === 6) return false;
    }
    return true;
  });

  if (step1.length < 4) return step1;

  const result = [];
  let i = 0;
  while (i < step1.length) {
    const anchor = step1[i];
    const anchorOpen = Number(anchor.open || 0);
    let runEnd = i;
    while (runEnd < step1.length) {
      const cur = step1[runEnd];
      const curOpen = Number(cur.open || 0);
      const curRange = Number(cur.high || 0) - Number(cur.low || 0);
      const curVol = Number(cur.volume || 0);
      const sameOpen = anchorOpen > 0 && Math.abs(curOpen - anchorOpen) / anchorOpen < 0.00005;
      const microSpread = anchorOpen > 0 && curRange / anchorOpen < 0.00018;
      if (sameOpen && microSpread && curVol <= 0) {
        runEnd++;
      } else {
        break;
      }
    }
    if (runEnd - i >= 3) {
      i = runEnd;
    } else {
      result.push(anchor);
      i++;
    }
  }
  return result;
}

export function normalizeCandle(raw, timeframe = 'M15', nowMs = Date.now(), symbolCode = '') {
  if (!raw) return null;
  const symUpper = String(symbolCode || raw.symbol || raw.symbol_code || raw.symbolCode || 'XAUUSD').toUpperCase();
  let openMs = Number(
    raw.open_time_utc_ms ||
      (raw.openTimeSec ? Number(raw.openTimeSec) * 1000 : 0) ||
      (raw.time ? Number(raw.time) * 1000 : 0)
  );
  if (!openMs && raw.open_time_utc_iso) {
    const parsed = Date.parse(String(raw.open_time_utc_iso).replace(' UTC', 'Z'));
    if (!isNaN(parsed)) openMs = parsed;
  }
  if (!openMs || openMs <= 0) return null;
  openMs = PriceFormatter.snapToOpenUtcMs(openMs, timeframe);
  if (!PriceFormatter.isCandleClosed(openMs, timeframe, nowMs, symUpper)) return null;

  if (String(timeframe).toUpperCase() === 'D1') {
    const isCrypto24x7 = PriceFormatter.isCrypto24x7(symUpper);
    if (!isCrypto24x7) {
      const dow = new Date(openMs).getUTCDay();
      if (dow === 0 || dow === 6) return null;
    }
  }

  const o = Number(raw.open);
  const h = Number(raw.high);
  const l = Number(raw.low);
  const c = Number(raw.close);
  const v = Math.max(0, Number(raw.volume || 0));
  if (!isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(c)) return null;
  if (Math.min(o, h, l, c) <= 0) return null;

  const high = Math.max(o, h, l, c);
  const low = Math.min(o, h, l, c);
  const iso = new Date(openMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

  return {
    open_time_utc_ms: openMs,
    open_time_utc_iso: iso,
    openTimeSec: Math.floor(openMs / 1000),
    openTimeUtc: iso,
    open: o,
    high,
    low,
    close: c,
    volume: v,
    is_closed: true,
  };
}

export function mergeCandlesIdempotent(
  existing = [],
  incoming = [],
  timeframe = 'M15',
  nowMs = Date.now(),
  symbolCode = ''
) {
  const map = new Map();
  for (const item of existing) {
    const norm = normalizeCandle(item, timeframe, nowMs, symbolCode);
    if (norm) map.set(norm.open_time_utc_ms, norm);
  }
  for (const item of incoming) {
    const norm = normalizeCandle(item, timeframe, nowMs, symbolCode);
    if (norm) map.set(norm.open_time_utc_ms, norm);
  }
  const sorted = Array.from(map.values()).sort((a, b) => a.open_time_utc_ms - b.open_time_utc_ms);
  return filterSyntheticWeekendAndCombCandles(sorted, symbolCode || 'XAUUSD', timeframe);
}

export function resolvePriceBasis(symbolCode = '', providerId = '') {
  const prov = String(providerId || '').toLowerCase();
  const sym = String(symbolCode || '').toUpperCase();
  if (prov === 'eia_brent_spot') return 'Official FOB Spot';
  if (prov === 'dukascopy') return 'Interbank Spot';
  if (prov === 'biquote') return 'CFD / MT5 Feed';
  if (prov === 'stooq') return 'EOD Historical';
  if (prov === 'local_csv') return 'Imported Archive';
  if (prov === 'yahoo_finance') {
    if (['SPOTBRENT', 'USOIL', 'XAUUSD', 'XAGUSD', 'BRENT_FUTURES'].includes(sym)) {
      return 'Futures Ref';
    }
    if (['BTCUSD', 'ETHUSD', 'EURUSD', 'GBPUSD', 'USDJPY'].includes(sym)) {
      return 'Spot FX/Crypto';
    }
    return 'Official Exchange';
  }
  if (prov === 'twelve_data') {
    if (
      PriceFormatter.getSessionCalendar(sym) === 'US_EQUITIES' &&
      sym !== 'SPX500USD' &&
      sym !== 'NDQ'
    ) {
      return 'Official Exchange';
    }
    return 'Spot REST';
  }
  if (prov === 'tvdatafeed') {
    if (sym === 'BRENT_FUTURES') return 'Futures Ref';
    if (['SPOTBRENT', 'USOIL', 'SPX500USD'].includes(sym)) return 'CFD Feed';
    if (['XAUUSD', 'XAGUSD', 'EURUSD', 'BTCUSD', 'ETHUSD', 'GBPUSD', 'USDJPY'].includes(sym)) {
      return 'Spot Feed';
    }
    return 'Official Exchange';
  }
  return 'Spot Feed';
}

const INDICATOR_COLOR_ALIASES = {
  macd: 'macdLine',
  macdLine: 'macd',
  adx14: 'adxLine',
  adxLine: 'adx14',
  plusDi: 'adxPlusDi',
  adxPlusDi: 'plusDi',
  minusDi: 'adxMinusDi',
  adxMinusDi: 'minusDi',
  stoch14: 'stochK',
  stochK: 'stoch14',
};

function normalizeIndicatorCustomColorsMap(rawMap) {
  if (!rawMap || typeof rawMap !== 'object') return {};
  const cleaned = {};
  for (const [k, v] of Object.entries(rawMap)) {
    if (!k || typeof v !== 'string') continue;
    const norm = normalizeHexForWeb(v, '');
    if (/^#[0-9A-F]{6}$/.test(norm)) {
      cleaned[k] = norm;
      const alias = INDICATOR_COLOR_ALIASES[k];
      if (alias && !rawMap[alias]) {
        cleaned[alias] = norm;
      }
    }
  }
  return cleaned;
}

function loadPreferences() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFS);
    if (!raw) return { ...DEFAULT_PREFS, indicatorCustomColors: {} };
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.twelveDataApiKey || parsed.stooqApiKey || parsed.alphaVantageApiKey || parsed.finnhubApiKey)) {
      const existing = getLocalByokKeys();
      saveLocalByokKeys({
        twelveDataApiKey: existing.twelveDataApiKey || parsed.twelveDataApiKey || '',
        stooqApiKey: existing.stooqApiKey || parsed.stooqApiKey || '',
        alphaVantageApiKey: existing.alphaVantageApiKey || parsed.alphaVantageApiKey || '',
        finnhubApiKey: existing.finnhubApiKey || parsed.finnhubApiKey || '',
      });
    }
    const sanitized = { ...parsed };
    delete sanitized.twelveDataApiKey;
    delete sanitized.stooqApiKey;
    delete sanitized.alphaVantageApiKey;
    delete sanitized.finnhubApiKey;
    const merged = {
      ...DEFAULT_PREFS,
      ...sanitized,
      forecastEngineMode: 'structural',
      showFutureProjection: false,
      indicatorCustomColors: normalizeIndicatorCustomColorsMap(sanitized.indicatorCustomColors),
      preferencesUpdatedAtMs: Number(sanitized.preferencesUpdatedAtMs || 0),
    };
    if (Number(merged.candleFetchLimit || 0) <= 500) {
      merged.candleFetchLimit = 2500;
    }
    return merged;
  } catch {
    return { ...DEFAULT_PREFS, indicatorCustomColors: {} };
  }
}

function loadSymbols() {
  const byCode = new Map();
  for (const def of DEFAULT_SYMBOLS) {
    byCode.set(def.symbolCode, { ...def });
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SYMBOLS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || !item.symbolCode) continue;
          const def = DEFAULT_SYMBOLS.find((d) => d.symbolCode === item.symbolCode);
          const allowed = def
            ? def.allowedProviders
            : ['tvdatafeed', 'dukascopy', 'twelve_data', 'yahoo_finance', 'stooq', 'local_csv'];
          const activeProv = 'tvdatafeed';
          const lastFetch = Number(item.lastSuccessfulFetchMs || 0);
          byCode.set(item.symbolCode, {
            ...(def || {}),
            ...item,
            activeProvider: activeProv,
            allowedProviders: allowed,
            candles: Array.isArray(item.candles) ? item.candles : [],
            lastSuccessfulFetchMs: lastFetch,
            lastCandleCloseMs: Number(item.lastCandleCloseMs || 0),
            connectionStatus: lastFetch > 0 ? 'STALE' : 'OFFLINE',
            syncErrorMessage: '',
            lastSyncMode: item.lastSyncMode || 'NONE',
            priceBasis: resolvePriceBasis(item.symbolCode, activeProv),
            instrumentSpec: getInstrumentSpec(item.symbolCode, activeProv),
            fetchedNewBars: Number(item.fetchedNewBars || 0),
            isSyncing: false,
            syncError: false,
          });
        }
      }
    }
  } catch {
    // Fallback to defaults
  }

  // Hydrate cached candles immediately on cold start so Watchlist & charts show real cached bars before network sync
  for (const sym of byCode.values()) {
    const tf = sym.timeframe || 'M15';
    const cacheKey = `${sym.symbolCode}_${sym.activeProvider}_${tf}`;
    const cached = loadCandlesFromLocalStorage(cacheKey, tf, sym.symbolCode);
    if (cached.length > 0) {
      sym.candles = cached;
      const lastBar = cached[cached.length - 1];
      sym.lastClose = Number(lastBar.close || sym.lastClose || 0);
      sym.lastCandleUtc = lastBar.open_time_utc_iso || sym.lastCandleUtc || '';
      sym.lastCandleCloseMs =
        Number(lastBar.open_time_utc_ms || 0) + PriceFormatter.stepMilliseconds(tf);
      if (sym.connectionStatus === 'OFFLINE') {
        sym.connectionStatus = 'CACHED';
        sym.lastSyncMode = 'LOCAL_CACHE';
      }
    }
  }
  return Array.from(byCode.values());
}

const LEGACY_CHART_ID_MAP = {
  chart_spotbrent_main: 'SPOTBRENT_M15',
  chart_brent_futures: 'BRENT_FUTURES_M15',
  chart_ethusd_spot: 'ETHUSD_M15',
  chart_btcusd_spot: 'BTCUSD_M15',
  chart_xagusd_spot: 'XAGUSD_M15',
  chart_xauusd_main: 'XAUUSD_M15',
  chart_xauusd_spot: 'XAUUSD_M15',
  chart_spx500usd_index: 'SPX500USD_M15',
  chart_ndq_index: 'NDQ_M15',
  chart_eurusd_spot: 'EURUSD_M15',
  chart_usoil_spot: 'USOIL_M15',
  chart_nvda_stock: 'NVDA_M15',
  chart_amzn_stock: 'AMZN_M15',
  chart_tsla_stock: 'TSLA_M15',
  chart_aapl_stock: 'AAPL_M15',
  chart_googl_stock: 'GOOGL_M15',
  chart_msft_stock: 'MSFT_M15',
  chart_meta_stock: 'META_M15',
  chart_nflx_stock: 'NFLX_M15',
  chart_amd_stock: 'AMD_M15',
  chart_uber_stock: 'UBER_M15',
  chart_nke_stock: 'NKE_M15',
  chart_ibm_stock: 'IBM_M15',
  chart_san_stock: 'SAN_M15',
  chart_brkb_stock: 'BRK.B_M15',
  chart_2222sr_stock: '2222.SR_M15',
};

export function normalizeCanonicalChartKey(rawKey) {
  if (!rawKey) return 'SPOTBRENT_M15';
  const str = String(rawKey).trim();
  const lower = str.toLowerCase();
  if (LEGACY_CHART_ID_MAP[lower]) return LEGACY_CHART_ID_MAP[lower];
  if (str.startsWith('chart_custom_')) {
    const code = str.replace('chart_custom_', '').toUpperCase();
    return `${code}_M15`;
  }
  const legacyMatch = /^chart_([a-z0-9]+)_(main|spot|stock|index|futures)$/i.exec(str);
  if (legacyMatch) {
    return `${legacyMatch[1].toUpperCase()}_M15`;
  }
  return str.toUpperCase();
}

export function normalizeHexForWeb(rawHex, fallback = '#2962FF') {
  if (!rawHex || typeof rawHex !== 'string') return fallback;
  const clean = rawHex.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{8}$/.test(clean)) return '#' + clean.slice(2).toUpperCase();
  if (/^[0-9A-Fa-f]{6}$/.test(clean)) return '#' + clean.toUpperCase();
  if (/^[0-9A-Fa-f]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((ch) => ch + ch)
        .join('')
        .toUpperCase()
    );
  }
  return fallback;
}

export function normalizeHexForAndroid(rawHex, fallback = 'FF2962FF') {
  if (!rawHex || typeof rawHex !== 'string') return fallback;
  const clean = rawHex.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(clean)) return 'FF' + clean;
  if (/^[0-9A-F]{8}$/.test(clean)) return clean;
  if (/^[0-9A-F]{3}$/.test(clean)) {
    return (
      'FF' +
      clean
        .split('')
        .map((ch) => ch + ch)
        .join('')
    );
  }
  return fallback;
}

export function normalizeDrawingObject(d) {
  if (!d || typeof d !== 'object') return null;
  const rawType = String(d.type || 'horizontal_line');
  const type =
    rawType === 'hline'
      ? 'horizontal_line'
      : rawType === 'vline'
        ? 'vertical_line'
        : rawType === 'trend'
          ? 'trend_line'
          : rawType === 'fib'
            ? 'fib_retracement'
            : rawType;
  const colorHex = normalizeHexForWeb(d.colorHex || d.color, '#2962FF');
  const strokeW = Number(d.strokeWidthDp || d.strokeWidth || d.lineWidthPx || d.strokeWidthPx || 2);
  const base = {
    id: String(d.id || `${type}_${Date.now()}`),
    type,
    color: colorHex,
    colorHex,
    strokeWidth: strokeW,
    strokeWidthDp: strokeW,
    lineWidthPx: strokeW,
    visible: d.visible !== false,
    locked: Boolean(d.locked),
    label: d.label || '',
  };
  if (type === 'horizontal_line') {
    const p = Number(d.price !== undefined ? d.price : d.price1 || 0);
    return { ...base, price: p, price1: p };
  }
  if (type === 'vertical_line') {
    const t = Number(d.timeUtcMillis || (d.time1EpochSec ? d.time1EpochSec * 1000 : 0));
    return { ...base, timeUtcMillis: t };
  }
  if (type === 'trend_line' || type === 'fib_retracement') {
    const t1 = Number(d.startTimeUtcMillis || d.t1 || (d.time1EpochSec ? d.time1EpochSec * 1000 : 0));
    const t2 = Number(d.endTimeUtcMillis || d.t2 || (d.time2EpochSec ? d.time2EpochSec * 1000 : 0));
    const p1 = Number(d.startPrice !== undefined ? d.startPrice : d.p1 !== undefined ? d.p1 : d.price1 || 0);
    const p2 = Number(d.endPrice !== undefined ? d.endPrice : d.p2 !== undefined ? d.p2 : d.price2 || 0);
    return {
      ...base,
      startTimeUtcMillis: t1,
      endTimeUtcMillis: t2,
      startPrice: p1,
      endPrice: p2,
    };
  }
  if (type === 'long_position' || type === 'short_position') {
    return {
      ...base,
      startTimeUtcMillis: Number(d.startTimeUtcMillis || 0),
      endTimeUtcMillis: Number(d.endTimeUtcMillis || 0),
      entryPrice: Number(d.entryPrice || 0),
      targetPrice: Number(d.targetPrice || 0),
      stopPrice: Number(d.stopPrice || 0),
    };
  }
  const phase2Types = [
    'avwap',
    'regression_channel',
    'frvp',
    'gann_fan',
    'gann_box',
    'pitchfork',
    'fib_time_zone',
    'cyclic_lines',
    'fib_speed_fan',
    'abcd_pattern',
    'xabcd_pattern',
    'head_shoulders',
  ];
  if (phase2Types.includes(type)) {
    const anchors = Array.isArray(d.anchors)
      ? d.anchors.map((a) => ({
          timeUtcMillis: Number(a.timeUtcMillis || a.t || 0),
          price: Number(a.price !== undefined ? a.price : a.p || 0),
        }))
      : [];
    return {
      ...base,
      anchors,
      variant: String(d.variant || 'original'),
    };
  }
  return base;
}

function loadDrawingsByKey() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAWINGS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result = {};
    for (const [k, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        const normKey = normalizeCanonicalChartKey(k);
        result[normKey] = list.map(normalizeDrawingObject).filter(Boolean);
      }
    }
    return result;
  } catch {
    return {};
  }
}

function loadOpenTabsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OPEN_TABS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((t) => ({
      ...t,
      provider: 'tvdatafeed',
      showFutureProjection: false,
      showChronosForecast: false,
      showChronosBand: t.showChronosBand !== false,
      chronosHorizonBars: Math.max(1, Math.min(120, Number(t.chronosHorizonBars || 30))),
      chronosForecast: null,
      chronosStatus: 'IDLE',
      chronosError: '',
      showStructuralForecast: false,
      showForecastBand: t.showForecastBand !== false,
      forecastHorizonBars: Math.max(1, Math.min(120, Number(t.forecastHorizonBars || 30))),
      structuralForecast: null,
      structuralForecastStatus: 'IDLE',
      structuralForecastError: '',
      pinnedPreviousForecasts: [],
    }));
  } catch {
    return [];
  }
}

try {
  localStorage.removeItem('ci_saved_password');
} catch {
  // Ignore storage access errors
}

const isAutoAuthSaved =
  localStorage.getItem('ci_remember_creds') !== 'false' &&
  localStorage.getItem('ci_auto_authenticated') === 'true' &&
  Boolean(localStorage.getItem('ci_owner_username'));

const STORE_SINGLETON_KEY = '__CI_STORE_SINGLETON_V1__';
const _storeSingleton =
  globalThis[STORE_SINGLETON_KEY] ||
  (globalThis[STORE_SINGLETON_KEY] = {
    state: null,
    autoSyncCallback: null,
    autoSyncTimerId: null,
    suspendFocusPullUntilMs: 0,
    resolvedCandlesMemo: new Map(),
    serverHydratedCandleKeys: new Set(),
    candleCacheRev: 1,
  });

const _initialStoreState = {
  isDarkTheme: localStorage.getItem(STORAGE_KEY_THEME) !== 'false',
  isAuthenticated: isAutoAuthSaved,
  isOwnerRegistered: Boolean(localStorage.getItem('ci_owner_username')),
  ownerUsername: localStorage.getItem('ci_owner_username') || '',
  ownerEmail: localStorage.getItem('ci_owner_email') || '',
  userRole: localStorage.getItem('ci_user_role') || 'owner',
  adminUsers: {
    loading: false,
    loaded: false,
    error: '',
    users: [],
  },
  strategySimConfig: {
    engineMode: 'CLASSICAL',
    activeLabTab: 'overview',
    strategyId: 'trend_pullback_v1',
    presetId: 'EMA_TREND_PULLBACK',
    direction: 'BOTH',
    initialEquity: 1000.0,
    riskPerTradePct: 1.0,
    minRequiredRR: 2.0,
    rrRatio: 2.0,
    atrStopMult: 1.5,
    maxHoldBars: 64,
    duplicateCooldownBars: 4,
    spreadBps: 4.0,
    commissionBps: 5.0,
    slippageBps: 2.0,
    swapPerBarBps: 0.15,
    enabledStrategies: {
      trend_pullback_v1: true,
      rsi_reversion_v1: true,
      breakout_v1: true,
      sma_crossover_v1: true,
      rsi_dip_v1: true,
    },
    paramsByStrategy: {
      trend_pullback_v1: {
        pullbackLookback: 6,
        atrStopBuffer: 0.5,
        requirePriorBarBreak: true,
      },
      rsi_reversion_v1: {
        variant: 'RSI14',
        rsiThreshold: 30,
        connorsRsi2Threshold: 10,
        atrStopBuffer: 0.6,
      },
      breakout_v1: {
        breakoutPeriod: 20,
        useVolumeFilter: false,
        useAtrTrendFilter: true,
        atrStopBuffer: 0.5,
      },
      sma_crossover_v1: {
        smaPair: '20_50',
        requireCloseAlignment: true,
        useTrendStrengthFilter: true,
        atrStopBuffer: 0.6,
      },
      rsi_dip_v1: {
        rsiThreshold: 35,
        atrStopBuffer: 0.6,
      },
    },
  },
  savedPassword: '',
  rememberCredentials: localStorage.getItem('ci_remember_creds') !== 'false',
  authMode: 'login',
  authErrorKey: '',
  authInfoKey: '',
  statusBannerKey: '',

  currentScreen: 'watchlist',
  activeWorkspaceView: 'chart',
  activeNav: 'watchlist',
  isSideDrawerOpen: true,
  isFullscreen: false,
  activeModal: null,
  settingsTab: 'sources',
  showLoginPassword: false,

  watchlistSearchQuery: '',
  watchlistCategory: 'ALL',
  symbolOverviewCode: null,
  symbolOverviewRange: '5D',
  isAddSymbolModalOpen: false,
  activeRailPopup: null,
  mobileSheet: null,

  chartPreferences: loadPreferences(),
  symbols: loadSymbols(),
  drawingsByChartId: loadDrawingsByKey(),
  candleCache: {},

  openTabs: loadOpenTabsFromStorage(),
  activeTabId: (() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_TAB);
      if (saved) return saved;
    } catch {
      // Ignore
    }
    return null;
  })(),
  lastOpenedSymbolCode: localStorage.getItem(STORAGE_KEY_LAST_SYMBOL) || 'SPOTBRENT',

  systemStatus: null,
  isWorkspaceSyncing: false,
  lastWorkspaceSyncedAt: null,

  sourceExplorerMode: 'by_symbol',
  selectedExplorerProvider: 'tvdatafeed',
  symbolExplorerSearchQuery: '',
  settingsSourceCategory: 'ALL',
  providerCatalogStats: [],
  importBatches: [],
  importStatusMessage: '',
  activeColorPickerKey: null,

  rightPanelWidth: Math.max(
    185,
    Math.min(520, Number(localStorage.getItem('ci_right_panel_w') || 310))
  ),
  watchlistTopRatio: Math.max(
    0.22,
    Math.min(0.78, Number(localStorage.getItem('ci_wl_top_ratio') || 0.52))
  ),
};

if (_storeSingleton.state) {
  for (const [k, v] of Object.entries(_initialStoreState)) {
    if (!(k in _storeSingleton.state)) _storeSingleton.state[k] = v;
  }
} else {
  _storeSingleton.state = _initialStoreState;
}

export const state = _storeSingleton.state;

export function registerAutoSyncCallback(cb) {
  _storeSingleton.autoSyncCallback = cb;
}

export function scheduleDebouncedCloudSync() {
  if (typeof _storeSingleton.autoSyncCallback !== 'function') return;
  if (_storeSingleton.autoSyncTimerId) clearTimeout(_storeSingleton.autoSyncTimerId);
  _storeSingleton.autoSyncTimerId = setTimeout(() => {
    _storeSingleton.autoSyncTimerId = null;
    if (typeof _storeSingleton.autoSyncCallback === 'function') {
      _storeSingleton.autoSyncCallback();
    }
  }, 800);
}

export function saveLastOpenedSymbol(symbolCode) {
  if (!symbolCode) return;
  state.lastOpenedSymbolCode = String(symbolCode).trim().toUpperCase();
  safeLocalStorageSet(STORAGE_KEY_LAST_SYMBOL, state.lastOpenedSymbolCode);
}

export function savePanelLayout() {
  safeLocalStorageSet('ci_right_panel_w', String(Math.round(state.rightPanelWidth || 310)));
  safeLocalStorageSet('ci_wl_top_ratio', String(Number(state.watchlistTopRatio || 0.52).toFixed(3)));
}

export function saveActiveTabId(tabId) {
  state.activeTabId = tabId || null;
  try {
    if (tabId) safeLocalStorageSet(STORAGE_KEY_ACTIVE_TAB, String(tabId));
    else localStorage.removeItem(STORAGE_KEY_ACTIVE_TAB);
  } catch {
    // Ignore storage quota errors
  }
}

export function savePreferences(skipCloudSync = false) {
  if (!skipCloudSync) {
    state.chartPreferences.preferencesUpdatedAtMs = Date.now();
  }
  state.chartPreferences.indicatorCustomColors = normalizeIndicatorCustomColorsMap(
    state.chartPreferences.indicatorCustomColors
  );
  const sanitized = {
    ...state.chartPreferences,
    indicatorCustomColors: { ...state.chartPreferences.indicatorCustomColors },
  };
  delete sanitized.twelveDataApiKey;
  delete sanitized.stooqApiKey;
  delete sanitized.alphaVantageApiKey;
  delete sanitized.finnhubApiKey;
  safeLocalStorageSet(STORAGE_KEY_PREFS, JSON.stringify(sanitized));
  if (!skipCloudSync) scheduleDebouncedCloudSync();
}

export function suspendFocusPull(durationMs = 6000) {
  _storeSingleton.suspendFocusPullUntilMs = Math.max(
    _storeSingleton.suspendFocusPullUntilMs || 0,
    Date.now() + durationMs
  );
}

export function isFocusPullSuspended() {
  return Date.now() < (_storeSingleton.suspendFocusPullUntilMs || 0);
}

export function setIndicatorCustomColor(indKey, rawHex, skipCloudSync = false) {
  if (!indKey) return null;
  suspendFocusPull(15000);
  const fallback = DEFAULT_INDICATOR_COLORS[indKey] || '#2962FF';
  const cleanHex = normalizeHexForWeb(rawHex, fallback);
  if (!state.chartPreferences.indicatorCustomColors || typeof state.chartPreferences.indicatorCustomColors !== 'object') {
    state.chartPreferences.indicatorCustomColors = {};
  }
  const nextColors = {
    ...state.chartPreferences.indicatorCustomColors,
    [indKey]: cleanHex,
  };
  const alias = INDICATOR_COLOR_ALIASES[indKey];
  if (alias) {
    nextColors[alias] = cleanHex;
  }
  state.chartPreferences.indicatorCustomColors = nextColors;
  savePreferences(skipCloudSync);
  return cleanHex;
}

export function resetSingleIndicatorColor(indKey, skipCloudSync = false) {
  if (!indKey) return null;
  suspendFocusPull(15000);
  const nextColors = { ...(state.chartPreferences.indicatorCustomColors || {}) };
  delete nextColors[indKey];
  const alias = INDICATOR_COLOR_ALIASES[indKey];
  if (alias) delete nextColors[alias];
  state.chartPreferences.indicatorCustomColors = nextColors;
  savePreferences(skipCloudSync);
  return DEFAULT_INDICATOR_COLORS[indKey] || '#2962FF';
}

export function setChartAppearanceColor(target, rawHex, skipCloudSync = false) {
  const validTargets = ['bullColor', 'bearColor', 'trendColor', 'hLineColor', 'vLineColor'];
  if (!validTargets.includes(target)) return null;
  suspendFocusPull(15000);
  const fallback = DEFAULT_PREFS[target] || '#2962FF';
  const cleanHex = normalizeHexForWeb(rawHex, fallback);
  state.chartPreferences[target] = cleanHex;
  if (target === 'trendColor') {
    state.chartPreferences.defaultDrawingColorHex = cleanHex;
  }
  savePreferences(skipCloudSync);
  return cleanHex;
}

export function resetIndicatorColorsToDefault() {
  suspendFocusPull(15000);
  state.chartPreferences.indicatorCustomColors = {};
  state.chartPreferences.indMaFamilyColorHex = 'FF2962FF';
  state.chartPreferences.indBandsFamilyColorHex = 'FFA855F7';
  state.chartPreferences.indLevelsFamilyColorHex = 'FFF59E0B';
  state.chartPreferences.indTrendFamilyColorHex = 'FF14B8A6';
  state.chartPreferences.indSmcFamilyColorHex = 'FFEC4899';
  savePreferences(false);
}

export const INDICATOR_FLAG_KEYS = [
  'showSma20',
  'showSma50',
  'showSma200',
  'showEma20',
  'showEma50',
  'showEma200',
  'showSupertrend',
  'showVwap',
  'showPsar',
  'showIchimoku',
  'showKeltner',
  'showDonchian',
  'showMtfEma',
  'showKillzones',
  'showBollinger',
  'showOverlayMacd',
  'showRsi14',
  'showMacd',
  'showAtr14',
  'showAdx14',
  'showStoch14',
  'showCci20',
  'showWillR14',
  'showObv',
  'showCmf20',
  'showRoc12',
  'showSmcStructure',
  'showMsbOb',
  'msbShowSessions',
  'msbShowDashboard',
  'showFvg',
  'showVolumeProfile',
  'showPivotPoints',
  'showSrZones',
  'showCandlePatterns',
  'showChronosBand',
  'showForecastBand',
];

export function syncIndicatorsAcrossTabsAndPrefs(sourceTab, skipSave = false) {
  if (!sourceTab) return;
  for (const k of INDICATOR_FLAG_KEYS) {
    const val = Boolean(sourceTab[k]);
    state.chartPreferences[k] = val;
    for (const tab of state.openTabs) {
      tab[k] = val;
    }
  }
  if (sourceTab.bollingerPeriod !== undefined) {
    const bp = Math.max(2, Math.min(200, Math.round(Number(sourceTab.bollingerPeriod) || 20)));
    state.chartPreferences.bollingerPeriod = bp;
    for (const tab of state.openTabs) {
      tab.bollingerPeriod = bp;
    }
  }
  if (sourceTab.bollingerStdDev !== undefined) {
    const bsd = Math.max(0.5, Math.min(5.0, Number(sourceTab.bollingerStdDev) || 2.0));
    state.chartPreferences.bollingerStdDev = bsd;
    for (const tab of state.openTabs) {
      tab.bollingerStdDev = bsd;
    }
  }
  if (sourceTab.volumePaneRatio !== undefined) {
    const vr = Math.max(0.12, Math.min(0.35, Number(sourceTab.volumePaneRatio) || 0.22));
    state.chartPreferences.volumePaneRatio = vr;
    for (const tab of state.openTabs) {
      tab.volumePaneRatio = vr;
    }
  }
  if (sourceTab.pivotType !== undefined) {
    const rawPt = String(sourceTab.pivotType || 'STANDARD').toUpperCase();
    const validPt = ['STANDARD', 'FIBONACCI', 'CAMARILLA', 'WOODIE'].includes(rawPt) ? rawPt : 'STANDARD';
    state.chartPreferences.pivotType = validPt;
    for (const tab of state.openTabs) {
      tab.pivotType = validPt;
    }
  }
  if (sourceTab.msbZScoreThreshold !== undefined) {
    const zt = Math.max(0.0, Math.min(3.0, Number(sourceTab.msbZScoreThreshold) || 0.5));
    state.chartPreferences.msbZScoreThreshold = zt;
    for (const tab of state.openTabs) {
      tab.msbZScoreThreshold = zt;
    }
  }
  if (sourceTab.chronosHorizonBars !== undefined) {
    const ch = Math.max(1, Math.min(120, Math.round(Number(sourceTab.chronosHorizonBars) || 30)));
    state.chartPreferences.chronosHorizonBars = ch;
    for (const tab of state.openTabs) {
      tab.chronosHorizonBars = ch;
    }
  }
  if (!skipSave) {
    savePreferences();
    saveOpenTabsToStorage();
  }
}

function shiftHexShade(rawHex, lumDelta = 0, satBoost = 0) {
  const hex = normalizeHexForWeb(rawHex, '#2962FF').slice(1);
  let r = parseInt(hex.slice(0, 2), 16);
  let g = parseInt(hex.slice(2, 4), 16);
  let b = parseInt(hex.slice(4, 6), 16);
  if (lumDelta > 0) {
    r = Math.round(r + (255 - r) * lumDelta);
    g = Math.round(g + (255 - g) * lumDelta);
    b = Math.round(b + (255 - b) * lumDelta);
  } else if (lumDelta < 0) {
    const f = 1 + lumDelta;
    r = Math.round(r * f);
    g = Math.round(g * f);
    b = Math.round(b * f);
  }
  if (satBoost !== 0) {
    const avg = (r + g + b) / 3;
    r = Math.round(avg + (r - avg) * (1 + satBoost));
    g = Math.round(avg + (g - avg) * (1 + satBoost));
    b = Math.round(avg + (b - avg) * (1 + satBoost));
  }
  const clamp = (v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0').toUpperCase();
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function hexToRgba(rawHex, alpha = 1) {
  const hex = normalizeHexForWeb(rawHex, '#2962FF').slice(1);
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getIndicatorColorPalette(prefs = state.chartPreferences) {
  const p = prefs || DEFAULT_PREFS;
  const customs = p.indicatorCustomColors || {};

  const getColor = (key) => {
    const custom = customs[key] || (INDICATOR_COLOR_ALIASES[key] ? customs[INDICATOR_COLOR_ALIASES[key]] : null);
    if (custom && typeof custom === 'string' && /^#[0-9A-Fa-f]{6}$/.test(custom)) {
      return custom.toUpperCase();
    }
    return DEFAULT_INDICATOR_COLORS[key] || '#2962FF';
  };

  const bollingerColor = getColor('bollinger');
  const keltnerColor = getColor('keltner');
  const donchianColor = getColor('donchian');
  const pivotColor = getColor('pivotPoints');
  const vrvpColor = getColor('volumeProfile');
  const psarColor = getColor('psar');
  const ichimokuColor = getColor('ichimoku');
  const supertrendColor = getColor('supertrend');
  const macdColor = getColor('macd');

  return {
    getColor,
    maBase: normalizeHexForWeb(p.indMaFamilyColorHex, '#2962FF'),
    bandsBase: normalizeHexForWeb(p.indBandsFamilyColorHex, '#A855F7'),
    levelsBase: normalizeHexForWeb(p.indLevelsFamilyColorHex, '#F59E0B'),
    trendBase: normalizeHexForWeb(p.indTrendFamilyColorHex, '#14B8A6'),
    smcBase: normalizeHexForWeb(p.indSmcFamilyColorHex, '#EC4899'),
    // Category 1: Moving Averages (Individual customizable colors, default graduated blues/cyans)
    sma20: getColor('sma20'),
    sma50: getColor('sma50'),
    sma200: getColor('sma200'),
    ema20: getColor('ema20'),
    ema50: getColor('ema50'),
    ema200: getColor('ema200'),
    mtfEma: getColor('mtfEma'),

    // Category 2: Volatility Channels & Bands
    bollinger: bollingerColor,
    bollingerFill: hexToRgba(bollingerColor, 0.08),
    bollingerStroke: hexToRgba(bollingerColor, 0.72),
    keltner: keltnerColor,
    keltnerFill: hexToRgba(keltnerColor, 0.07),
    keltnerStroke: hexToRgba(keltnerColor, 0.72),
    donchian: donchianColor,
    donchianMid: hexToRgba(donchianColor, 0.7),

    // Category 3: Institutional Levels, Pivots & Volume Profile
    vwap: getColor('vwap'),
    pivotP: pivotColor,
    pivotR1: shiftHexShade(pivotColor, 0.16, 0.05),
    pivotR2: shiftHexShade(pivotColor, 0.28, 0.08),
    pivotR3: shiftHexShade(pivotColor, 0.40, 0.10),
    pivotR4: shiftHexShade(pivotColor, 0.52, 0.12),
    pivotS1: shiftHexShade(pivotColor, -0.14, 0.05),
    pivotS2: shiftHexShade(pivotColor, -0.26, 0.08),
    pivotS3: shiftHexShade(pivotColor, -0.38, 0.10),
    pivotS4: shiftHexShade(pivotColor, -0.48, 0.12),
    vrvpPoc: vrvpColor,
    vrvpVa: shiftHexShade(vrvpColor, 0.25, 0.08),

    // Category 4: Trend Systems & Cloud
    supertrend: supertrendColor,
    psar: psarColor,
    ichimoku: ichimokuColor,
    ichimokuTenkan: getColor('ichimokuTenkan'),
    ichimokuKijun: getColor('ichimokuKijun'),
    ichimokuCloud: getColor('ichimokuCloud'),
    ichimokuChikou: getColor('ichimokuChikou'),
    overlayMacd: getColor('overlayMacd'),
    futureProjection: getColor('futureProjection'),
    chronosQ50: getColor('chronosQ50'),
    chronosBand: getColor('chronosBand'),

    // Category 5: Smart Money Concepts (SMC) & Session Killzones
    smcStructure: getColor('smcStructure'),
    smcBullBos: getColor('smcBullBos'),
    smcBearBos: getColor('smcBearBos'),
    smcBullChoch: getColor('smcBullChoch'),
    smcBearChoch: getColor('smcBearChoch'),
    smcEqh: getColor('smcEqh'),
    smcEql: getColor('smcEql'),
    fvg: getColor('fvg'),
    fvgBull: getColor('fvgBull'),
    fvgBear: getColor('fvgBear'),
    killzones: getColor('killzones'),
    msbOb: getColor('msbOb'),
    msbObBull: getColor('msbObBull'),
    msbObBear: getColor('msbObBear'),
    msbHpOb: getColor('msbHpOb'),

    // Category 6: Sub-Pane Oscillators
    rsi14: getColor('rsi14'),
    macd: macdColor,
    macdLine: getColor('macdLine'),
    macdSignal: getColor('macdSignal'),
    macdHistBull: getColor('macdHistBull'),
    macdHistBear: getColor('macdHistBear'),
    atr14: getColor('atr14'),
    adx14: getColor('adx14'),
    adxLine: getColor('adxLine'),
    plusDi: getColor('plusDi'),
    minusDi: getColor('minusDi'),
    stoch14: getColor('stoch14'),
    stochK: getColor('stochK'),
    stochD: getColor('stochD'),
    cci20: getColor('cci20'),
    willr14: getColor('willr14'),
    obv: getColor('obv'),
    cmf20: getColor('cmf20'),
    roc12: getColor('roc12'),
  };
}

export function resetColorsToDefault() {
  state.chartPreferences.bullColor = DEFAULT_PREFS.bullColor;
  state.chartPreferences.bearColor = DEFAULT_PREFS.bearColor;
  state.chartPreferences.trendColor = DEFAULT_PREFS.trendColor;
  state.chartPreferences.hLineColor = DEFAULT_PREFS.hLineColor;
  state.chartPreferences.vLineColor = DEFAULT_PREFS.vLineColor;
  state.chartPreferences.defaultDrawingColorHex = DEFAULT_PREFS.defaultDrawingColorHex;
  state.chartPreferences.defaultDrawingWidthPx = DEFAULT_PREFS.defaultDrawingWidthPx;
  state.chartPreferences.indicatorCustomColors = {};
  for (const tab of state.openTabs) {
    tab.activeDrawingColor = DEFAULT_PREFS.defaultDrawingColorHex;
    tab.activeDrawingColorHex = DEFAULT_PREFS.defaultDrawingColorHex;
    tab.activeDrawingWidthPx = DEFAULT_PREFS.defaultDrawingWidthPx;
  }
  savePreferences();
  saveOpenTabsToStorage();
}

export function resetAlgoParamsToDefault() {
  state.chartPreferences.candleFetchLimit = DEFAULT_PREFS.candleFetchLimit;
  state.chartPreferences.zoomStepCandles = DEFAULT_PREFS.zoomStepCandles;
  state.chartPreferences.drawingHitTolerancePx = DEFAULT_PREFS.drawingHitTolerancePx;
  state.chartPreferences.bollingerPeriod = DEFAULT_PREFS.bollingerPeriod;
  state.chartPreferences.bollingerStdDev = DEFAULT_PREFS.bollingerStdDev;
  savePreferences();
}

export function resetAllPreferencesToDefault() {
  Object.assign(state.chartPreferences, { ...DEFAULT_PREFS });
  for (const tab of state.openTabs) {
    tab.activeDrawingColor = DEFAULT_PREFS.defaultDrawingColorHex;
    tab.activeDrawingColorHex = DEFAULT_PREFS.defaultDrawingColorHex;
    tab.activeDrawingWidthPx = DEFAULT_PREFS.defaultDrawingWidthPx;
    tab.volumePaneRatio = DEFAULT_PREFS.volumePaneRatio || 0.22;
  }
  savePreferences();
  saveOpenTabsToStorage();
}

export function saveSymbolsToStorage(skipCloudSync = false) {
  const clean = state.symbols.map((s) => ({
    symbolCode: s.symbolCode,
    customTitle: s.customTitle || '',
    decimals: s.decimals,
    inWatchlist: s.inWatchlist,
    activeProvider: s.activeProvider,
    timeframe: s.timeframe,
    lastClose: s.lastClose,
    lastCandleUtc: s.lastCandleUtc,
    lastCandleCloseMs: Number(s.lastCandleCloseMs || 0),
    lastSuccessfulFetchMs: Number(s.lastSuccessfulFetchMs || 0),
    isCustom: Boolean(s.isCustom),
  }));
  safeLocalStorageSet(STORAGE_KEY_SYMBOLS, JSON.stringify(clean));
  if (!skipCloudSync) scheduleDebouncedCloudSync();
}

export const saveSymbols = saveSymbolsToStorage;

export function saveDrawings(chartKey, drawingsList, skipCloudSync = false) {
  const normKey = normalizeCanonicalChartKey(chartKey);
  if (normKey && Array.isArray(drawingsList)) {
    state.drawingsByChartId[normKey] = drawingsList.map(normalizeDrawingObject).filter(Boolean);
  }
  safeLocalStorageSet(STORAGE_KEY_DRAWINGS, JSON.stringify(state.drawingsByChartId));
  if (!skipCloudSync) scheduleDebouncedCloudSync();
}

export function saveOpenTabsToStorage(skipCloudSync = false) {
  const clean = state.openTabs.map((t) => ({
    tabId: t.tabId,
    symbolCode: t.symbolCode,
    provider: t.provider,
    timeframe: t.timeframe,
    chartType: t.chartType || 'candles',
    visibleCount: t.visibleCount || 48,
    scrollOffset: t.scrollOffset || 0,
    priceScaleFactor: t.priceScaleFactor || 1.0,
    verticalPriceOffset: t.verticalPriceOffset || 0.0,
    isLogScale: Boolean(t.isLogScale),
    selectedRangePreset: t.selectedRangePreset || null,
    showSma20: Boolean(t.showSma20),
    showSma50: Boolean(t.showSma50),
    showSma200: Boolean(t.showSma200),
    showEma20: Boolean(t.showEma20),
    showEma50: Boolean(t.showEma50),
    showEma200: Boolean(t.showEma200),
    showSupertrend: Boolean(t.showSupertrend),
    showVwap: Boolean(t.showVwap),
    showPsar: Boolean(t.showPsar),
    showIchimoku: Boolean(t.showIchimoku),
    showKeltner: Boolean(t.showKeltner),
    showDonchian: Boolean(t.showDonchian),
    showMtfEma: Boolean(t.showMtfEma),
    showKillzones: Boolean(t.showKillzones),
    showBollinger: Boolean(t.showBollinger),
    showOverlayMacd: Boolean(t.showOverlayMacd),
    showVolume: t.showVolume !== false,
    volumePaneRatio: Math.max(
      0.12,
      Math.min(0.35, Number(t.volumePaneRatio || state.chartPreferences.volumePaneRatio || 0.22))
    ),
    pitchforkVariant: t.pitchforkVariant || 'original',
    showRsi14: Boolean(t.showRsi14),
    showMacd: Boolean(t.showMacd),
    showAtr14: Boolean(t.showAtr14),
    showAdx14: Boolean(t.showAdx14),
    showStoch14: Boolean(t.showStoch14),
    showCci20: Boolean(t.showCci20),
    showWillR14: Boolean(t.showWillR14),
    showObv: Boolean(t.showObv),
    showCmf20: Boolean(t.showCmf20),
    showRoc12: Boolean(t.showRoc12),
    showSmcStructure: Boolean(t.showSmcStructure),
    showMsbOb: Boolean(t.showMsbOb),
    msbZScoreThreshold: Math.max(
      0.0,
      Math.min(3.0, Number(t.msbZScoreThreshold ?? state.chartPreferences.msbZScoreThreshold ?? 0.5))
    ),
    msbShowSessions: t.msbShowSessions !== false,
    msbShowDashboard: t.msbShowDashboard !== false,
    showFvg: Boolean(t.showFvg),
    showVolumeProfile: Boolean(t.showVolumeProfile),
    showPivotPoints: Boolean(t.showPivotPoints),
    showSrZones: Boolean(t.showSrZones),
    showCandlePatterns: Boolean(t.showCandlePatterns),
    pivotType: String(t.pivotType || state.chartPreferences.pivotType || 'STANDARD').toUpperCase(),
    showFutureProjection: false,
    showChronosForecast: false,
    showChronosBand: t.showChronosBand !== false,
    chronosHorizonBars: Math.max(1, Math.min(120, Number(t.chronosHorizonBars || state.chartPreferences.chronosHorizonBars || 30))),
    showStructuralForecast: false,
    showForecastBand: t.showForecastBand !== false,
    forecastHorizonBars: Math.max(1, Math.min(120, Number(t.forecastHorizonBars || state.chartPreferences.forecastHorizonBars || 30))),
    selectedForecastModelId: String(t.selectedForecastModelId || state.chartPreferences.selectedForecastModelId || 'AUTO'),
    structuralForecastModel: /^(AUTO|[a-z0-9_]+)$/.test(String(t.structuralForecastModel || '')) ? String(t.structuralForecastModel) : 'structural_wave_js',
    isMagnetMode: Boolean(t.isMagnetMode),
    activeDrawingColor:
      t.activeDrawingColorHex || t.activeDrawingColor || state.chartPreferences.defaultDrawingColorHex || '#2962FF',
    activeDrawingColorHex:
      t.activeDrawingColorHex || t.activeDrawingColor || state.chartPreferences.defaultDrawingColorHex || '#2962FF',
    activeDrawingWidthPx: Number(t.activeDrawingWidthPx || state.chartPreferences.defaultDrawingWidthPx || 2.0),
  }));
  safeLocalStorageSet(STORAGE_KEY_OPEN_TABS, JSON.stringify(clean));
  if (!skipCloudSync) {
    suspendFocusPull(15000);
    state.chartPreferences.preferencesUpdatedAtMs = Date.now();
    savePreferences(true);
    scheduleDebouncedCloudSync();
  }
}

export const saveOpenTabs = saveOpenTabsToStorage;

function inferSymbolCodeFromCacheKey(key) {
  const parts = String(key || '').split('_');
  return parts[0] || '';
}

const _resolvedCandlesMemo = _storeSingleton.resolvedCandlesMemo;

function loadCandlesFromLocalStorage(key, timeframe, symbolCode = '') {
  try {
    const raw = localStorage.getItem(STORAGE_CANDLES_PREFIX + key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];
    const sym = symbolCode || inferSymbolCodeFromCacheKey(key);
    const last = parsed[parsed.length - 1];
    // Fast-path: if bars were already normalized by saveCandlesToCache, avoid O(N) re-normalization
    if (last && typeof last.open_time_utc_ms === 'number' && last.open_time_utc_ms > 0 && last.is_closed === true) {
      if (PriceFormatter.isCandleClosed(last.open_time_utc_ms, timeframe, Date.now(), sym)) {
        return parsed;
      }
      return parsed.slice(0, -1);
    }
    return mergeCandlesIdempotent([], parsed, timeframe, Date.now(), sym);
  } catch {
    return [];
  }
}

export function saveCandlesToCache(key, candles, maxLimit = 5000, symbolCode = '') {
  const parts = String(key).split('_');
  const tf = parts[parts.length - 1] || 'M15';
  const sym = symbolCode || inferSymbolCodeFromCacheKey(key);
  const normalized = mergeCandlesIdempotent([], candles, tf, Date.now(), sym).slice(
    -Math.max(40, Math.min(5000, maxLimit))
  );
  state.candleCache[key] = normalized;
  _storeSingleton.candleCacheRev = (_storeSingleton.candleCacheRev || 1) + 1;
  _resolvedCandlesMemo.clear();
  safeLocalStorageSet(
    STORAGE_CANDLES_PREFIX + key,
    JSON.stringify(normalized.slice(-LOCAL_CANDLE_CACHE_MAX_BARS)),
    { isCandleCache: true }
  );
}

export function markCandleKeyHydratedFromServer(key) {
  if (!key) return;
  if (!_storeSingleton.serverHydratedCandleKeys) {
    _storeSingleton.serverHydratedCandleKeys = new Set();
  }
  _storeSingleton.serverHydratedCandleKeys.add(String(key));
}

export function isCandleKeyHydratedFromServer(key) {
  if (!key) return false;
  if (!_storeSingleton.serverHydratedCandleKeys) {
    _storeSingleton.serverHydratedCandleKeys = new Set();
  }
  return _storeSingleton.serverHydratedCandleKeys.has(String(key));
}

export function getCachedOrAggregatedCandles(symbolCode, provider, timeframe) {
  const rawTf = String(timeframe || 'M15').toUpperCase();
  const normTf = provider === 'eia_brent_spot' ? 'D1' : provider === 'stooq' && rawTf !== 'W1' ? 'D1' : rawTf;
  const exactKey = `${symbolCode}_${provider}_${normTf}`;
  const memoKey = `${exactKey}@${_storeSingleton.candleCacheRev || 1}`;
  const memoHit = _resolvedCandlesMemo.get(memoKey);
  if (memoHit) {
    return memoHit;
  }

  let current = state.candleCache[exactKey];
  if (!current || current.length === 0) {
    current = loadCandlesFromLocalStorage(exactKey, normTf, symbolCode);
    if (current.length > 0) {
      state.candleCache[exactKey] = current;
    }
  }

  const minNativeBars =
    normTf === 'M15'
      ? 300
      : normTf === 'M30' || normTf === 'H1'
        ? 240
        : normTf === 'H4'
          ? 180
          : normTf === 'D1'
            ? 250
            : 140;
  const hasFullNativeCache = Array.isArray(current) && current.length >= minNativeBars;

  if (!hasFullNativeCache && (normTf === 'M30' || normTf === 'H1' || normTf === 'H4')) {
    const m15Key = `${symbolCode}_${provider}_M15`;
    let m15 = state.candleCache[m15Key];
    if (!m15) {
      m15 = loadCandlesFromLocalStorage(m15Key, 'M15', symbolCode);
      if (m15.length > 0) state.candleCache[m15Key] = m15;
    }
    if (m15 && m15.length > 0) {
      const aggFromM15 = TimeframeAggregator.aggregateCandles(m15, normTf, Date.now(), symbolCode);
      if (aggFromM15.length > 0) {
        current = mergeCandlesIdempotent(current || [], aggFromM15, normTf, Date.now(), symbolCode);
      }
    }
    if (normTf === 'H4') {
      const h1Key = `${symbolCode}_${provider}_H1`;
      let h1 = state.candleCache[h1Key];
      if (!h1) {
        h1 = loadCandlesFromLocalStorage(h1Key, 'H1', symbolCode);
        if (h1.length > 0) state.candleCache[h1Key] = h1;
      }
      if (h1 && h1.length > 0) {
        const aggFromH1 = TimeframeAggregator.aggregateCandles(h1, 'H4', Date.now(), symbolCode);
        if (aggFromH1.length > 0) {
          current = mergeCandlesIdempotent(current || [], aggFromH1, 'H4', Date.now(), symbolCode);
        }
      }
    }
  } else if (normTf === 'D1' && (!current || current.length === 0)) {
    const h4Key = `${symbolCode}_${provider}_H4`;
    let h4 = state.candleCache[h4Key];
    if (!h4) {
      h4 = loadCandlesFromLocalStorage(h4Key, 'H4', symbolCode);
      if (h4.length > 0) state.candleCache[h4Key] = h4;
    }
    if (h4 && h4.length >= 360) {
      const agg = TimeframeAggregator.aggregateCandles(h4, 'D1', Date.now(), symbolCode);
      if (agg.length >= 60) current = agg;
    }
  } else if (normTf === 'W1' && (!current || current.length === 0)) {
    const d1Key = `${symbolCode}_${provider}_D1`;
    let d1 = state.candleCache[d1Key];
    if (!d1) {
      d1 = loadCandlesFromLocalStorage(d1Key, 'D1', symbolCode);
      if (d1.length > 0) state.candleCache[d1Key] = d1;
    }
    if (d1 && d1.length > 0) {
      current = TimeframeAggregator.aggregateCandles(d1, 'W1', Date.now(), symbolCode);
    } else {
      const h4Key = `${symbolCode}_${provider}_H4`;
      let h4 = state.candleCache[h4Key];
      if (!h4) {
        h4 = loadCandlesFromLocalStorage(h4Key, 'H4', symbolCode);
        if (h4.length > 0) state.candleCache[h4Key] = h4;
      }
      if (h4 && h4.length > 0) {
        current = TimeframeAggregator.aggregateCandles(h4, 'W1', Date.now(), symbolCode);
      }
    }
  }

  const result = current || [];
  if (result.length > 0) {
    state.candleCache[exactKey] = result;
  }
  _resolvedCandlesMemo.set(memoKey, result);
  return result;
}

export const CHRONOS2_PINNED_MODEL_ID = 'amazon/chronos-2';
export const CHRONOS2_PINNED_REVISION_SHA = '29ec3766d36d6f73f0696f85560a422f50e8498c';

/**
 * Strictly validates that a Chronos-2 forecast payload belongs to the exact
 * current (symbolCode, provider, timeframe, lastClosedCandleOpenMs, horizon, revision).
 * Prevents any stale forecast from a previous symbol/provider/timeframe/candle from rendering.
 */
export function isChronosForecastMatchingTab(tab, forecastPayload = tab?.chronosForecast) {
  if (!tab || !forecastPayload || typeof forecastPayload !== 'object') return false;
  if (forecastPayload.status !== 'READY') return false;
  if (!Array.isArray(forecastPayload.forecast) || forecastPayload.forecast.length === 0) return false;

  const model = forecastPayload.model || {};
  const series = forecastPayload.series || {};

  if (model.model_id !== CHRONOS2_PINNED_MODEL_ID) return false;
  if (model.hf_revision_sha !== CHRONOS2_PINNED_REVISION_SHA) return false;

  const tabSym = String(tab.symbolCode || '').trim().toUpperCase();
  const tabProv = String(tab.provider || 'tvdatafeed').trim().toLowerCase();
  const tabTf = String(tab.timeframe || 'M15').trim().toUpperCase();
  const tabHorizon = Math.max(1, Math.min(120, Math.round(Number(tab.chronosHorizonBars || state.chartPreferences.chronosHorizonBars || 30))));

  if (String(series.symbol || '').trim().toUpperCase() !== tabSym) return false;
  if (String(series.provider || '').trim().toLowerCase() !== tabProv) return false;
  if (String(series.timeframe || '').trim().toUpperCase() !== tabTf) return false;
  if (Number(model.horizon_bars || 0) !== tabHorizon) return false;

  const candles = Array.isArray(tab.candles) ? tab.candles : [];
  if (candles.length === 0) return false;
  const nowMs = Date.now();
  let lastClosedOpenMs = 0;
  let lastClosedPrice = NaN;
  for (let i = candles.length - 1; i >= 0; i--) {
    const c = candles[i];
    const openMs = Number(c?.open_time_utc_ms || 0);
    if (openMs > 0 && c?.is_closed !== false && PriceFormatter.isCandleClosed(openMs, tabTf, nowMs, tabSym)) {
      lastClosedOpenMs = openMs;
      lastClosedPrice = Number(c?.close);
      break;
    }
  }
  if (lastClosedOpenMs <= 0) {
    const tail = candles[candles.length - 1];
    lastClosedOpenMs = Number(tail?.open_time_utc_ms || 0);
    lastClosedPrice = Number(tail?.close);
  }
  if (lastClosedOpenMs <= 0) return false;

  if (Number(series.origin_open_time_utc_ms) !== lastClosedOpenMs) return false;
  if (
    series.last_closed_price !== undefined &&
    Number.isFinite(lastClosedPrice) &&
    Math.abs(Number(series.last_closed_price) - lastClosedPrice) > 1e-8
  ) {
    return false;
  }
  return true;
}

export function clearTabChronosForecast(tab) {
  if (!tab) return;
  tab.chronosForecast = null;
  tab.chronosStatus = 'IDLE';
  tab.chronosError = '';
}

export function invalidateTabChronosIfStale(tab) {
  if (!tab) return;
  if (tab.chronosForecast && !isChronosForecastMatchingTab(tab, tab.chronosForecast)) {
    clearTabChronosForecast(tab);
    tab.showChronosForecast = false;
  }
}

export function reconcileTabChronosStateOnRender(tab) {
  if (!tab) return;
  if (tab.showChronosForecast) {
    if (tab.chronosForecast) {
      if (isChronosForecastMatchingTab(tab, tab.chronosForecast)) {
        tab.chronosStatus = 'READY';
        tab.chronosError = '';
      } else {
        // Strictly on-demand: Invalidate previous forecast without auto-executing,
        // while preserving active PROCESSING / ERROR states from explicit user clicks.
        tab.chronosForecast = null;
        if (tab.chronosStatus === 'READY') {
          tab.chronosStatus = 'IDLE';
          tab.chronosError = '';
        }
      }
    }
  } else if (tab.chronosForecast || tab.chronosStatus !== 'IDLE' || tab.chronosError) {
    clearTabChronosForecast(tab);
  }
}

export function resolveForecastOriginCandleIndex(
  candles,
  originOpenMs,
  timeframe = 'M15',
  symbolCode = '',
  allowNearestClosed = false
) {
  if (!Array.isArray(candles) || candles.length === 0 || !(Number(originOpenMs) > 0)) {
    return { originIdx: -1, latestClosedIdx: -1, latestClosedOpenMs: 0 };
  }
  const targetMs = Number(originOpenMs);
  const tf = String(timeframe || 'M15').trim().toUpperCase();
  const sym = String(symbolCode || '').trim().toUpperCase();
  const nowMs = Date.now();

  let originIdx = -1;
  let nearestClosedIdx = -1;
  let nearestClosedDiff = Infinity;
  let latestClosedIdx = -1;
  let latestClosedOpenMs = 0;

  for (let i = candles.length - 1; i >= 0; i--) {
    const c = candles[i];
    const openMs = Number(c?.open_time_utc_ms || (c?.openTimeSec ? c.openTimeSec * 1000 : 0));
    const isClosed =
      openMs > 0 && c?.is_closed !== false && PriceFormatter.isCandleClosed(openMs, tf, nowMs, sym);
    if (latestClosedIdx < 0 && isClosed) {
      latestClosedIdx = i;
      latestClosedOpenMs = openMs;
    }
    if (originIdx < 0 && openMs === targetMs) {
      originIdx = i;
    }
    if (allowNearestClosed && isClosed && openMs <= targetMs) {
      const diff = targetMs - openMs;
      if (diff < nearestClosedDiff) {
        nearestClosedDiff = diff;
        nearestClosedIdx = i;
      }
    }
    if (latestClosedIdx >= 0 && originIdx >= 0) break;
  }

  if (originIdx < 0 && allowNearestClosed && nearestClosedIdx >= 0) {
    originIdx = nearestClosedIdx;
  }

  return { originIdx, latestClosedIdx, latestClosedOpenMs };
}

export function evaluateOnChartForecastProgress(candles, forecastPayload, timeframe = 'M15', symbolCode = '') {
  if (
    !Array.isArray(candles) ||
    candles.length === 0 ||
    !forecastPayload ||
    !Array.isArray(forecastPayload.forecast) ||
    forecastPayload.forecast.length === 0
  ) {
    return null;
  }
  const series = forecastPayload.series || {};
  const originOpenMs = Number(series.origin_open_time_utc_ms || 0);
  if (!(originOpenMs > 0)) return null;

  const tf = String(timeframe || series.timeframe || 'M15').trim().toUpperCase();
  const sym = String(symbolCode || series.symbol || '').trim().toUpperCase();
  const isLedgerReplay = Boolean(forecastPayload.isLedgerSnapshotReplay);

  const { originIdx, latestClosedIdx, latestClosedOpenMs } = resolveForecastOriginCandleIndex(
    candles,
    originOpenMs,
    tf,
    sym,
    isLedgerReplay
  );

  if (originIdx < 0 || latestClosedIdx < originIdx) return null;

  const originCandle = candles[originIdx];
  const originClose = Number(originCandle?.close);
  const elapsedBars = Math.max(0, latestClosedIdx - originIdx);
  const horizonBars = forecastPayload.forecast.length;
  const evaluatedBars = Math.min(elapsedBars, horizonBars);

  const items = [];
  let inBandCount = 0;
  let errPctSum = 0;
  let errPctCount = 0;

  for (let step = 1; step <= evaluatedBars; step++) {
    const candleIdx = originIdx + step;
    const actualCandle = candles[candleIdx];
    const fp = forecastPayload.forecast[step - 1];
    if (!actualCandle || !fp) continue;
    const actualClose = Number(actualCandle.close);
    const predQ50 = Number(fp.q50_median);
    const rawQ10 = Number(fp.q10);
    const rawQ90 = Number(fp.q90);
    const rawQ25 = Number(fp.q25);
    const rawQ75 = Number(fp.q75);
    const bandLow = Number.isFinite(rawQ10) && rawQ10 > 0 ? rawQ10 : rawQ25;
    const bandHigh = Number.isFinite(rawQ90) && rawQ90 > 0 ? rawQ90 : rawQ75;
    const inBand =
      Number.isFinite(actualClose) &&
      Number.isFinite(bandLow) &&
      Number.isFinite(bandHigh) &&
      actualClose >= Math.min(bandLow, bandHigh) &&
      actualClose <= Math.max(bandLow, bandHigh);
    if (inBand) inBandCount += 1;

    const absErrPct =
      Number.isFinite(actualClose) && actualClose > 0 && Number.isFinite(predQ50)
        ? (Math.abs(actualClose - predQ50) / actualClose) * 100
        : null;
    const signedErrPct =
      Number.isFinite(actualClose) && Number.isFinite(predQ50) && predQ50 > 0
        ? ((actualClose - predQ50) / predQ50) * 100
        : null;
    if (Number.isFinite(absErrPct)) {
      errPctSum += absErrPct;
      errPctCount += 1;
    }

    items.push({
      step,
      candleIdx,
      openTimeMs: Number(actualCandle.open_time_utc_ms || (actualCandle.openTimeSec ? actualCandle.openTimeSec * 1000 : 0)),
      actualClose,
      predQ50,
      bandLow,
      bandHigh,
      inBand,
      absErrPct,
      signedErrPct,
    });
  }

  let latestDirMatch = null;
  if (items.length > 0 && Number.isFinite(originClose)) {
    const lastEval = items[items.length - 1];
    const predDelta = lastEval.predQ50 - originClose;
    const actualDelta = lastEval.actualClose - originClose;
    if (Math.abs(predDelta) > 1e-9 && Math.abs(actualDelta) > 1e-9) {
      latestDirMatch = Math.sign(predDelta) === Math.sign(actualDelta);
    }
  }

  return {
    originIdx,
    originOpenMs,
    originClose,
    latestClosedIdx,
    latestClosedOpenMs,
    elapsedBars,
    horizonBars,
    evaluatedBars,
    inBandCount,
    hitRatePct: evaluatedBars > 0 ? (inBandCount / evaluatedBars) * 100 : null,
    meanErrPct: errPctCount > 0 ? errPctSum / errPctCount : null,
    latestDirMatch,
    isOutdated: elapsedBars > 0,
    isCompleted: elapsedBars >= horizonBars,
    items,
  };
}

export function isStructuralForecastMatchingTab(tab, forecastPayload = tab?.structuralForecast, options = {}) {
  if (!tab || !forecastPayload || typeof forecastPayload !== 'object') return false;
  if (forecastPayload.status !== 'READY') return false;
  if (!Array.isArray(forecastPayload.forecast) || forecastPayload.forecast.length === 0) return false;

  const isLedgerReplay = Boolean(forecastPayload.isLedgerSnapshotReplay);
  const requireLatestOrigin = Boolean(options?.requireLatestOrigin);
  const allowAnyModel = Boolean(options?.allowAnyModel) || isLedgerReplay;
  const allowAnyHorizon = Boolean(options?.allowAnyHorizon) || isLedgerReplay;

  const engine = forecastPayload.engine || {};
  const series = forecastPayload.series || {};
  const params = engine.params || {};

  const isNativeModelAdapter = engine.engine_id === 'native_model_adapter';
  if (!['structural_wave_js', 'native_model_adapter'].includes(engine.engine_id) || engine.is_chronos2 !== false) return false;

  const tabSym = String(tab.symbolCode || '').trim().toUpperCase();
  const tabProv = String(tab.provider || 'tvdatafeed').trim().toLowerCase();
  const tabTf = String(tab.timeframe || 'M15').trim().toUpperCase();
  const tabHorizon = isNativeModelAdapter
    ? Math.max(1, Math.min(120, Math.round(Number(tab.forecastHorizonBars || state.chartPreferences.forecastHorizonBars || 30))))
    : Math.max(1, Math.min(120, Math.round(Number(tab.structuralForecastHorizonBars || state.chartPreferences.structuralForecastHorizonBars || 30))));

  if (String(series.symbol || '').trim().toUpperCase() !== tabSym) return false;
  if (!isLedgerReplay && String(series.provider || '').trim().toLowerCase() !== tabProv) return false;
  if (String(series.timeframe || '').trim().toUpperCase() !== tabTf) return false;
  if (!allowAnyHorizon && Number(params.horizon_bars || 0) !== tabHorizon) return false;
  const isAutoRequestedMatch =
    String(tab.structuralForecastModel || '') === 'AUTO' &&
    String(params.requested_model_id || '') === 'AUTO';
  if (
    !allowAnyModel &&
    isNativeModelAdapter &&
    !isAutoRequestedMatch &&
    String(params.model_id || '') !== String(tab.structuralForecastModel || 'naive_persistence')
  ) {
    return false;
  }

  const candles = Array.isArray(tab.candles) ? tab.candles : [];
  if (candles.length === 0) return false;
  const originOpenMs = Number(series.origin_open_time_utc_ms || 0);
  if (!(originOpenMs > 0)) return false;

  const nowMs = Date.now();
  const { originIdx, latestClosedOpenMs } = resolveForecastOriginCandleIndex(
    candles,
    originOpenMs,
    tabTf,
    tabSym,
    isLedgerReplay
  );
  if (latestClosedOpenMs <= 0 || originIdx < 0) return false;
  const originCandle = candles[originIdx];
  const matchedOriginMs = Number(
    originCandle?.open_time_utc_ms || (originCandle?.openTimeSec ? originCandle.openTimeSec * 1000 : originOpenMs)
  );
  if (originCandle?.is_closed === false || !PriceFormatter.isCandleClosed(matchedOriginMs, tabTf, nowMs, tabSym)) {
    return false;
  }
  if (requireLatestOrigin) {
    if (matchedOriginMs !== latestClosedOpenMs) return false;
  } else if (matchedOriginMs > latestClosedOpenMs) {
    return false;
  }

  const originClosePrice = Number(originCandle.close);
  if (
    !isLedgerReplay &&
    series.last_closed_price !== undefined &&
    Number.isFinite(originClosePrice) &&
    Math.abs(Number(series.last_closed_price) - originClosePrice) > 1e-5
  ) {
    return false;
  }
  return true;
}

export function buildChartForecastPayloadFromLedgerEntry(entry, options = {}) {
  if (!entry || typeof entry !== 'object') return null;
  const candles = Array.isArray(options.candles) ? options.candles : [];
  const symbolCode = String(entry.symbolCode || options.symbolCode || 'XAUUSD').trim().toUpperCase();
  const timeframe = String(entry.timeframe || options.timeframe || 'M15').trim().toUpperCase();
  const provider = String(options.provider || 'tvdatafeed').trim().toLowerCase();
  const horizonBars = Math.max(1, Math.min(120, Math.round(Number(entry.horizonBars || 15))));
  const visibleCount = Math.max(12, Math.min(5000, Math.round(Number(options.visibleCount || 48))));
  const stepMs = Math.max(60_000, Number(PriceFormatter.stepMilliseconds(timeframe) || 900_000));

  const rawAnchorMs = Number(entry.anchorOpenTimeUtcMs || 0);
  const { originIdx, latestClosedIdx } = resolveForecastOriginCandleIndex(
    candles,
    rawAnchorMs,
    timeframe,
    symbolCode,
    true
  );

  const originCandle = originIdx >= 0 ? candles[originIdx] : null;
  const resolvedOriginMs = originCandle
    ? Number(originCandle.open_time_utc_ms || (originCandle.openTimeSec ? originCandle.openTimeSec * 1000 : rawAnchorMs))
    : rawAnchorMs;
  const resolvedOriginClose =
    originCandle && Number.isFinite(Number(originCandle.close)) && Number(originCandle.close) > 0
      ? Number(originCandle.close)
      : Number(entry.anchorClose || entry.terminalMedian || 1);

  // Build exact horizonBars forecast points (1..horizonBars) without adding any extra bars beyond horizonBars
  const rawSteps = Array.isArray(entry.stepPoints) ? entry.stepPoints : [];
  const stepMap = new Map();
  for (const sp of rawSteps) {
    const s = Math.round(Number(sp?.step || 0));
    const q50 = Number(sp?.q50 ?? sp?.q50_median);
    if (s >= 1 && s <= horizonBars && Number.isFinite(q50) && q50 > 0) {
      const q10 = Number.isFinite(Number(sp.q10)) && Number(sp.q10) > 0 ? Number(sp.q10) : q50 * 0.995;
      const q90 = Number.isFinite(Number(sp.q90)) && Number(sp.q90) > 0 ? Number(sp.q90) : q50 * 1.005;
      const q25 =
        Number.isFinite(Number(sp.q25)) && Number(sp.q25) > 0 ? Number(sp.q25) : q10 + (q50 - q10) * 0.5;
      const q75 =
        Number.isFinite(Number(sp.q75)) && Number(sp.q75) > 0 ? Number(sp.q75) : q50 + (q90 - q50) * 0.5;
      stepMap.set(s, { q10, q25, q50, q75, q90 });
    }
  }

  // Fallback control knots from checkpointQuantiles + terminal values if stepPoints is partial or legacy
  const cp = entry.checkpointQuantiles && typeof entry.checkpointQuantiles === 'object' ? entry.checkpointQuantiles : {};
  for (const [k, v] of Object.entries(cp)) {
    const s = Math.round(Number(k));
    const q50 = Number(v?.q50);
    if (s >= 1 && s <= horizonBars && !stepMap.has(s) && Number.isFinite(q50) && q50 > 0) {
      const q10 = Number.isFinite(Number(v?.q10)) && Number(v.q10) > 0 ? Number(v.q10) : q50 * 0.995;
      const q90 = Number.isFinite(Number(v?.q90)) && Number(v.q90) > 0 ? Number(v.q90) : q50 * 1.005;
      stepMap.set(s, {
        q10,
        q25: q10 + (q50 - q10) * 0.5,
        q50,
        q75: q50 + (q90 - q50) * 0.5,
        q90,
      });
    }
  }

  const termQ50 =
    Number.isFinite(Number(entry.terminalMedian)) && Number(entry.terminalMedian) > 0
      ? Number(entry.terminalMedian)
      : resolvedOriginClose;
  const termQ10 =
    Number.isFinite(Number(entry.terminalQ10)) && Number(entry.terminalQ10) > 0
      ? Number(entry.terminalQ10)
      : termQ50 * 0.995;
  const termQ90 =
    Number.isFinite(Number(entry.terminalQ90)) && Number(entry.terminalQ90) > 0
      ? Number(entry.terminalQ90)
      : termQ50 * 1.005;
  if (!stepMap.has(horizonBars)) {
    stepMap.set(horizonBars, {
      q10: termQ10,
      q25: termQ10 + (termQ50 - termQ10) * 0.5,
      q50: termQ50,
      q75: termQ50 + (termQ90 - termQ50) * 0.5,
      q90: termQ90,
    });
  }

  const knownSteps = [0, ...Array.from(stepMap.keys()).sort((a, b) => a - b)];
  const getKnot = (s) => {
    if (s <= 0) {
      return {
        q10: resolvedOriginClose,
        q25: resolvedOriginClose,
        q50: resolvedOriginClose,
        q75: resolvedOriginClose,
        q90: resolvedOriginClose,
      };
    }
    return stepMap.get(s);
  };

  const forecastPoints = [];
  for (let step = 1; step <= horizonBars; step++) {
    let pt = stepMap.get(step);
    if (!pt) {
      let prevStep = 0;
      let nextStep = horizonBars;
      for (const ks of knownSteps) {
        if (ks < step) prevStep = ks;
        if (ks > step) {
          nextStep = ks;
          break;
        }
      }
      const prevKnot = getKnot(prevStep);
      const nextKnot = getKnot(nextStep) || getKnot(horizonBars);
      const span = Math.max(1, nextStep - prevStep);
      const ratio = (step - prevStep) / span;
      const lerp = (a, b) => a + (b - a) * ratio;
      pt = {
        q10: lerp(prevKnot.q10, nextKnot.q10),
        q25: lerp(prevKnot.q25, nextKnot.q25),
        q50: lerp(prevKnot.q50, nextKnot.q50),
        q75: lerp(prevKnot.q75, nextKnot.q75),
        q90: lerp(prevKnot.q90, nextKnot.q90),
      };
    }
    const targetCandle = originIdx >= 0 ? candles[originIdx + step] : null;
    const stepOpenMs = targetCandle
      ? Number(targetCandle.open_time_utc_ms || (targetCandle.openTimeSec ? targetCandle.openTimeSec * 1000 : 0))
      : resolvedOriginMs + step * stepMs;
    forecastPoints.push({
      step,
      target_open_time_utc_ms: stepOpenMs,
      q10: Number(pt.q10),
      q25: Number(pt.q25),
      q50_median: Number(pt.q50),
      q75: Number(pt.q75),
      q90: Number(pt.q90),
    });
  }

  const modelId = String(entry.modelId || 'naive_persistence');
  const modelName = String(entry.modelName || modelId);
  const renderMode = String(options.renderMode || state.chartPreferences?.forecastRenderMode || 'FAN_CHART');

  // Compute scrollOffset so the viewport frames [originIdx - leadBars .. originIdx + horizonBars .. subsequentRealBars]
  let scrollOffset = 0;
  if (originIdx >= 0 && candles.length > visibleCount) {
    const leadBars = Math.min(10, Math.max(4, Math.floor((visibleCount - Math.min(visibleCount - 8, horizonBars)) * 0.35)));
    const desiredStartIdx = Math.max(0, originIdx - leadBars);
    const desiredEndIdx = Math.min(candles.length, desiredStartIdx + visibleCount);
    const maxOffset = Math.max(0, candles.length - visibleCount);
    scrollOffset = Math.max(0, Math.min(maxOffset, candles.length - desiredEndIdx));
  }

  const elapsedBars = originIdx >= 0 && latestClosedIdx >= originIdx ? latestClosedIdx - originIdx : 0;

  const payload = {
    status: 'READY',
    isLedgerSnapshotReplay: true,
    ledgerSeq: Number(entry.seq || 0),
    ledgerHash: String(entry.forecastHash || ''),
    recordedAtUtcMs: Number(entry.recordedAtUtcMs || 0),
    engine: {
      name: `${modelName} (Ledger Snapshot #${entry.seq || 0})`,
      engine_id: 'native_model_adapter',
      version: '1.47.41',
      is_chronos2: false,
      render_mode: renderMode,
      params: {
        horizon_bars: horizonBars,
        model_id: modelId,
        requested_model_id: modelId,
        selection_mode: 'LEDGER_SNAPSHOT_REPLAY',
        structure_bias: String(entry.regime || 'UNCLASSIFIED'),
        volatility_regime: String(entry.oodStatus || 'NORMAL'),
        edge_gate_state: String(entry.noEdgeGateState || 'PROVISIONAL'),
      },
    },
    model: {
      id: modelId,
      requested_id: modelId,
      name: modelName,
      experimental_only: false,
      source_engine_status: String(entry.forecastStatus || 'PROVISIONAL'),
      oos: {
        status: 'LEDGER_SNAPSHOT',
        Windows: 0,
        coverage80: null,
        mae: null,
      },
    },
    series: {
      symbol: symbolCode,
      provider,
      timeframe,
      history_bars_used: originIdx >= 0 ? originIdx + 1 : candles.length,
      origin_open_time_utc_ms: resolvedOriginMs,
      origin_open_time_utc: resolvedOriginMs > 0 ? new Date(resolvedOriginMs).toISOString() : '',
      last_closed_price: resolvedOriginClose,
    },
    data_quality: {
      confidence_grade: 'HIGH',
      input_hash: String(entry.inputHash || entry.forecastHash || ''),
    },
    swings: [],
    turning_points: [],
    model_paths: [
      {
        model_id: modelId,
        label: modelName,
        points: forecastPoints.map((fp) => ({
          step: fp.step,
          target_open_time_utc_ms: fp.target_open_time_utc_ms,
          price: fp.q50_median,
        })),
      },
    ],
    model_diagnostics: {},
    key_zones: { support: null, resistance: null },
    forecast: forecastPoints,
  };

  return {
    payload,
    originIdx,
    elapsedBars,
    horizonBars,
    scrollOffset,
    resolvedOriginMs,
    resolvedOriginClose,
  };
}

export function isPinnedPreviousForecastMatchingTab(tab, forecastPayload) {
  return isStructuralForecastMatchingTab(tab, forecastPayload, {
    requireLatestOrigin: false,
    allowAnyModel: true,
    allowAnyHorizon: true,
  });
}

export function clearTabPinnedForecasts(tab) {
  if (!tab) return;
  tab.pinnedPreviousForecasts = [];
}

export function pinCurrentForecastAsPrevious(tab, maxPinned = 3) {
  if (!tab || !isStructuralForecastMatchingTab(tab, tab.structuralForecast)) return false;
  const src = tab.structuralForecast;
  const originMs = Number(src.series?.origin_open_time_utc_ms || 0);
  const modelId = String(
    src.model?.id ||
      src.engine?.params?.model_id ||
      tab.structuralForecastModel ||
      src.engine?.engine_id ||
      'structural_wave_js'
  );
  const modelName = String(
    src.model?.name ||
      (modelId === 'empirical_analogs'
        ? 'Historical Analogs'
        : modelId === 'structural_wave_js'
          ? 'Structural JS'
          : modelId)
  );
  const horizonLen = Array.isArray(src.forecast) ? src.forecast.length : 0;
  const dedupeKey = `${originMs}|${modelId}|${horizonLen}`;

  const snapshot = {
    status: 'READY',
    pinnedAtUtcMs: Date.now(),
    pinnedModelId: modelId,
    pinnedModelName: modelName,
    engine: src.engine ? { ...src.engine, params: src.engine.params ? { ...src.engine.params } : {} } : {},
    series: src.series ? { ...src.series } : {},
    model: src.model ? { ...src.model } : { id: modelId, name: modelName },
    data_quality: src.data_quality ? { ...src.data_quality } : {},
    forecast: (src.forecast || []).map((pt) => ({ ...pt })),
    model_paths: Array.isArray(src.model_paths)
      ? src.model_paths
          .filter((mp) => mp && mp.model_id === modelId)
          .map((mp) => ({ ...mp, points: Array.isArray(mp.points) ? mp.points.map((p) => ({ ...p })) : [] }))
      : [],
    _pinKey: dedupeKey,
  };

  const existing = Array.isArray(tab.pinnedPreviousForecasts) ? tab.pinnedPreviousForecasts : [];
  const filtered = existing.filter((item) => {
    if (!item || !isPinnedPreviousForecastMatchingTab(tab, item)) return false;
    const itemKey =
      item._pinKey ||
      `${Number(item.series?.origin_open_time_utc_ms || 0)}|${String(
        item.pinnedModelId || item.model?.id || item.engine?.params?.model_id || ''
      )}|${Array.isArray(item.forecast) ? item.forecast.length : 0}`;
    return itemKey !== dedupeKey;
  });

  const cap = Math.max(1, Math.min(5, Math.round(Number(maxPinned || 3))));
  tab.pinnedPreviousForecasts = [snapshot, ...filtered].slice(0, cap);
  return true;
}

export function clearTabStructuralForecast(tab, options = {}) {
  if (!tab) return;
  tab.structuralForecast = null;
  tab.structuralForecastStatus = 'IDLE';
  tab.structuralForecastError = '';
  if (options && options.clearPinned) {
    tab.pinnedPreviousForecasts = [];
  }
}

export function invalidateTabStructuralForecastIfStale(tab) {
  if (!tab) return;
  if (Array.isArray(tab.pinnedPreviousForecasts) && tab.pinnedPreviousForecasts.length > 0) {
    tab.pinnedPreviousForecasts = tab.pinnedPreviousForecasts.filter((item) =>
      isPinnedPreviousForecastMatchingTab(tab, item)
    );
  }
  if (tab.structuralForecast && !isStructuralForecastMatchingTab(tab, tab.structuralForecast)) {
    clearTabStructuralForecast(tab);
    tab.showStructuralForecast = false;
  } else if (
    tab.showStructuralForecast &&
    (tab.structuralForecastStatus === 'INSUFFICIENT_EVIDENCE' || tab.structuralForecastStatus === 'ERROR')
  ) {
    // Allow user to re-click after data sync completes without leaving stale error active
    clearTabStructuralForecast(tab);
    tab.showStructuralForecast = false;
  }
}

export function reconcileTabStructuralForecastOnRender(tab) {
  if (!tab) return;
  if (Array.isArray(tab.pinnedPreviousForecasts) && tab.pinnedPreviousForecasts.length > 0) {
    tab.pinnedPreviousForecasts = tab.pinnedPreviousForecasts.filter((item) =>
      isPinnedPreviousForecastMatchingTab(tab, item)
    );
  }
  if (tab.showStructuralForecast) {
    if (tab.structuralForecast && tab.structuralForecast.status === 'READY') {
      if (isStructuralForecastMatchingTab(tab, tab.structuralForecast)) {
        tab.structuralForecastStatus = 'READY';
        tab.structuralForecastError = '';
      } else {
        // Never leave showStructuralForecast=true stranded in IDLE with empty reserved slots
        clearTabStructuralForecast(tab);
        tab.showStructuralForecast = false;
      }
    } else if (
      tab.structuralForecastStatus !== 'COMPUTING' &&
      tab.structuralForecastStatus !== 'INSUFFICIENT_EVIDENCE' &&
      tab.structuralForecastStatus !== 'ERROR'
    ) {
      clearTabStructuralForecast(tab);
      tab.showStructuralForecast = false;
    }
  } else if (
    tab.structuralForecast ||
    (tab.structuralForecastStatus && tab.structuralForecastStatus !== 'IDLE') ||
    tab.structuralForecastError
  ) {
    clearTabStructuralForecast(tab);
  }
}


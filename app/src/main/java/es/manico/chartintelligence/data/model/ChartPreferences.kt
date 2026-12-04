package es.manico.chartintelligence.data.model

import androidx.compose.ui.graphics.Color
import es.manico.chartintelligence.ui.theme.BearishCoral
import es.manico.chartintelligence.ui.theme.BullishEmerald
import es.manico.chartintelligence.ui.theme.ChartGridDark

/**
 * Canonical 5-category grouping for Settings across Android and Web:
 * 1. ACCOUNT (حساب)
 * 2. CHART (چارت)
 * 3. NOTIFICATIONS (نوتیفیکیشن و بازخورد لمسی)
 * 4. SYNC (همگام‌سازی و منابع داده)
 * 5. THEME (تم و ظاهر)
 */
enum class SettingsCategoryGroup(val key: String) {
    SYNC("sync"),
    CHART("chart"),
    NOTIFICATIONS("notifications"),
    THEME("theme"),
    ACCOUNT("account")
}

data class ChartSettingsGroup(
    val candleFetchLimit: Int,
    val minVisibleCandles: Int,
    val maxVisibleCandles: Int,
    val zoomStepCandles: Int,
    val drawingHitTolerancePx: Float,
    val bollingerPeriod: Int,
    val bollingerStdDev: Float,
    val logarithmicScaleDefault: Boolean,
    val rememberLastChartOnDevice: Boolean,
    val hideTabBarInLandscape: Boolean,
    val showCountdownToBarClose: Boolean,
    val showPrevCloseLine: Boolean,
    val showHighLowLabels: Boolean,
    val timezoneMode: String = "UTC"
)

data class NotificationSettingsGroup(
    val chartVibrations: Boolean,
    val pickerVibrations: Boolean,
    val showPickerScrollMagnifiers: Boolean,
    val showSymbolScreen: Boolean,
    val hideWatchlistLogos: Boolean
)

data class ThemeSettingsGroup(
    val bullCandleColorHex: String,
    val bearCandleColorHex: String,
    val trendLineColorHex: String,
    val horizontalLineColorHex: String,
    val verticalLineColorHex: String,
    val chartGridColorHex: String,
    val defaultDrawingColorHex: String,
    val defaultDrawingWidthDp: Float
)

/**
 * Dynamic user preferences for chart visual theme colors, algorithm parameters,
 * drawing defaults, Bollinger parameters, and categorized TradingView switches synced with the Central Core Engine.
 */
data class ChartPreferences(
    // Group 5 (THEME): Visual Theme Colors (Stored as 32-bit ARGB hex strings e.g. "FF26A69A")
    val bullCandleColorHex: String = "FF26A69A", // TradingView Bullish Teal (#26A69A)
    val bearCandleColorHex: String = "FFEF5350", // TradingView Bearish Red (#EF5350)
    val trendLineColorHex: String = "FF2962FF",  // TradingView Accent Blue (#2962FF)
    val horizontalLineColorHex: String = "FF38BDF8", // Sky Blue H-Line
    val verticalLineColorHex: String = "FFF59E0B",   // Amber V-Line
    val chartGridColorHex: String = "FF2A2E39",     // TradingView Grid Dark (#2A2E39)
    val defaultDrawingColorHex: String = "FF2962FF", // Persistent default drawing line color
    val defaultDrawingWidthDp: Float = 2.0f,        // Persistent default drawing line stroke width (px/dp)
    val indMaFamilyColorHex: String = "FF2962FF",     // Moving Averages family (Blue/Cyan spectrum)
    val indBandsFamilyColorHex: String = "FFA855F7",  // Volatility Bands family (Purple/Violet spectrum)
    val indLevelsFamilyColorHex: String = "FFF59E0B", // Pivots, VWAP & VRVP family (Amber/Gold spectrum)
    val indTrendFamilyColorHex: String = "FF14B8A6",  // Trend Systems & Cloud family (Teal/Emerald spectrum)
    val indSmcFamilyColorHex: String = "FFEC4899",    // Smart Money Concepts family (Rose/Magenta spectrum)

    // Group 2 (CHART): Algorithm, Indicator & Scale Calculation Parameters
    val candleFetchLimit: Int = 500,
    val minVisibleCandles: Int = 12,
    val maxVisibleCandles: Int = 5000,
    val zoomStepCandles: Int = 8,
    val drawingHitTolerancePx: Float = 28f,
    val bollingerPeriod: Int = 20,
    val bollingerStdDev: Float = 2.0f,

    // Group 3 (NOTIFICATIONS & HAPTICS) + Group 2 (CHART) Toggles
    val hideWatchlistLogos: Boolean = false,
    val showSymbolScreen: Boolean = true,
    val chartVibrations: Boolean = true,
    val logarithmicScaleDefault: Boolean = false,
    val rememberLastChartOnDevice: Boolean = true,
    val hideTabBarInLandscape: Boolean = true,
    val pickerVibrations: Boolean = true,
    val showPickerScrollMagnifiers: Boolean = true,
    val showCountdownToBarClose: Boolean = true,
    val showPrevCloseLine: Boolean = true,
    val showHighLowLabels: Boolean = true,
    val timezoneMode: String = "UTC",

    // Group 4 (SYNC & BYOK): Personal API Keys (Bring Your Own Key)
    val twelveDataApiKey: String = "",
    val stooqApiKey: String = "",
    val alphaVantageApiKey: String = "",
    val finnhubApiKey: String = "",

    // Phase 4 Forecast Studio preferences
    val forecastRenderMode: String = "FAN_CHART",
    val forecastHorizonBars: Int = 30,
    val forecastPluginConfigJson: String = "",
    val forecastWorkerUrl: String = "",
    val selectedForecastModelId: String = "AUTO",

    // Unified Cross-Platform Indicator Toggles & Chart Pane State (Synced across Web & Android)
    val showVolume: Boolean = true,
    val volumePaneRatio: Float = 0.22f,
    val showSma20: Boolean = false,
    val showSma50: Boolean = false,
    val showSma200: Boolean = false,
    val showEma20: Boolean = false,
    val showEma50: Boolean = false,
    val showEma200: Boolean = false,
    val showBollinger: Boolean = false,
    val showSupertrend: Boolean = false,
    val showVwap: Boolean = false,
    val showPsar: Boolean = false,
    val showIchimoku: Boolean = false,
    val showKeltner: Boolean = false,
    val showDonchian: Boolean = false,
    val showMtfEma: Boolean = false,
    val showKillzones: Boolean = false,
    val showRsi14: Boolean = false,
    val showMacd: Boolean = false,
    val showOverlayMacd: Boolean = false,
    val showAtr14: Boolean = false,
    val showAdx14: Boolean = false,
    val showStoch14: Boolean = false,
    val showCci20: Boolean = false,
    val showWillR14: Boolean = false,
    val showObv: Boolean = false,
    val showCmf20: Boolean = false,
    val showRoc12: Boolean = false,
    val showSmcStructure: Boolean = false,
    val showMsbOb: Boolean = false,
    val msbZScoreThreshold: Double = 0.5,
    val msbShowSessions: Boolean = true,
    val msbShowDashboard: Boolean = true,
    val showFvg: Boolean = false,
    val showVolumeProfile: Boolean = false,
    val showPivotPoints: Boolean = false,
    val showSrZones: Boolean = false,
    val showCandlePatterns: Boolean = false,
    val pivotType: String = "STANDARD",
    val showFutureProjection: Boolean = false,
    val pitchforkVariant: String = "original",

    // Cross-platform per-indicator custom colors & modification timestamp
    val indicatorCustomColors: Map<String, String> = emptyMap(),
    val preferencesUpdatedAtMs: Long = 0L
) {
    val chartGroup: ChartSettingsGroup
        get() = ChartSettingsGroup(
            candleFetchLimit = candleFetchLimit,
            minVisibleCandles = minVisibleCandles,
            maxVisibleCandles = maxVisibleCandles,
            zoomStepCandles = zoomStepCandles,
            drawingHitTolerancePx = drawingHitTolerancePx,
            bollingerPeriod = bollingerPeriod,
            bollingerStdDev = bollingerStdDev,
            logarithmicScaleDefault = logarithmicScaleDefault,
            rememberLastChartOnDevice = rememberLastChartOnDevice,
            hideTabBarInLandscape = hideTabBarInLandscape,
            showCountdownToBarClose = showCountdownToBarClose,
            showPrevCloseLine = showPrevCloseLine,
            showHighLowLabels = showHighLowLabels,
            timezoneMode = timezoneMode
        )

    val notificationGroup: NotificationSettingsGroup
        get() = NotificationSettingsGroup(
            chartVibrations = chartVibrations,
            pickerVibrations = pickerVibrations,
            showPickerScrollMagnifiers = showPickerScrollMagnifiers,
            showSymbolScreen = showSymbolScreen,
            hideWatchlistLogos = hideWatchlistLogos
        )

    val themeGroup: ThemeSettingsGroup
        get() = ThemeSettingsGroup(
            bullCandleColorHex = bullCandleColorHex,
            bearCandleColorHex = bearCandleColorHex,
            trendLineColorHex = trendLineColorHex,
            horizontalLineColorHex = horizontalLineColorHex,
            verticalLineColorHex = verticalLineColorHex,
            chartGridColorHex = chartGridColorHex,
            defaultDrawingColorHex = defaultDrawingColorHex,
            defaultDrawingWidthDp = defaultDrawingWidthDp
        )

    fun parseColor(hex: String, fallback: Color): Color {
        return runCatching {
            val clean = hex.trim().removePrefix("#").uppercase()
            val argb = if (clean.length == 6) "FF$clean" else clean
            Color(argb.toLong(16))
        }.getOrDefault(fallback)
    }

    fun resolveIndicatorColor(key: String, fallback: Color, vararg aliases: String): Color {
        val customHex = indicatorCustomColors[key]
            ?: aliases.firstNotNullOfOrNull { alias -> indicatorCustomColors[alias] }
        if (!customHex.isNullOrBlank()) {
            return parseColor(customHex, fallback)
        }
        return fallback
    }

    fun shiftShade(base: Color, lumDelta: Float): Color {
        val r = if (lumDelta >= 0f) base.red + (1f - base.red) * lumDelta else base.red * (1f + lumDelta)
        val g = if (lumDelta >= 0f) base.green + (1f - base.green) * lumDelta else base.green * (1f + lumDelta)
        val b = if (lumDelta >= 0f) base.blue + (1f - base.blue) * lumDelta else base.blue * (1f + lumDelta)
        return Color(
            red = r.coerceIn(0f, 1f),
            green = g.coerceIn(0f, 1f),
            blue = b.coerceIn(0f, 1f),
            alpha = 1f
        )
    }

    val bullCandleColor: Color
        get() = parseColor(bullCandleColorHex, BullishEmerald)

    val bearCandleColor: Color
        get() = parseColor(bearCandleColorHex, BearishCoral)

    val trendLineColor: Color
        get() = parseColor(trendLineColorHex, Color(0xFF2962FF))

    val horizontalLineColor: Color
        get() = parseColor(horizontalLineColorHex, Color(0xFF38BDF8))

    val verticalLineColor: Color
        get() = parseColor(verticalLineColorHex, Color(0xFFF59E0B))

    val chartGridColor: Color
        get() = parseColor(chartGridColorHex, ChartGridDark)

    // Indicator Family Base Colors & Cohesive Graduated Shade Spectra
    val maFamilyBaseColor: Color
        get() = parseColor(indMaFamilyColorHex, Color(0xFF2962FF))
    val bandsFamilyBaseColor: Color
        get() = parseColor(indBandsFamilyColorHex, Color(0xFFA855F7))
    val levelsFamilyBaseColor: Color
        get() = parseColor(indLevelsFamilyColorHex, Color(0xFFF59E0B))
    val trendFamilyBaseColor: Color
        get() = parseColor(indTrendFamilyColorHex, Color(0xFF14B8A6))
    val smcFamilyBaseColor: Color
        get() = parseColor(indSmcFamilyColorHex, Color(0xFFEC4899))

    // Category 1: Moving Averages Spectrum (Synchronized with Web DEFAULT_INDICATOR_COLORS)
    val sma20Color: Color get() = resolveIndicatorColor("sma20", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF38BDF8) else shiftShade(maFamilyBaseColor, 0.42f))
    val sma50Color: Color get() = resolveIndicatorColor("sma50", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF2563EB) else shiftShade(maFamilyBaseColor, 0.14f))
    val sma200Color: Color get() = resolveIndicatorColor("sma200", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF1D4ED8) else shiftShade(maFamilyBaseColor, -0.22f))
    val ema20Color: Color get() = resolveIndicatorColor("ema20", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF06B6D4) else shiftShade(maFamilyBaseColor, 0.28f))
    val ema50Color: Color get() = resolveIndicatorColor("ema50", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF3B82F6) else maFamilyBaseColor)
    val ema200Color: Color get() = resolveIndicatorColor("ema200", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF6366F1) else shiftShade(maFamilyBaseColor, -0.34f))
    val mtfEmaColor: Color get() = resolveIndicatorColor("mtfEma", if (indMaFamilyColorHex == "FF2962FF") Color(0xFF818CF8) else shiftShade(maFamilyBaseColor, 0.52f))

    // Category 2: Volatility Channels Spectrum (Synchronized with Web DEFAULT_INDICATOR_COLORS)
    val bollingerColor: Color get() = resolveIndicatorColor("bollinger", if (indBandsFamilyColorHex == "FFA855F7") Color(0xFFF59E0B) else bandsFamilyBaseColor)
    val keltnerColor: Color get() = resolveIndicatorColor("keltner", if (indBandsFamilyColorHex == "FFA855F7") Color(0xFFFB923C) else shiftShade(bandsFamilyBaseColor, 0.24f))
    val donchianColor: Color get() = resolveIndicatorColor("donchian", if (indBandsFamilyColorHex == "FFA855F7") Color(0xFFF97316) else shiftShade(bandsFamilyBaseColor, -0.18f))

    // Category 3: Key Levels, Pivots & Volume Profile Spectrum (Synchronized with Web DEFAULT_INDICATOR_COLORS)
    val vwapColor: Color get() = resolveIndicatorColor("vwap", if (indLevelsFamilyColorHex == "FFF59E0B") Color(0xFFEAB308) else shiftShade(levelsFamilyBaseColor, 0.22f))
    val pivotPColor: Color get() = resolveIndicatorColor("pivotPoints", if (indLevelsFamilyColorHex == "FFF59E0B") Color(0xFFEC4899) else levelsFamilyBaseColor)
    val pivotR1Color: Color get() = shiftShade(pivotPColor, 0.18f)
    val pivotR2Color: Color get() = shiftShade(pivotPColor, 0.30f)
    val pivotR3Color: Color get() = shiftShade(pivotPColor, 0.42f)
    val pivotR4Color: Color get() = shiftShade(pivotPColor, 0.54f)
    val pivotS1Color: Color get() = shiftShade(pivotPColor, -0.14f)
    val pivotS2Color: Color get() = shiftShade(pivotPColor, -0.26f)
    val pivotS3Color: Color get() = shiftShade(pivotPColor, -0.38f)
    val pivotS4Color: Color get() = shiftShade(pivotPColor, -0.48f)
    val vrvpPocColor: Color get() = resolveIndicatorColor("volumeProfile", if (indLevelsFamilyColorHex == "FFF59E0B") Color(0xFF14B8A6) else levelsFamilyBaseColor)
    val vrvpVaColor: Color get() = shiftShade(vrvpPocColor, 0.34f)

    // Category 4: Trend Systems & Cloud Spectrum (Synchronized with Web DEFAULT_INDICATOR_COLORS)
    val supertrendColor: Color get() = resolveIndicatorColor("supertrend", if (indTrendFamilyColorHex == "FF14B8A6") Color(0xFF10B981) else trendFamilyBaseColor)
    val psarColor: Color get() = resolveIndicatorColor("psar", if (indTrendFamilyColorHex == "FF14B8A6") Color(0xFFA855F7) else shiftShade(trendFamilyBaseColor, 0.26f))
    val ichimokuColor: Color get() = resolveIndicatorColor("ichimoku", if (indTrendFamilyColorHex == "FF14B8A6") Color(0xFF06B6D4) else shiftShade(trendFamilyBaseColor, -0.14f))
    val ichimokuTenkanColor: Color get() = resolveIndicatorColor("ichimokuTenkan", Color(0xFF2962FF))
    val ichimokuKijunColor: Color get() = resolveIndicatorColor("ichimokuKijun", Color(0xFFEF5350))
    val ichimokuCloudColor: Color get() = resolveIndicatorColor("ichimokuCloud", Color(0xFF06B6D4))
    val ichimokuChikouColor: Color get() = resolveIndicatorColor("ichimokuChikou", Color(0xFF10B981))
    val overlayMacdColor: Color get() = resolveIndicatorColor("overlayMacd", if (indTrendFamilyColorHex == "FF14B8A6") Color(0xFF3B82F6) else shiftShade(trendFamilyBaseColor, 0.38f))
    val futureProjectionColor: Color get() = resolveIndicatorColor("futureProjection", Color(0xFF8B5CF6))

    // Category 5: Smart Money Concepts & Session Killzones Spectrum (Synchronized with Web DEFAULT_INDICATOR_COLORS)
    val smcStructureColor: Color get() = resolveIndicatorColor("smcStructure", if (indSmcFamilyColorHex == "FFEC4899") Color(0xFF38BDF8) else smcFamilyBaseColor)
    val smcBullBosColor: Color get() = resolveIndicatorColor("smcBullBos", Color(0xFF26A69A))
    val smcBearBosColor: Color get() = resolveIndicatorColor("smcBearBos", Color(0xFFEF5350))
    val smcBullChochColor: Color get() = resolveIndicatorColor("smcBullChoch", Color(0xFF38BDF8))
    val smcBearChochColor: Color get() = resolveIndicatorColor("smcBearChoch", Color(0xFFF43F5E))
    val smcEqhColor: Color get() = resolveIndicatorColor("smcEqh", Color(0xFFF59E0B))
    val smcEqlColor: Color get() = resolveIndicatorColor("smcEql", Color(0xFF10B981))
    val fvgColor: Color get() = resolveIndicatorColor("fvg", if (indSmcFamilyColorHex == "FFEC4899") Color(0xFFF43F5E) else shiftShade(smcFamilyBaseColor, 0.22f))
    val fvgBullColor: Color get() = resolveIndicatorColor("fvgBull", Color(0xFF26A69A))
    val fvgBearColor: Color get() = resolveIndicatorColor("fvgBear", Color(0xFFEF5350))
    val killzonesColor: Color get() = resolveIndicatorColor("killzones", if (indSmcFamilyColorHex == "FFEC4899") Color(0xFF6366F1) else shiftShade(smcFamilyBaseColor, -0.16f))
    val msbObColor: Color get() = resolveIndicatorColor("msbOb", Color(0xFF10B981))
    val msbObBullColor: Color get() = resolveIndicatorColor("msbObBull", Color(0xFF10B981))
    val msbObBearColor: Color get() = resolveIndicatorColor("msbObBear", Color(0xFFF43F5E))
    val msbHpObColor: Color get() = resolveIndicatorColor("msbHpOb", Color(0xFFF59E0B))

    // Category 6: Synchronized Sub-Pane Oscillators & Sub-Components (Supports both Android & Web alias keys)
    val rsi14Color: Color get() = resolveIndicatorColor("rsi14", Color(0xFFA855F7))
    val macdColor: Color get() = resolveIndicatorColor("macd", Color(0xFF2962FF), "macdLine")
    val macdLineColor: Color get() = resolveIndicatorColor("macdLine", Color(0xFF2962FF), "macd")
    val macdSignalColor: Color get() = resolveIndicatorColor("macdSignal", Color(0xFFF59E0B))
    val macdHistBullColor: Color get() = resolveIndicatorColor("macdHistBull", Color(0xFF26A69A))
    val macdHistBearColor: Color get() = resolveIndicatorColor("macdHistBear", Color(0xFFEF5350))
    val atr14Color: Color get() = resolveIndicatorColor("atr14", Color(0xFFF43F5E))
    val adx14Color: Color get() = resolveIndicatorColor("adx14", Color(0xFFF59E0B), "adxLine")
    val adxLineColor: Color get() = resolveIndicatorColor("adxLine", Color(0xFFF59E0B), "adx14")
    val adxPlusDiColor: Color get() = resolveIndicatorColor("adxPlusDi", Color(0xFF26A69A), "plusDi")
    val plusDiColor: Color get() = resolveIndicatorColor("plusDi", Color(0xFF26A69A), "adxPlusDi")
    val adxMinusDiColor: Color get() = resolveIndicatorColor("adxMinusDi", Color(0xFFEF5350), "minusDi")
    val minusDiColor: Color get() = resolveIndicatorColor("minusDi", Color(0xFFEF5350), "adxMinusDi")
    val stoch14Color: Color get() = resolveIndicatorColor("stoch14", Color(0xFF06B6D4), "stochK")
    val stochKColor: Color get() = resolveIndicatorColor("stochK", Color(0xFF06B6D4), "stoch14")
    val stochDColor: Color get() = resolveIndicatorColor("stochD", Color(0xFFF59E0B))
    val cci20Color: Color get() = resolveIndicatorColor("cci20", Color(0xFF10B981))
    val willr14Color: Color get() = resolveIndicatorColor("willr14", Color(0xFFEC4899))
    val obvColor: Color get() = resolveIndicatorColor("obv", Color(0xFF3B82F6))
    val cmf20Color: Color get() = resolveIndicatorColor("cmf20", Color(0xFF22C55E))
    val roc12Color: Color get() = resolveIndicatorColor("roc12", Color(0xFFEAB308))
}

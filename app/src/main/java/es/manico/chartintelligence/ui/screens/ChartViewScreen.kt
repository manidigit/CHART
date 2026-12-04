package es.manico.chartintelligence.ui.screens

import android.content.Intent
import android.graphics.Bitmap
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.AdsClick
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.CandlestickChart
import androidx.compose.material.icons.outlined.CenterFocusStrong
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.DeleteSweep
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.FitScreen
import androidx.compose.material.icons.outlined.Functions
import androidx.compose.material.icons.outlined.HorizontalRule
import androidx.compose.material.icons.outlined.Layers
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.ShowChart
import androidx.compose.material.icons.outlined.Sync
import androidx.compose.material.icons.outlined.Timeline
import androidx.compose.material.icons.outlined.UnfoldMore
import androidx.compose.material.icons.outlined.VerticalAlignCenter
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import es.manico.chartintelligence.ui.theme.bentoInteractive
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import es.manico.chartintelligence.R
import es.manico.chartintelligence.algorithms.ConnectionStatus
import es.manico.chartintelligence.algorithms.MarketStatus
import es.manico.chartintelligence.algorithms.PriceFormatterAlgorithm
import es.manico.chartintelligence.algorithms.UtcTimeAnchorAlgorithm
import es.manico.chartintelligence.data.model.ChartPreferences
import es.manico.chartintelligence.data.model.ChartTabState
import es.manico.chartintelligence.data.model.ChartType
import es.manico.chartintelligence.data.model.DrawingTool
import es.manico.chartintelligence.data.model.SymbolConfig
import es.manico.chartintelligence.ui.components.ActiveIndicatorLayer
import es.manico.chartintelligence.ui.components.AssetSymbolBadge
import es.manico.chartintelligence.ui.components.CandlestickCanvas
import es.manico.chartintelligence.ui.components.DrawingToolbar
import es.manico.chartintelligence.ui.components.ObjectTreeSheetContent
import es.manico.chartintelligence.ui.theme.JetBrainsMonoFontFamily
import es.manico.chartintelligence.ui.theme.LocalFinancialPalette
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.math.BigDecimal
import kotlin.math.roundToInt

private enum class ChartControlSheet {
    NONE,
    SYMBOL_PICKER,
    TIMEFRAME_PICKER,
    INDICATORS,
    OBJECT_TREE,
    STRATEGY_LAB,
    MORE_OPTIONS
}

/**
 * Mandatory Chart Screen Structure (Top to Bottom, Zero Outer Scroll):
 * [1] Safe Area / Status Bar Inset (via parent Scaffold)
 * [2] Compact Header (48.dp):
 *     - Left: Rich Asset Icon Badge + Symbol Name + Live Price + Signed Change & %
 *     - Right: Non-clickable Data Source Label (e.g. Twelve Data / TradingView) + Market Status dot
 * [3] Main Chart Canvas (Modifier.weight(1f) — >= 85% usable viewport height):
 *     - Candles + Active Indicators (SMA 20, EMA 50, Bollinger Bands 20,2) + Volume Sub-pane + Dotted Crosshair (#758696)
 *     - Floating Top-Left OHLC + Indicator Legend
 *     - Right Price Axis & Bottom UTC Time Axis
 * [4] Bottom Chart Control Bar (46.dp, directly above App Navigation Bar, Left to Right):
 *     1. Current Symbol (e.g. XAUUSD) -> Opens Watchlist symbol switcher sheet
 *     2. Current Timeframe (e.g. 15m) -> Opens Timeframe picker sheet (15m, 1H, 4H, 1D, 1W)
 *     3. Drawing Tool Button (Pencil Icon) -> Opens Drawing BottomSheet
 *     4. Indicator Button (fx Icon) -> Opens Indicators BottomSheet (SMA 20, EMA 50, Bollinger Bands, Volume)
 *     5. More Button (Three Dots) -> Opens Chart Style (Candles/Line), Historical Date Range, Scale & Sync
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChartViewScreen(
    openTabs: List<ChartTabState>,
    activeTab: ChartTabState?,
    watchlistSymbols: List<SymbolConfig> = emptyList(),
    preferences: ChartPreferences = ChartPreferences(),
    onSelectTab: (String) -> Unit,
    onCloseTab: (String) -> Unit,
    onOpenSymbolFromWatchlist: (SymbolConfig) -> Unit = {},
    onSyncActiveSymbolNow: (String) -> Unit,
    onBackToWatchlist: () -> Unit,
    onSelectTimeframe: (String) -> Unit,
    onSelectDateRange: (String) -> Unit = {},
    onSelectChartType: (ChartType) -> Unit,
    onToggleVolume: () -> Unit = {},
    onCycleVolumeHeight: () -> Unit = {},
    onToggleSma20: () -> Unit = {},
    onToggleSma50: () -> Unit = {},
    onToggleSma200: () -> Unit = {},
    onToggleEma20: () -> Unit = {},
    onToggleEma50: () -> Unit = {},
    onToggleBollinger: () -> Unit = {},
    onToggleSupertrend: () -> Unit = {},
    onToggleVwap: () -> Unit = {},
    onToggleRsi14: () -> Unit = {},
    onToggleMacd: () -> Unit = {},
    onToggleOverlayMacd: () -> Unit = {},
    onToggleAtr14: () -> Unit = {},
    onToggleSmcStructure: () -> Unit = {},
    onToggleMsbOb: () -> Unit = {},
    onSelectMsbZScoreThreshold: (Double) -> Unit = {},
    onToggleMsbSessions: () -> Unit = {},
    onToggleMsbDashboard: () -> Unit = {},
    onToggleFvg: () -> Unit = {},
    onToggleVolumeProfile: () -> Unit = {},
    onTogglePivotPoints: () -> Unit = {},
    onToggleSrZones: () -> Unit = {},
    onToggleCandlePatterns: () -> Unit = {},
    onSelectPivotType: (String) -> Unit = {},
    onToggleEma200: () -> Unit = {},
    onTogglePsar: () -> Unit = {},
    onToggleIchimoku: () -> Unit = {},
    onToggleKeltner: () -> Unit = {},
    onToggleDonchian: () -> Unit = {},
    onToggleMtfEma: () -> Unit = {},
    onToggleKillzones: () -> Unit = {},
    onToggleAdx14: () -> Unit = {},
    onToggleStoch14: () -> Unit = {},
    onToggleCci20: () -> Unit = {},
    onToggleWillR14: () -> Unit = {},
    onToggleObv: () -> Unit = {},
    onToggleCmf20: () -> Unit = {},
    onToggleRoc12: () -> Unit = {},
    onUpdateBollingerParams: (Int, Float) -> Unit = { _, _ -> },
    onUpdateIndicatorFamilyColor: (String, String) -> Unit = { _, _ -> },
    onZoom: (Boolean) -> Unit,
    onPinchZoom: (Float) -> Unit,
    onPanCandles: (Int) -> Unit,
    onFitContent: () -> Unit,
    onResetLatest: () -> Unit,
    onScaleYAxisByDrag: (Float) -> Unit,
    onResetAutoScaleY: () -> Unit,
    onToggleLogScale: () -> Unit = {},
    onToggleTimezoneMode: () -> Unit = {},
    onSelectCandle: (Int?) -> Unit,
    onSelectDrawingTool: (DrawingTool) -> Unit,
    onSelectPitchforkVariant: (String) -> Unit = {},
    onToggleMagnetMode: () -> Unit = {},
    onSelectDrawingColorHex: (String) -> Unit = {},
    onSelectDrawingWidthDp: (Float) -> Unit = {},
    onToggleDrawingDockCollapsed: () -> Unit = {},
    onPlaceDrawingAt: (Long, BigDecimal) -> Unit,
    onSelectDrawing: (String?) -> Unit,
    onTranslateSelectedDrawing: (Long, BigDecimal) -> Unit,
    onDeleteSelectedDrawing: () -> Unit,
    onDeleteDrawingById: (String) -> Unit = {},
    onToggleDrawingVisibility: (String) -> Unit = {},
    onToggleDrawingLock: (String) -> Unit = {},
    onSetAllDrawingsVisibility: (Boolean) -> Unit = {},
    onClearUnlockedDrawings: () -> Unit = {},
    onClearAllDrawings: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBackToWatchlist)
    val palette = LocalFinancialPalette.current
    val haptic = LocalHapticFeedback.current
    val clipboardManager = LocalClipboardManager.current
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val chartGraphicsLayer = rememberGraphicsLayer()
    val snapshotShareTitle = stringResource(R.string.chart_snapshot_share_title)
    val snapshotErrorMsg = stringResource(R.string.chart_snapshot_error)
    var activeSheet by rememberSaveable { mutableStateOf(ChartControlSheet.NONE) }
    val indicatorsScrollState = rememberScrollState()
    val symbolPickerScrollState = rememberScrollState()
    var liveClockMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            liveClockMillis = System.currentTimeMillis()
            delay(1000L)
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        if (openTabs.isEmpty() || activeTab == null) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = Icons.Outlined.CandlestickChart,
                    contentDescription = stringResource(R.string.chart_view_no_tabs_title),
                    modifier = Modifier.size(48.dp),
                    tint = MaterialTheme.colorScheme.primary
                )
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = stringResource(R.string.chart_view_no_tabs_title),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(16.dp))
                Button(
                    onClick = onBackToWatchlist,
                    modifier = Modifier.testTag("empty_chart_to_watchlist_button")
                ) {
                    Text(text = stringResource(R.string.chart_open_from_watchlist))
                }
            }
        } else {
            val latestCandle = activeTab.candles.lastOrNull()
            val prevCandle = if (activeTab.candles.size >= 2) {
                activeTab.candles[activeTab.candles.size - 2]
            } else {
                latestCandle
            }
            val refOpen = prevCandle?.close ?: latestCandle?.open ?: BigDecimal.ZERO
            val latestClose = latestCandle?.close
            val isUp = latestClose == null || latestClose >= refOpen
            val priceColor = if (isUp) preferences.bullCandleColor else preferences.bearCandleColor
            val dateRangePresets = remember(activeTab.candles, activeTab.timeframe) {
                activeTab.computeDateRangePresets()
            }

            val marketStatus = remember(
                activeTab.symbolCode,
                activeTab.timeframe,
                latestCandle?.openTimeUtcMillis,
                activeTab.hasError
            ) {
                UtcTimeAnchorAlgorithm.determineMarketStatus(
                    symbolCode = activeTab.symbolCode,
                    timeframe = activeTab.timeframe,
                    lastCandleOpenUtcMillis = latestCandle?.openTimeUtcMillis,
                    hasError = activeTab.hasError
                )
            }

            val statusDotColor = when {
                activeTab.isLoading || activeTab.connectionStatus == ConnectionStatus.SYNCING ->
                    MaterialTheme.colorScheme.primary
                activeTab.connectionStatus == ConnectionStatus.SYNC_ERROR ->
                    preferences.bearCandleColor
                activeTab.connectionStatus == ConnectionStatus.CACHED_OFFLINE ->
                    Color(0xFFF59E0B)
                activeTab.connectionStatus == ConnectionStatus.MARKET_CLOSED ||
                    marketStatus == MarketStatus.MARKET_CLOSED ->
                    Color(0xFFF59E0B)
                marketStatus == MarketStatus.LIVE -> preferences.bullCandleColor
                marketStatus == MarketStatus.DELAYED -> Color(0xFFF59E0B)
                marketStatus == MarketStatus.CACHED -> MaterialTheme.colorScheme.onSurfaceVariant
                else -> preferences.bearCandleColor
            }

            // [2] Compact Header (48.dp): Left = Back Button + Asset Icon Badge + Symbol + Price | Right = Snapshot + Honest Status Pill
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .background(MaterialTheme.colorScheme.surface)
                        .padding(start = 4.dp, end = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Left: Back Button + Rich Asset Icon Badge + Symbol Name + Live Price & Signed Change
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        IconButton(
                            onClick = onBackToWatchlist,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("chart_back_button")
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                                contentDescription = stringResource(R.string.action_back),
                                tint = MaterialTheme.colorScheme.onSurface
                            )
                        }

                        AssetSymbolBadge(
                            symbolCode = activeTab.symbolCode,
                            sizeDp = 28.dp
                        )

                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = activeTab.symbolCode,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontFamily = JetBrainsMonoFontFamily,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                if (latestClose != null) {
                                    Text(
                                        text = PriceFormatterAlgorithm.formatPrice(latestClose, activeTab.decimals),
                                        style = MaterialTheme.typography.titleSmall,
                                        fontFamily = JetBrainsMonoFontFamily,
                                        fontWeight = FontWeight.Bold,
                                        color = priceColor
                                    )
                                }
                            }
                            if (latestClose != null) {
                                val diffStr = PriceFormatterAlgorithm.formatSignedPriceDiff(refOpen, latestClose, activeTab.decimals)
                                val pctStr = PriceFormatterAlgorithm.formatSignedPercentChange(refOpen, latestClose)
                                Text(
                                    text = "$diffStr ($pctStr)",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontFamily = JetBrainsMonoFontFamily,
                                    fontWeight = FontWeight.Medium,
                                    color = priceColor,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        // TradingView-style Real Chart PNG Snapshot & Share Button
                        IconButton(
                            onClick = {
                                coroutineScope.launch {
                                    runCatching {
                                        val imageBitmap = chartGraphicsLayer.toImageBitmap()
                                        val androidBitmap = imageBitmap.asAndroidBitmap()
                                        val shareUri = withContext(Dispatchers.IO) {
                                            val dir = File(context.cacheDir, "snapshots").apply { mkdirs() }
                                            dir.listFiles()
                                                ?.sortedByDescending { it.lastModified() }
                                                ?.drop(10)
                                                ?.forEach { it.delete() }
                                            val file = File(
                                                dir,
                                                "chart_${activeTab.symbolCode}_${activeTab.timeframe}_${System.currentTimeMillis()}.png"
                                            )
                                            FileOutputStream(file).use { out ->
                                                androidBitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
                                            }
                                            FileProvider.getUriForFile(
                                                context,
                                                "${context.packageName}.fileprovider",
                                                file
                                            )
                                        }
                                        val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                            type = "image/png"
                                            putExtra(Intent.EXTRA_STREAM, shareUri)
                                            putExtra(
                                                Intent.EXTRA_SUBJECT,
                                                "${activeTab.symbolCode} ${activeTab.timeframe} Chart"
                                            )
                                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                        }
                                        context.startActivity(Intent.createChooser(shareIntent, snapshotShareTitle))
                                    }.onFailure {
                                        Toast.makeText(context, snapshotErrorMsg, Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("chart_snapshot_button")
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.PhotoCamera,
                                contentDescription = stringResource(R.string.action_take_snapshot),
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        // Compact Market Status Indicator + Clickable UTC/Local Clock
                        val statusLabel = when {
                            activeTab.isLoading || activeTab.connectionStatus == ConnectionStatus.SYNCING ->
                                stringResource(R.string.chart_status_syncing)
                            activeTab.connectionStatus == ConnectionStatus.SYNC_ERROR ->
                                stringResource(R.string.chart_status_sync_error)
                            activeTab.connectionStatus == ConnectionStatus.CACHED_OFFLINE ->
                                stringResource(R.string.chart_status_offline_cached)
                            activeTab.connectionStatus == ConnectionStatus.MARKET_CLOSED ||
                                marketStatus == MarketStatus.MARKET_CLOSED ->
                                stringResource(R.string.chart_status_market_closed)
                            marketStatus == MarketStatus.LIVE -> stringResource(R.string.chart_status_live)
                            marketStatus == MarketStatus.DELAYED -> stringResource(R.string.chart_status_delayed)
                            marketStatus == MarketStatus.CACHED -> stringResource(R.string.chart_status_cached)
                            else -> stringResource(R.string.chart_status_error)
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(MaterialTheme.colorScheme.background)
                                .border(1.dp, palette.cardBorder, RoundedCornerShape(4.dp))
                                .clickable(onClick = onToggleTimezoneMode)
                                .padding(horizontal = 7.dp, vertical = 4.dp)
                                .testTag("chart_market_status_pill")
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(statusDotColor)
                            )
                            Text(
                                text = PriceFormatterAlgorithm.formatLiveClock(preferences.timezoneMode, liveClockMillis),
                                style = MaterialTheme.typography.labelSmall,
                                fontSize = 10.sp,
                                fontFamily = JetBrainsMonoFontFamily,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = statusLabel,
                                style = MaterialTheme.typography.labelSmall,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Medium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1
                            )
                        }
                    }
                }
            }

            HorizontalDivider(thickness = 1.dp, color = palette.cardBorder)

            // Multi-Tab Chart Strip (Package 1: 1-click tab switching between open charts)
            if (openTabs.isNotEmpty()) {
                es.manico.chartintelligence.ui.components.ChartTabBar(
                    tabs = openTabs,
                    activeTabId = activeTab.tabId,
                    onSelectTab = onSelectTab,
                    onCloseTab = onCloseTab,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.surface)
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                        .testTag("chart_tabs_strip")
                )
                HorizontalDivider(thickness = 1.dp, color = palette.cardBorder)
            }

            // Honest Offline / Sync Error Banner when showing cached candles or degraded connectivity
            if (!activeTab.syncErrorText.isNullOrBlank() &&
                (activeTab.connectionStatus == ConnectionStatus.SYNC_ERROR ||
                    activeTab.connectionStatus == ConnectionStatus.CACHED_OFFLINE)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFFF59E0B).copy(alpha = 0.14f))
                        .padding(horizontal = 12.dp, vertical = 4.dp)
                        .testTag("chart_sync_error_banner"),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = activeTab.syncErrorText,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (activeTab.connectionStatus == ConnectionStatus.SYNC_ERROR) {
                            preferences.bearCandleColor
                        } else {
                            Color(0xFFF59E0B)
                        },
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = stringResource(R.string.chart_action_retry),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier
                            .clickable { onSyncActiveSymbolNow(activeTab.symbolCode) }
                            .padding(start = 8.dp, top = 2.dp, bottom = 2.dp)
                    )
                }
                HorizontalDivider(thickness = 1.dp, color = palette.cardBorder)
            }

            // [3] Main Full-Viewport Chart Canvas (>= 85% usable height) recorded into GraphicsLayer for real PNG Snapshot
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .drawWithContent {
                        chartGraphicsLayer.record {
                            this@drawWithContent.drawContent()
                        }
                        drawLayer(chartGraphicsLayer)
                    }
            ) {
                CandlestickCanvas(
                    tab = activeTab,
                    preferences = preferences,
                    onPinchZoom = onPinchZoom,
                    onPanCandles = onPanCandles,
                    onScaleYAxisByDrag = onScaleYAxisByDrag,
                    onResetAutoScaleY = onResetAutoScaleY,
                    onToggleLogScale = onToggleLogScale,
                    onResetToLatest = onResetLatest,
                    onSelectCandle = onSelectCandle,
                    onPlaceDrawingAt = onPlaceDrawingAt,
                    onSelectDrawing = onSelectDrawing,
                    onTranslateSelectedDrawing = onTranslateSelectedDrawing,
                    onRetrySync = { onSyncActiveSymbolNow(activeTab.symbolCode) },
                    modifier = Modifier.fillMaxSize()
                )

                // Floating Quick Drawing Bar only when a drawing tool or line is actively selected on canvas
                if (activeTab.activeDrawingTool != DrawingTool.CURSOR || activeTab.selectedDrawingId != null || !activeTab.isDrawingDockCollapsed) {
                    val selectedMulti = activeTab.drawings
                        .firstOrNull { it.id == activeTab.selectedDrawingId } as? es.manico.chartintelligence.data.model.ChartDrawing.MultiAnchor
                    val isPitchforkSelected = selectedMulti?.toolType == DrawingTool.PITCHFORK
                    DrawingToolbar(
                        activeTool = activeTab.activeDrawingTool,
                        hasSelectedDrawing = activeTab.selectedDrawingId != null,
                        totalDrawingsCount = activeTab.drawings.size,
                        pendingTrendPoint = activeTab.pendingTrendPoint,
                        pendingAnchorsCount = activeTab.pendingAnchors.size,
                        requiredAnchorsCount = activeTab.activeDrawingTool.requiredAnchors,
                        pitchforkVariant = selectedMulti?.variant ?: activeTab.pitchforkVariant,
                        isPitchforkSelected = isPitchforkSelected,
                        activeDrawingColorHex = activeTab.activeDrawingColorHex,
                        activeDrawingWidthDp = activeTab.activeDrawingWidthDp,
                        isCollapsed = activeTab.isDrawingDockCollapsed,
                        isMagnetMode = activeTab.isMagnetMode,
                        onSelectTool = onSelectDrawingTool,
                        onSelectPitchforkVariant = onSelectPitchforkVariant,
                        onToggleMagnetMode = onToggleMagnetMode,
                        onSelectColorHex = onSelectDrawingColorHex,
                        onSelectWidthDp = onSelectDrawingWidthDp,
                        onToggleCollapsed = onToggleDrawingDockCollapsed,
                        onDeleteSelected = onDeleteSelectedDrawing,
                        onClearAll = onClearAllDrawings,
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(start = 8.dp, bottom = 32.dp)
                    )
                }
            }

            HorizontalDivider(thickness = 1.dp, color = palette.cardBorder)

            // [4] Bottom Chart Control Bar (46.dp, directly above App Navigation Bar, Left to Right):
            //     1. Symbol | 2. Timeframe | 3. Draw (Pencil) | 4. Indicator (fx) | 5. More (...)
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp)
                        .background(MaterialTheme.colorScheme.surface)
                        .padding(horizontal = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // 1. Current Symbol -> Opens Watchlist Symbol Switcher
                    Row(
                        modifier = Modifier
                            .height(36.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.surfaceContainerHigh)
                            .border(1.dp, palette.cardBorder, androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .bentoInteractive { activeSheet = ChartControlSheet.SYMBOL_PICKER }
                            .padding(horizontal = 10.dp)
                            .testTag("chart_bottom_symbol_button"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        AssetSymbolBadge(
                            symbolCode = activeTab.symbolCode,
                            sizeDp = 18.dp
                        )
                        Text(
                            text = "${activeTab.symbolCode} ▾",
                            style = MaterialTheme.typography.labelLarge,
                            fontFamily = JetBrainsMonoFontFamily,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }

                    // 2. Current Timeframe -> Opens Timeframe Selector
                    Box(
                        modifier = Modifier
                            .height(36.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.16f))
                            .border(1.dp, MaterialTheme.colorScheme.primary, androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .bentoInteractive { activeSheet = ChartControlSheet.TIMEFRAME_PICKER }
                            .padding(horizontal = 12.dp)
                            .testTag("chart_bottom_timeframe_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = PriceFormatterAlgorithm.displayTimeframeLabel(activeTab.timeframe),
                            style = MaterialTheme.typography.labelLarge,
                            fontFamily = JetBrainsMonoFontFamily,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }

                    // 3. Drawing Tool Button (Pencil Icon) -> Opens Drawing BottomSheet
                    val isDrawActive = activeTab.activeDrawingTool != DrawingTool.CURSOR || !activeTab.isDrawingDockCollapsed
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(
                                if (isDrawActive) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f)
                                else MaterialTheme.colorScheme.surfaceContainerHigh
                            )
                            .border(
                                1.dp,
                                if (isDrawActive) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                androidx.compose.foundation.shape.RoundedCornerShape(10.dp)
                            )
                            .bentoInteractive(onClick = onToggleDrawingDockCollapsed)
                            .testTag("draw_dock_collapse_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Edit,
                            contentDescription = stringResource(R.string.draw_tools_toggle),
                            tint = if (isDrawActive) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    // 4. Indicator Button (fx) -> Opens Unified Phase 2 Indicators, Oscillators & SMC BottomSheet
                    val hasOverlayIndicator = activeTab.showSma20 || activeTab.showSma50 || activeTab.showSma200 ||
                        activeTab.showEma20 || activeTab.showEma50 || activeTab.showEma200 || activeTab.showBollinger ||
                        activeTab.showSupertrend || activeTab.showVwap || activeTab.showPsar ||
                        activeTab.showIchimoku || activeTab.showKeltner || activeTab.showDonchian ||
                        activeTab.showMtfEma || activeTab.showKillzones ||
                        activeTab.showRsi14 || activeTab.showMacd || activeTab.showOverlayMacd ||
                        activeTab.showAtr14 || activeTab.showAdx14 || activeTab.showStoch14 ||
                        activeTab.showCci20 || activeTab.showWillR14 || activeTab.showObv ||
                        activeTab.showCmf20 || activeTab.showRoc12 ||
                        activeTab.showSmcStructure || activeTab.showMsbOb || activeTab.showFvg || activeTab.showVolumeProfile ||
                        activeTab.showPivotPoints || activeTab.showSrZones || activeTab.showCandlePatterns
                    val hasActiveIndicator = hasOverlayIndicator || activeTab.showVolume
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(
                                if (hasOverlayIndicator) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f)
                                else MaterialTheme.colorScheme.surfaceContainerHigh
                            )
                            .border(
                                1.dp,
                                if (hasOverlayIndicator) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                androidx.compose.foundation.shape.RoundedCornerShape(10.dp)
                            )
                            .bentoInteractive { activeSheet = ChartControlSheet.INDICATORS }
                            .testTag("chart_bottom_indicators_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Functions,
                            contentDescription = stringResource(R.string.chart_control_indicators),
                            tint = if (hasActiveIndicator) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    // 4b. Object Tree Button (Layers) -> Opens UI-02 Object Tree BottomSheet
                    val drawingsCount = activeTab.drawings.size
                    val hasObjectTreeItems = drawingsCount > 0 || hasOverlayIndicator
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(
                                if (drawingsCount > 0) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f)
                                else MaterialTheme.colorScheme.surfaceContainerHigh
                            )
                            .border(
                                1.dp,
                                if (drawingsCount > 0) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                androidx.compose.foundation.shape.RoundedCornerShape(10.dp)
                            )
                            .bentoInteractive { activeSheet = ChartControlSheet.OBJECT_TREE }
                            .testTag("chart_bottom_object_tree_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Layers,
                            contentDescription = stringResource(R.string.object_tree_title),
                            tint = if (hasObjectTreeItems) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(18.dp)
                        )
                        if (drawingsCount > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(2.dp)
                                    .clip(CircleShape)
                                    .background(MaterialTheme.colorScheme.primary)
                                    .padding(horizontal = 3.5.dp, vertical = 0.5.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = if (drawingsCount > 9) "9+" else drawingsCount.toString(),
                                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 8.sp, lineHeight = 9.sp),
                                    fontFamily = JetBrainsMonoFontFamily,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onPrimary
                                )
                            }
                        }
                    }

                    // 4c. Phase 6 Offline Strategy Simulator Button -> Opens StrategyLabSheetContent
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.surfaceContainerHigh)
                            .border(
                                1.dp,
                                palette.cardBorder,
                                androidx.compose.foundation.shape.RoundedCornerShape(10.dp)
                            )
                            .bentoInteractive { activeSheet = ChartControlSheet.STRATEGY_LAB }
                            .testTag("chart_bottom_strategy_lab_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.ShowChart,
                            contentDescription = stringResource(R.string.strategy_lab_title),
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    // 5. More Button (Three Dots) -> Opens Chart Type, Date Range, Auto Scale, Sync
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.surfaceContainerHigh)
                            .border(1.dp, palette.cardBorder, androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                            .bentoInteractive { activeSheet = ChartControlSheet.MORE_OPTIONS }
                            .testTag("chart_bottom_more_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.MoreHoriz,
                            contentDescription = stringResource(R.string.chart_control_more),
                            tint = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            // BottomSheets for Bottom Control Bar Actions
            if (activeSheet != ChartControlSheet.NONE) {
                val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
                ModalBottomSheet(
                    onDismissRequest = { activeSheet = ChartControlSheet.NONE },
                    sheetState = sheetState,
                    containerColor = MaterialTheme.colorScheme.surface,
                    contentColor = MaterialTheme.colorScheme.onSurface
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        when (activeSheet) {
                            ChartControlSheet.SYMBOL_PICKER -> {
                                Text(
                                    text = stringResource(R.string.chart_select_symbol_title),
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                val symbolsList = if (watchlistSymbols.isNotEmpty()) watchlistSymbols else emptyList()
                                for (sym in symbolsList) {
                                    val isCurrent = sym.symbolCode == activeTab.symbolCode
                                    val displayName = sym.customTitle
                                        ?: sym.titleResId?.let { stringResource(it) }
                                        ?: sym.symbolCode
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(
                                                    if (isCurrent) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                    else MaterialTheme.colorScheme.background
                                                )
                                                .border(
                                                    1.dp,
                                                    if (isCurrent) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                    RoundedCornerShape(8.dp)
                                                )
                                                .clickable {
                                                    if (preferences.pickerVibrations) {
                                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                    }
                                                    activeSheet = ChartControlSheet.NONE
                                                    onOpenSymbolFromWatchlist(sym)
                                                }
                                                .padding(horizontal = 12.dp, vertical = 10.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                AssetSymbolBadge(
                                                    symbolCode = sym.symbolCode,
                                                    sizeDp = 30.dp
                                                )
                                                Column {
                                                    Text(
                                                        text = sym.symbolCode,
                                                        style = MaterialTheme.typography.titleSmall,
                                                        fontFamily = JetBrainsMonoFontFamily,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (isCurrent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                                    )
                                                    Text(
                                                        text = displayName,
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                                    )
                                                }
                                            }
                                            Text(
                                                text = PriceFormatterAlgorithm.formatPrice(sym.lastClose, sym.decimals),
                                                style = MaterialTheme.typography.titleSmall,
                                                fontFamily = JetBrainsMonoFontFamily,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }
                            }

                            ChartControlSheet.TIMEFRAME_PICKER -> {
                                Text(
                                    text = stringResource(R.string.chart_select_timeframe_title),
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                val allDisplayTfs = listOf(
                                    "M1" to "1m",
                                    "M5" to "5m",
                                    "M15" to "15m",
                                    "M30" to "30m",
                                    "H1" to "1H",
                                    "H4" to "4H",
                                    "D1" to "1D",
                                    "W1" to "1W"
                                )
                                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        for ((tfCode, tfLabel) in allDisplayTfs) {
                                            val enabled = tfCode in activeTab.allowedTimeframes
                                            val isSelected = activeTab.timeframe.equals(tfCode, ignoreCase = true)
                                            Box(
                                                modifier = Modifier
                                                    .height(40.dp)
                                                    .clip(RoundedCornerShape(8.dp))
                                                    .background(
                                                        when {
                                                            isSelected -> MaterialTheme.colorScheme.primary.copy(alpha = 0.22f)
                                                            enabled -> MaterialTheme.colorScheme.background
                                                            else -> MaterialTheme.colorScheme.background.copy(alpha = 0.4f)
                                                        }
                                                    )
                                                    .border(
                                                        1.dp,
                                                        if (isSelected) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                        RoundedCornerShape(8.dp)
                                                    )
                                                    .clickable(enabled = enabled) {
                                                        if (preferences.pickerVibrations) {
                                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                                        }
                                                        activeSheet = ChartControlSheet.NONE
                                                        onSelectTimeframe(tfCode)
                                                    }
                                                    .padding(horizontal = 14.dp)
                                                    .testTag("chart_tf_${tfCode.lowercase()}_button"),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Text(
                                                    text = tfLabel,
                                                    style = MaterialTheme.typography.labelLarge,
                                                    fontFamily = JetBrainsMonoFontFamily,
                                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                    color = when {
                                                        isSelected -> MaterialTheme.colorScheme.primary
                                                        enabled -> MaterialTheme.colorScheme.onSurface
                                                        else -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.38f)
                                                    }
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            ChartControlSheet.INDICATORS -> {
                                var selectedIndCategory by remember { mutableStateOf("all") }
                                var activeColorPickerKey by remember { mutableStateOf<String?>(null) }
                                val universalPaletteOpts = listOf(
                                    "#2962FF", "#38BDF8", "#06B6D4", "#14B8A6", "#10B981",
                                    "#22C55E", "#26A69A", "#EAB308", "#F59E0B", "#F97316",
                                    "#EF5350", "#F43F5E", "#EC4899", "#D946EF", "#A855F7",
                                    "#8B5CF6", "#6366F1", "#94A3B8"
                                )

                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .verticalScroll(indicatorsScrollState),
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    // Top Header + Reset All Indicator Colors Button
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = stringResource(R.string.chart_control_indicators),
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            Text(
                                                text = if (preferences.indicatorCustomColors.isNotEmpty()) {
                                                    "✓ ${preferences.indicatorCustomColors.size} رنگ سفارشی ذخیره شده در حساب کاربری"
                                                } else {
                                                    "برای تغییر رنگ هر اندیکاتور روی نشانگر رنگی کنار نام آن بزنید"
                                                },
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(MaterialTheme.colorScheme.surface)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                .clickable {
                                                    activeColorPickerKey = null
                                                    onUpdateIndicatorFamilyColor("reset_all", "")
                                                }
                                                .padding(horizontal = 10.dp, vertical = 6.dp)
                                                .testTag("reset_all_indicator_colors_button")
                                        ) {
                                            Text(
                                                text = "↺ پیش‌فرض رنگ‌ها",
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Bold,
                                                color = MaterialTheme.colorScheme.primary
                                            )
                                        }
                                    }

                                    // Category Filter Sub-Tabs
                                    val indCategories = listOf(
                                        "all" to "همه (All)",
                                        "ma" to "میانگین‌ها (MA)",
                                        "bands_levels" to "کانال و سطوح",
                                        "trend_smc" to "روند و SMC",
                                        "osc" to "اسیلاتور و حجم"
                                    )
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        for ((catKey, catLabel) in indCategories) {
                                            val isCatSel = selectedIndCategory == catKey
                                            Box(
                                                modifier = Modifier
                                                    .clip(RoundedCornerShape(8.dp))
                                                    .background(
                                                        if (isCatSel) MaterialTheme.colorScheme.primary
                                                        else MaterialTheme.colorScheme.surface
                                                    )
                                                    .border(
                                                        1.dp,
                                                        if (isCatSel) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                        RoundedCornerShape(8.dp)
                                                    )
                                                    .clickable { selectedIndCategory = catKey }
                                                    .padding(horizontal = 12.dp, vertical = 7.dp)
                                                    .testTag("ind_category_tab_$catKey")
                                            ) {
                                                Text(
                                                    text = catLabel,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = if (isCatSel) FontWeight.Bold else FontWeight.Medium,
                                                    color = if (isCatSel) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
                                                )
                                            }
                                        }
                                    }

                                    data class SubComponentColorSpec(
                                        val colorKey: String,
                                        val title: String,
                                        val color: Color,
                                        val badge: String = "──"
                                    )

                                    data class StudyRowSpec(
                                        val colorKey: String,
                                        val title: String,
                                        val subtitle: String,
                                        val color: Color,
                                        val checked: Boolean,
                                        val onToggle: () -> Unit,
                                        val testTag: String,
                                        val badge: String = "──",
                                        val subColors: List<SubComponentColorSpec> = emptyList()
                                    )

                                    data class IndicatorFamilySection(
                                        val key: String,
                                        val groupTab: String,
                                        val titleFa: String,
                                        val titleEn: String,
                                        val activeHex: String,
                                        val activeColor: Color,
                                        val paletteOpts: List<String>,
                                        val specs: List<StudyRowSpec>
                                    )

                                    val bbPeriod = preferences.bollingerPeriod.coerceIn(5, 200)
                                    val bbStdDev = preferences.bollingerStdDev.coerceIn(0.5f, 5.0f)

                                    val familySections = listOf(
                                        IndicatorFamilySection(
                                            key = "ma",
                                            groupTab = "ma",
                                            titleFa = "۱. خانواده میانگین‌های متحرک",
                                            titleEn = "Moving Averages",
                                            activeHex = preferences.indMaFamilyColorHex,
                                            activeColor = preferences.ema50Color,
                                            paletteOpts = listOf("#2962FF", "#0EA5E9", "#06B6D4", "#6366F1", "#10B981", "#F59E0B", "#EC4899", "#F43F5E"),
                                            specs = listOf(
                                                StudyRowSpec("ema20", "EMA 20", "Exponential Moving Average (20)", preferences.ema20Color, activeTab.showEma20, onToggleEma20, "chart_ema20_toggle_button", "──"),
                                                StudyRowSpec("ema50", "EMA 50", "Exponential Moving Average (50)", preferences.ema50Color, activeTab.showEma50, onToggleEma50, "chart_ema50_toggle_button", "━━"),
                                                StudyRowSpec("ema200", "EMA 200", "Institutional EMA Baseline (200)", preferences.ema200Color, activeTab.showEma200, onToggleEma200, "chart_ema200_toggle_button", "━━"),
                                                StudyRowSpec("sma20", "SMA 20", "Simple Moving Average (20)", preferences.sma20Color, activeTab.showSma20, onToggleSma20, "chart_sma20_toggle_button", "╌╌"),
                                                StudyRowSpec("sma50", "SMA 50", "Simple Moving Average (50)", preferences.sma50Color, activeTab.showSma50, onToggleSma50, "chart_sma50_toggle_button", "╌╌"),
                                                StudyRowSpec("sma200", "SMA 200", "Institutional Trend Baseline (200)", preferences.sma200Color, activeTab.showSma200, onToggleSma200, "chart_sma200_toggle_button", "━╌"),
                                                StudyRowSpec("mtfEma", "MTF EMA (20)", "Higher-TF Closed Bar Step (Non-Lookahead)", preferences.mtfEmaColor, activeTab.showMtfEma, onToggleMtfEma, "chart_mtf_ema_toggle_button", "⎍⎍")
                                            )
                                        ),
                                        IndicatorFamilySection(
                                            key = "bands",
                                            groupTab = "bands_levels",
                                            titleFa = "۲. کانال‌ها و باندهای نوسان",
                                            titleEn = "Volatility Channels",
                                            activeHex = preferences.indBandsFamilyColorHex,
                                            activeColor = preferences.bollingerColor,
                                            paletteOpts = listOf("#A855F7", "#8B5CF6", "#D946EF", "#6366F1", "#3B82F6", "#14B8A6", "#F59E0B", "#EC4899"),
                                            specs = listOf(
                                                StudyRowSpec("bollinger", "Bollinger Bands ($bbPeriod, $bbStdDev)", "Volatility Channel ±${bbStdDev}σ", preferences.bollingerColor, activeTab.showBollinger, onToggleBollinger, "chart_bollinger_toggle_button", "≈≈"),
                                                StudyRowSpec("keltner", "Keltner Channels (20,10,2)", "EMA 20 ± 2.0× Wilder ATR 10 Channel", preferences.keltnerColor, activeTab.showKeltner, onToggleKeltner, "chart_keltner_toggle_button", "≈≈"),
                                                StudyRowSpec("donchian", "Donchian Channels (20)", "20-Bar High/Low Breakout Channel", preferences.donchianColor, activeTab.showDonchian, onToggleDonchian, "chart_donchian_toggle_button", "╌╌")
                                            )
                                        ),
                                        IndicatorFamilySection(
                                            key = "levels",
                                            groupTab = "bands_levels",
                                            titleFa = "۳. سطوح کلیدی، پیوت و پروفایل حجم",
                                            titleEn = "Levels, Pivots & VRVP",
                                            activeHex = preferences.indLevelsFamilyColorHex,
                                            activeColor = preferences.vwapColor,
                                            paletteOpts = listOf("#F59E0B", "#EAB308", "#F97316", "#FB923C", "#10B981", "#06B6D4", "#38BDF8", "#A855F7"),
                                            specs = listOf(
                                                StudyRowSpec("vwap", "Session VWAP", "Volume Weighted Average Price", preferences.vwapColor, activeTab.showVwap, onToggleVwap, "chart_vwap_toggle_button", "╌╌"),
                                                StudyRowSpec("pivotPoints", "Pivot Points (Standard / Fib / Camarilla / Woodie)", "Multi-variant P, R1..R4, S1..S4", preferences.pivotPColor, activeTab.showPivotPoints, onTogglePivotPoints, "chart_pivot_points_toggle_button", "P/R/S"),
                                                StudyRowSpec("srZones", "Support & Resistance Zones (≥2 Touches)", "Causal swing clusters with wick rejections & break/retest status", Color(0xFF10B981), activeTab.showSrZones, onToggleSrZones, "chart_sr_zones_toggle_button", "S/R"),
                                                StudyRowSpec("volumeProfile", "Session Volume Profile (VRVP)", "POC, VAH & VAL (70% Value Area)", preferences.vrvpPocColor, activeTab.showVolumeProfile, onToggleVolumeProfile, "chart_vp_toggle_button", "▋POC")
                                            )
                                        ),
                                        IndicatorFamilySection(
                                            key = "trend",
                                            groupTab = "trend_smc",
                                            titleFa = "۴. سیستم‌های روند، ایچیموکو و پیش‌بینی",
                                            titleEn = "Trend Systems & Cloud",
                                            activeHex = preferences.indTrendFamilyColorHex,
                                            activeColor = preferences.ichimokuColor,
                                            paletteOpts = listOf("#14B8A6", "#10B981", "#22C55E", "#06B6D4", "#3B82F6", "#8B5CF6", "#F97316", "#F43F5E"),
                                            specs = listOf(
                                                StudyRowSpec("supertrend", "Supertrend (10, 3)", "ATR Dynamic Trend Ribbon", preferences.supertrendColor, activeTab.showSupertrend, onToggleSupertrend, "chart_supertrend_toggle_button", "▲▼"),
                                                StudyRowSpec("psar", "Parabolic SAR (0.02, 0.20)", "Trailing Acceleration Stop & Reverse Dots", preferences.psarColor, activeTab.showPsar, onTogglePsar, "chart_psar_toggle_button", "•••"),
                                                StudyRowSpec(
                                                    colorKey = "ichimoku",
                                                    title = "Ichimoku Cloud (9,26,52)",
                                                    subtitle = "Tenkan, Kijun, Kumo Cloud & Chikou",
                                                    color = preferences.ichimokuColor,
                                                    checked = activeTab.showIchimoku,
                                                    onToggle = onToggleIchimoku,
                                                    testTag = "chart_ichimoku_toggle_button",
                                                    badge = "☁",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("ichimokuTenkan", "Tenkan-sen", preferences.ichimokuTenkanColor, "TS"),
                                                        SubComponentColorSpec("ichimokuKijun", "Kijun-sen", preferences.ichimokuKijunColor, "KS"),
                                                        SubComponentColorSpec("ichimokuCloud", "Kumo Cloud", preferences.ichimokuCloudColor, "☁"),
                                                        SubComponentColorSpec("ichimokuChikou", "Chikou Span", preferences.ichimokuChikouColor, "CS")
                                                    )
                                                ),
                                                StudyRowSpec("overlayMacd", "MACD Classic (Overlay)", "مکدی کلاسیک مستقیماً روی چارت اصلی", preferences.overlayMacdColor, activeTab.showOverlayMacd, onToggleOverlayMacd, "chart_overlay_macd_toggle_button", "ılı")
                                            )
                                        ),
                                        IndicatorFamilySection(
                                            key = "smc",
                                            groupTab = "trend_smc",
                                            titleFa = "۵. ساختار بازار هوشمند و کیل‌زون‌ها",
                                            titleEn = "SMC & Session Killzones",
                                            activeHex = preferences.indSmcFamilyColorHex,
                                            activeColor = preferences.smcStructureColor,
                                            paletteOpts = listOf("#EC4899", "#F43F5E", "#D946EF", "#A855F7", "#14B8A6", "#38BDF8", "#F59E0B", "#22C55E"),
                                            specs = listOf(
                                                StudyRowSpec(
                                                    colorKey = "smcStructure",
                                                    title = "BOS / CHoCH & EQH / EQL",
                                                    subtitle = "Break of Structure, Change of Character & Equal Highs/Lows",
                                                    color = preferences.smcStructureColor,
                                                    checked = activeTab.showSmcStructure,
                                                    onToggle = onToggleSmcStructure,
                                                    testTag = "chart_smc_toggle_button",
                                                    badge = "BOS",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("smcBullBos", "Bull BOS", preferences.smcBullBosColor, "BOS↑"),
                                                        SubComponentColorSpec("smcBearBos", "Bear BOS", preferences.smcBearBosColor, "BOS↓"),
                                                        SubComponentColorSpec("smcBullChoch", "Bull CHoCH", preferences.smcBullChochColor, "CH↑"),
                                                        SubComponentColorSpec("smcBearChoch", "Bear CHoCH", preferences.smcBearChochColor, "CH↓"),
                                                        SubComponentColorSpec("smcEqh", "EQH", preferences.smcEqhColor, "EQH"),
                                                        SubComponentColorSpec("smcEql", "EQL", preferences.smcEqlColor, "EQL")
                                                    )
                                                ),
                                                StudyRowSpec(
                                                    colorKey = "msbOb",
                                                    title = "MSB & OB Probability [LuxAlgo]",
                                                    subtitle = "Momentum Z-Score MSB, Scored OB / HP-OB (≥80%), HUD & Sessions",
                                                    color = preferences.msbObColor,
                                                    checked = activeTab.showMsbOb,
                                                    onToggle = onToggleMsbOb,
                                                    testTag = "chart_msb_ob_toggle_button",
                                                    badge = "HP-OB",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("msbObBull", "Bull MSB/OB", preferences.msbObBullColor, "OB↑"),
                                                        SubComponentColorSpec("msbObBear", "Bear MSB/OB", preferences.msbObBearColor, "OB↓"),
                                                        SubComponentColorSpec("msbHpOb", "HP-OB ≥80%", preferences.msbHpObColor, "★HP")
                                                    )
                                                ),
                                                StudyRowSpec(
                                                    colorKey = "fvg",
                                                    title = "FVG / Imbalance Zones",
                                                    subtitle = "3-Candle Bullish & Bearish Fair Value Gaps",
                                                    color = preferences.fvgColor,
                                                    checked = activeTab.showFvg,
                                                    onToggle = onToggleFvg,
                                                    testTag = "chart_fvg_toggle_button",
                                                    badge = "▭",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("fvgBull", "Bullish FVG", preferences.fvgBullColor, "FVG+"),
                                                        SubComponentColorSpec("fvgBear", "Bearish FVG", preferences.fvgBearColor, "FVG-")
                                                    )
                                                ),
                                                StudyRowSpec("candlePatterns", "Candlestick Patterns (Price Action)", "Deterministic Hammer, Shooting Star, Engulfing, Pin Bar & Doji", Color(0xFFF59E0B), activeTab.showCandlePatterns, onToggleCandlePatterns, "chart_candle_patterns_toggle_button", "▲▼"),
                                                StudyRowSpec("killzones", "Session Killzones (UTC)", "Asia / London / NY & Overlap Highlights", preferences.killzonesColor, activeTab.showKillzones, onToggleKillzones, "chart_killzones_toggle_button", "🕒")
                                            )
                                        )
                                    )

                                    val visibleFamilySections = familySections.filter {
                                        selectedIndCategory == "all" || it.groupTab == selectedIndCategory
                                    }

                                    for (section in visibleFamilySections) {
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(MaterialTheme.colorScheme.surface)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(10.dp))
                                                .padding(12.dp),
                                            verticalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                                ) {
                                                    Box(
                                                        modifier = Modifier
                                                            .size(10.dp)
                                                            .clip(CircleShape)
                                                            .background(section.activeColor)
                                                    )
                                                    Text(
                                                        text = "\u200F" + section.titleFa,
                                                        style = MaterialTheme.typography.titleSmall,
                                                        color = MaterialTheme.colorScheme.onSurface,
                                                        fontWeight = FontWeight.Bold
                                                    )
                                                }
                                                Text(
                                                    text = section.titleEn,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontFamily = JetBrainsMonoFontFamily,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                            }

                                            // Inline Family Color Spectrum Picker
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .horizontalScroll(rememberScrollState()),
                                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "تم رنگ گروه:",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                                for (hexOpt in section.paletteOpts) {
                                                    val isSel = section.activeHex.equals(hexOpt, ignoreCase = true) ||
                                                        section.activeHex.equals("FF" + hexOpt.removePrefix("#"), ignoreCase = true)
                                                    val swatchColor = try {
                                                        Color(android.graphics.Color.parseColor(hexOpt))
                                                    } catch (_: Exception) {
                                                        section.activeColor
                                                    }
                                                    Box(
                                                        modifier = Modifier
                                                            .size(if (isSel) 24.dp else 20.dp)
                                                            .clip(CircleShape)
                                                            .background(swatchColor)
                                                            .border(
                                                                width = if (isSel) 2.dp else 1.dp,
                                                                color = if (isSel) MaterialTheme.colorScheme.onSurface else palette.cardBorder,
                                                                shape = CircleShape
                                                            )
                                                            .clickable { onUpdateIndicatorFamilyColor(section.key, hexOpt) }
                                                            .testTag("ind_family_${section.key}_color_${hexOpt.removePrefix("#").lowercase()}")
                                                    )
                                                }
                                            }

                                            HorizontalDivider(thickness = 0.5.dp, color = palette.cardBorder)

                                            for (spec in section.specs) {
                                                Column(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalArrangement = Arrangement.spacedBy(4.dp)
                                                ) {
                                                    Row(
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .heightIn(min = 48.dp)
                                                            .clickable(onClick = spec.onToggle)
                                                            .padding(vertical = 2.dp)
                                                            .testTag(spec.testTag),
                                                        horizontalArrangement = Arrangement.SpaceBetween,
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Row(
                                                            modifier = Modifier.weight(1f),
                                                            verticalAlignment = Alignment.CenterVertically,
                                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                                        ) {
                                                            // Tappable Color Swatch + Badge to customize individual indicator color
                                                            Row(
                                                                modifier = Modifier
                                                                    .clip(RoundedCornerShape(6.dp))
                                                                    .background(MaterialTheme.colorScheme.background)
                                                                    .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                    .clickable {
                                                                        activeColorPickerKey = if (activeColorPickerKey == spec.colorKey) null else spec.colorKey
                                                                    }
                                                                    .padding(horizontal = 8.dp, vertical = 5.dp)
                                                                    .testTag("ind_color_badge_${spec.colorKey}"),
                                                                verticalAlignment = Alignment.CenterVertically,
                                                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                                                            ) {
                                                                Box(
                                                                    modifier = Modifier
                                                                        .size(10.dp)
                                                                        .clip(CircleShape)
                                                                        .background(spec.color)
                                                                )
                                                                Text(
                                                                    text = spec.badge,
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontSize = 10.sp,
                                                                    fontFamily = JetBrainsMonoFontFamily,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.onSurface
                                                                )
                                                            }
                                                            Column {
                                                                Text(
                                                                    text = spec.title,
                                                                    style = MaterialTheme.typography.bodyMedium,
                                                                    fontFamily = JetBrainsMonoFontFamily,
                                                                    fontWeight = FontWeight.SemiBold,
                                                                    color = MaterialTheme.colorScheme.onSurface
                                                                )
                                                                Text(
                                                                    text = spec.subtitle,
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                                )
                                                            }
                                                        }
                                                        Switch(
                                                            checked = spec.checked,
                                                            onCheckedChange = { spec.onToggle() }
                                                        )
                                                    }

                                                    // Sub-component structured 2-column grid (Web Parity)
                                                    if (spec.subColors.isNotEmpty()) {
                                                        Surface(
                                                            modifier = Modifier
                                                                .fillMaxWidth()
                                                                .padding(vertical = 4.dp),
                                                            shape = RoundedCornerShape(8.dp),
                                                            color = MaterialTheme.colorScheme.background,
                                                            border = BorderStroke(1.dp, palette.cardBorder)
                                                        ) {
                                                            Column(
                                                                modifier = Modifier
                                                                    .fillMaxWidth()
                                                                    .padding(8.dp),
                                                                verticalArrangement = Arrangement.spacedBy(6.dp)
                                                            ) {
                                                                Text(
                                                                    text = "رنگ‌بندی مجزای اجزاء:",
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                                )
                                                                for (pair in spec.subColors.chunked(2)) {
                                                                    Row(
                                                                        modifier = Modifier.fillMaxWidth(),
                                                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                                                    ) {
                                                                        for (sub in pair) {
                                                                            val isSubActive = activeColorPickerKey == sub.colorKey
                                                                            Row(
                                                                                modifier = Modifier
                                                                                    .weight(1f)
                                                                                    .clip(RoundedCornerShape(6.dp))
                                                                                    .background(
                                                                                        if (isSubActive) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                                                        else MaterialTheme.colorScheme.surface
                                                                                    )
                                                                                    .border(
                                                                                        1.dp,
                                                                                        if (isSubActive) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                                                        RoundedCornerShape(6.dp)
                                                                                    )
                                                                                    .clickable {
                                                                                        activeColorPickerKey = if (activeColorPickerKey == sub.colorKey) null else sub.colorKey
                                                                                    }
                                                                                    .padding(horizontal = 7.dp, vertical = 6.dp)
                                                                                    .testTag("ind_color_badge_${sub.colorKey}"),
                                                                                verticalAlignment = Alignment.CenterVertically,
                                                                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                                                                            ) {
                                                                                Box(
                                                                                    modifier = Modifier
                                                                                        .size(11.dp)
                                                                                        .clip(CircleShape)
                                                                                        .background(sub.color)
                                                                                        .border(1.dp, palette.cardBorder, CircleShape)
                                                                                )
                                                                                Box(
                                                                                    modifier = Modifier
                                                                                        .clip(RoundedCornerShape(3.dp))
                                                                                        .background(sub.color.copy(alpha = 0.16f))
                                                                                        .padding(horizontal = 4.dp, vertical = 1.dp)
                                                                                ) {
                                                                                    Text(
                                                                                        text = sub.badge,
                                                                                        style = MaterialTheme.typography.labelSmall,
                                                                                        fontSize = 9.sp,
                                                                                        fontFamily = JetBrainsMonoFontFamily,
                                                                                        fontWeight = FontWeight.Bold,
                                                                                        color = MaterialTheme.colorScheme.onSurface
                                                                                    )
                                                                                }
                                                                                Text(
                                                                                    text = sub.title,
                                                                                    style = MaterialTheme.typography.labelSmall,
                                                                                    fontSize = 10.5.sp,
                                                                                    maxLines = 1,
                                                                                    overflow = TextOverflow.Ellipsis,
                                                                                    color = MaterialTheme.colorScheme.onSurface,
                                                                                    modifier = Modifier.weight(1f)
                                                                                )
                                                                            }
                                                                        }
                                                                        if (pair.size == 1) {
                                                                            Spacer(modifier = Modifier.weight(1f))
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }

                                                    // Per-indicator expandable color palette
                                                    if (activeColorPickerKey == spec.colorKey) {
                                                        val hasCustomColor = preferences.indicatorCustomColors.containsKey(spec.colorKey)
                                                        Row(
                                                            modifier = Modifier
                                                                .fillMaxWidth()
                                                                .clip(RoundedCornerShape(8.dp))
                                                                .background(MaterialTheme.colorScheme.background)
                                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                                .horizontalScroll(rememberScrollState())
                                                                .padding(horizontal = 10.dp, vertical = 8.dp),
                                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                            verticalAlignment = Alignment.CenterVertically
                                                        ) {
                                                            Text(
                                                                text = "رنگ ${spec.title}:",
                                                                style = MaterialTheme.typography.labelSmall,
                                                                fontWeight = FontWeight.Bold,
                                                                color = MaterialTheme.colorScheme.onSurface
                                                            )
                                                            for (hexOpt in universalPaletteOpts) {
                                                                val swColor = try {
                                                                    Color(android.graphics.Color.parseColor(hexOpt))
                                                                } catch (_: Exception) {
                                                                    spec.color
                                                                }
                                                                val isActiveSw = swColor == spec.color
                                                                Box(
                                                                    modifier = Modifier
                                                                        .size(if (isActiveSw) 25.dp else 22.dp)
                                                                        .clip(CircleShape)
                                                                        .background(swColor)
                                                                        .border(
                                                                            width = if (isActiveSw) 2.5.dp else 1.dp,
                                                                            color = if (isActiveSw) MaterialTheme.colorScheme.onSurface else palette.cardBorder,
                                                                            shape = CircleShape
                                                                        )
                                                                        .clickable {
                                                                            onUpdateIndicatorFamilyColor(spec.colorKey, hexOpt)
                                                                        }
                                                                        .testTag("ind_custom_color_${spec.colorKey}_${hexOpt.removePrefix("#").lowercase()}")
                                                                )
                                                            }
                                                            if (hasCustomColor) {
                                                                Text(
                                                                    text = "↺ پیش‌فرض",
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.primary,
                                                                    modifier = Modifier
                                                                        .clip(RoundedCornerShape(6.dp))
                                                                        .background(MaterialTheme.colorScheme.surface)
                                                                        .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                        .clickable {
                                                                            onUpdateIndicatorFamilyColor("reset_key:${spec.colorKey}", "")
                                                                        }
                                                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                                                )
                                                            }
                                                        }
                                                    }

                                                    // Sub-component expandable color palette
                                                    for (sub in spec.subColors) {
                                                        if (activeColorPickerKey == sub.colorKey) {
                                                            val hasCustomSubColor = preferences.indicatorCustomColors.containsKey(sub.colorKey)
                                                            Row(
                                                                modifier = Modifier
                                                                    .fillMaxWidth()
                                                                    .clip(RoundedCornerShape(8.dp))
                                                                    .background(MaterialTheme.colorScheme.background)
                                                                    .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                                    .horizontalScroll(rememberScrollState())
                                                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                                verticalAlignment = Alignment.CenterVertically
                                                            ) {
                                                                Text(
                                                                    text = "رنگ ${sub.title}:",
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.onSurface
                                                                )
                                                                for (hexOpt in universalPaletteOpts) {
                                                                    val swColor = try {
                                                                        Color(android.graphics.Color.parseColor(hexOpt))
                                                                    } catch (_: Exception) {
                                                                        sub.color
                                                                    }
                                                                    val isActiveSw = swColor == sub.color
                                                                    Box(
                                                                        modifier = Modifier
                                                                            .size(if (isActiveSw) 25.dp else 22.dp)
                                                                            .clip(CircleShape)
                                                                            .background(swColor)
                                                                            .border(
                                                                                width = if (isActiveSw) 2.5.dp else 1.dp,
                                                                                color = if (isActiveSw) MaterialTheme.colorScheme.onSurface else palette.cardBorder,
                                                                                shape = CircleShape
                                                                            )
                                                                            .clickable {
                                                                                onUpdateIndicatorFamilyColor(sub.colorKey, hexOpt)
                                                                            }
                                                                            .testTag("ind_custom_color_${sub.colorKey}_${hexOpt.removePrefix("#").lowercase()}")
                                                                    )
                                                                }
                                                                if (hasCustomSubColor) {
                                                                    Text(
                                                                        text = "↺ پیش‌فرض",
                                                                        style = MaterialTheme.typography.labelSmall,
                                                                        fontWeight = FontWeight.Bold,
                                                                        color = MaterialTheme.colorScheme.primary,
                                                                        modifier = Modifier
                                                                            .clip(RoundedCornerShape(6.dp))
                                                                            .background(MaterialTheme.colorScheme.surface)
                                                                            .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                            .clickable {
                                                                                onUpdateIndicatorFamilyColor("reset_key:${sub.colorKey}", "")
                                                                            }
                                                                            .padding(horizontal = 8.dp, vertical = 4.dp)
                                                                    )
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            }

                                            if (section.key == "levels") {
                                                val currentPivotType = activeTab.pivotType.uppercase()
                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .horizontalScroll(rememberScrollState()),
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Text(
                                                        text = "Pivot Method:",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        fontFamily = JetBrainsMonoFontFamily,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                                    )
                                                    for ((varKey, varLabel) in listOf(
                                                        "STANDARD" to "Standard",
                                                        "FIBONACCI" to "Fibonacci",
                                                        "CAMARILLA" to "Camarilla",
                                                        "WOODIE" to "Woodie"
                                                    )) {
                                                        val isSelected = currentPivotType == varKey
                                                        Box(
                                                            modifier = Modifier
                                                                .heightIn(min = 48.dp)
                                                                .clip(RoundedCornerShape(8.dp))
                                                                .background(
                                                                    if (isSelected) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                                    else MaterialTheme.colorScheme.background
                                                                )
                                                                .border(
                                                                    1.dp,
                                                                    if (isSelected) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                                    RoundedCornerShape(8.dp)
                                                                )
                                                                .clickable { onSelectPivotType(varKey) }
                                                                .padding(horizontal = 10.dp, vertical = 6.dp)
                                                                .testTag("pivot_variant_chip_$varKey"),
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            Text(
                                                                text = varLabel,
                                                                style = MaterialTheme.typography.labelSmall,
                                                                fontFamily = JetBrainsMonoFontFamily,
                                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                                color = MaterialTheme.colorScheme.onSurface
                                                            )
                                                        }
                                                    }
                                                }
                                            }

                                            if (section.key == "smc") {
                                                val curZ = activeTab.msbZScoreThreshold
                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .horizontalScroll(rememberScrollState()),
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Text(
                                                        text = "MSB Z-Score:",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        fontFamily = JetBrainsMonoFontFamily,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                                    )
                                                    for (zOpt in listOf(0.5, 1.0, 1.5)) {
                                                        val isSelected = kotlin.math.abs(curZ - zOpt) < 0.05
                                                        Box(
                                                            modifier = Modifier
                                                                .heightIn(min = 48.dp)
                                                                .clip(RoundedCornerShape(8.dp))
                                                                .background(
                                                                    if (isSelected) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                                    else MaterialTheme.colorScheme.background
                                                                )
                                                                .border(
                                                                    1.dp,
                                                                    if (isSelected) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                                    RoundedCornerShape(8.dp)
                                                                )
                                                                .clickable { onSelectMsbZScoreThreshold(zOpt) }
                                                                .padding(horizontal = 10.dp, vertical = 6.dp)
                                                                .testTag("msb_zscore_chip_${zOpt.toString().replace('.', '_')}"),
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            Text(
                                                                text = String.format(java.util.Locale.US, "Z ≥ %.1f", zOpt),
                                                                style = MaterialTheme.typography.labelSmall,
                                                                fontFamily = JetBrainsMonoFontFamily,
                                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                                color = MaterialTheme.colorScheme.onSurface
                                                            )
                                                        }
                                                    }
                                                    Box(
                                                        modifier = Modifier
                                                            .heightIn(min = 48.dp)
                                                            .clip(RoundedCornerShape(8.dp))
                                                            .background(
                                                                if (activeTab.msbShowSessions) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                                else MaterialTheme.colorScheme.background
                                                            )
                                                            .border(
                                                                1.dp,
                                                                if (activeTab.msbShowSessions) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                                RoundedCornerShape(8.dp)
                                                            )
                                                            .clickable { onToggleMsbSessions() }
                                                            .padding(horizontal = 10.dp, vertical = 6.dp)
                                                            .testTag("msb_sessions_toggle_chip"),
                                                        contentAlignment = Alignment.Center
                                                    ) {
                                                        Text(
                                                            text = "Sessions",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            fontFamily = JetBrainsMonoFontFamily,
                                                            fontWeight = if (activeTab.msbShowSessions) FontWeight.Bold else FontWeight.Medium,
                                                            color = MaterialTheme.colorScheme.onSurface
                                                        )
                                                    }
                                                    Box(
                                                        modifier = Modifier
                                                            .heightIn(min = 48.dp)
                                                            .clip(RoundedCornerShape(8.dp))
                                                            .background(
                                                                if (activeTab.msbShowDashboard) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                                else MaterialTheme.colorScheme.background
                                                            )
                                                            .border(
                                                                1.dp,
                                                                if (activeTab.msbShowDashboard) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                                RoundedCornerShape(8.dp)
                                                            )
                                                            .clickable { onToggleMsbDashboard() }
                                                            .padding(horizontal = 10.dp, vertical = 6.dp)
                                                            .testTag("msb_dashboard_toggle_chip"),
                                                        contentAlignment = Alignment.Center
                                                    ) {
                                                        Text(
                                                            text = "HUD",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            fontFamily = JetBrainsMonoFontFamily,
                                                            fontWeight = if (activeTab.msbShowDashboard) FontWeight.Bold else FontWeight.Medium,
                                                            color = MaterialTheme.colorScheme.onSurface
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    // Bollinger Bands Inline Parameter Customizer (Period & StdDev)
                                    if (selectedIndCategory == "all" || selectedIndCategory == "bands_levels") {
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(MaterialTheme.colorScheme.surface)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(10.dp))
                                                .padding(12.dp),
                                            verticalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Text(
                                                text = "تنظیمات باندهای بولینگر (Bollinger Period & StdDev):",
                                                style = MaterialTheme.typography.labelMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .horizontalScroll(rememberScrollState()),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "Period:",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontFamily = JetBrainsMonoFontFamily,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                                for (pOpt in listOf(10, 14, 20, 30, 50)) {
                                                    val sel = bbPeriod == pOpt
                                                    Box(
                                                        modifier = Modifier
                                                            .clip(RoundedCornerShape(6.dp))
                                                            .background(if (sel) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f) else MaterialTheme.colorScheme.background)
                                                            .border(1.dp, if (sel) MaterialTheme.colorScheme.primary else palette.cardBorder, RoundedCornerShape(6.dp))
                                                            .clickable { onUpdateBollingerParams(pOpt, bbStdDev) }
                                                            .padding(horizontal = 8.dp, vertical = 4.dp)
                                                            .testTag("bb_period_chip_$pOpt")
                                                    ) {
                                                        Text(
                                                            text = pOpt.toString(),
                                                            style = MaterialTheme.typography.labelSmall,
                                                            fontFamily = JetBrainsMonoFontFamily,
                                                            fontWeight = if (sel) FontWeight.Bold else FontWeight.Medium,
                                                            color = MaterialTheme.colorScheme.onSurface
                                                        )
                                                    }
                                                }
                                            }
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .horizontalScroll(rememberScrollState()),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "StdDev:",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontFamily = JetBrainsMonoFontFamily,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                                for (sdOpt in listOf(1.5f, 2.0f, 2.5f, 3.0f)) {
                                                    val sel = kotlin.math.abs(bbStdDev - sdOpt) < 0.05f
                                                    Box(
                                                        modifier = Modifier
                                                            .clip(RoundedCornerShape(6.dp))
                                                            .background(if (sel) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f) else MaterialTheme.colorScheme.background)
                                                            .border(1.dp, if (sel) MaterialTheme.colorScheme.primary else palette.cardBorder, RoundedCornerShape(6.dp))
                                                            .clickable { onUpdateBollingerParams(bbPeriod, sdOpt) }
                                                            .padding(horizontal = 8.dp, vertical = 4.dp)
                                                            .testTag("bb_stddev_chip_${(sdOpt * 10).toInt()}")
                                                    ) {
                                                        Text(
                                                            text = "${sdOpt}σ",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            fontFamily = JetBrainsMonoFontFamily,
                                                            fontWeight = if (sel) FontWeight.Bold else FontWeight.Medium,
                                                            color = MaterialTheme.colorScheme.onSurface
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    // Section 6: Synchronized Multi-Pane Sub-Panels (Oscillators & Volume)
                                    if (selectedIndCategory == "all" || selectedIndCategory == "osc") {
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(MaterialTheme.colorScheme.surface)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(10.dp))
                                                .padding(12.dp),
                                            verticalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "\u200F۶. پنل‌های پایینی همگام (حجم و اسیلاتورها)",
                                                    style = MaterialTheme.typography.titleSmall,
                                                    color = MaterialTheme.colorScheme.onSurface,
                                                    fontWeight = FontWeight.Bold
                                                )
                                                Text(
                                                    text = "Sub-Pane Oscillators",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontFamily = JetBrainsMonoFontFamily,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                            }

                                            // Volume Histogram + Height Selector (16% / 22% / 30%)
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .clickable(onClick = onToggleVolume)
                                                    .padding(vertical = 2.dp)
                                                    .testTag("chart_volume_toggle_button"),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                                ) {
                                                    Icon(
                                                        imageVector = Icons.Outlined.BarChart,
                                                        contentDescription = "Volume",
                                                        tint = MaterialTheme.colorScheme.primary
                                                    )
                                                    Text(
                                                        text = "${stringResource(R.string.chart_volume_panel)} (${(activeTab.volumePaneRatio * 100f).roundToInt()}%)",
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = MaterialTheme.colorScheme.onSurface
                                                    )
                                                }
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                                ) {
                                                    if (activeTab.showVolume) {
                                                        Box(
                                                            modifier = Modifier
                                                                .clip(RoundedCornerShape(6.dp))
                                                                .background(MaterialTheme.colorScheme.background)
                                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                .clickable(onClick = onCycleVolumeHeight)
                                                                .padding(horizontal = 8.dp, vertical = 4.dp)
                                                                .testTag("chart_volume_resize_button")
                                                        ) {
                                                            Text(
                                                                text = "${(activeTab.volumePaneRatio * 100f).roundToInt()}%",
                                                                style = MaterialTheme.typography.labelSmall,
                                                                fontFamily = JetBrainsMonoFontFamily,
                                                                color = MaterialTheme.colorScheme.onSurface
                                                            )
                                                        }
                                                    }
                                                    Switch(
                                                        checked = activeTab.showVolume,
                                                        onCheckedChange = { onToggleVolume() }
                                                    )
                                                }
                                            }

                                            HorizontalDivider(thickness = 0.5.dp, color = palette.cardBorder)

                                            val oscSpecs = listOf(
                                                StudyRowSpec("rsi14", "RSI 14", "Relative Strength Index (30 / 70 Levels)", preferences.rsi14Color, activeTab.showRsi14, onToggleRsi14, "chart_rsi14_toggle_button", "RSI"),
                                                StudyRowSpec(
                                                    colorKey = "macd",
                                                    title = "MACD (12, 26, 9)",
                                                    subtitle = "Momentum Histogram + MACD / Signal",
                                                    color = preferences.macdColor,
                                                    checked = activeTab.showMacd,
                                                    onToggle = onToggleMacd,
                                                    testTag = "chart_macd_toggle_button",
                                                    badge = "MACD",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("macdLine", "MACD Line", preferences.macdLineColor, "MACD"),
                                                        SubComponentColorSpec("macdSignal", "Signal Line", preferences.macdSignalColor, "SIG"),
                                                        SubComponentColorSpec("macdHistBull", "Hist Bull", preferences.macdHistBullColor, "H+"),
                                                        SubComponentColorSpec("macdHistBear", "Hist Bear", preferences.macdHistBearColor, "H-")
                                                    )
                                                ),
                                                StudyRowSpec("atr14", "ATR 14", "Wilder's Average True Range Volatility", preferences.atr14Color, activeTab.showAtr14, onToggleAtr14, "chart_atr14_toggle_button", "ATR"),
                                                StudyRowSpec(
                                                    colorKey = "adx14",
                                                    title = "ADX / DMI (14)",
                                                    subtitle = "Trend Strength & Directional Index (Ref 25)",
                                                    color = preferences.adx14Color,
                                                    checked = activeTab.showAdx14,
                                                    onToggle = onToggleAdx14,
                                                    testTag = "chart_adx14_toggle_button",
                                                    badge = "ADX",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("adxLine", "ADX Trend", preferences.adxLineColor, "ADX"),
                                                        SubComponentColorSpec("plusDi", "+DI Bullish", preferences.plusDiColor, "+DI"),
                                                        SubComponentColorSpec("minusDi", "-DI Bearish", preferences.minusDiColor, "-DI")
                                                    )
                                                ),
                                                StudyRowSpec(
                                                    colorKey = "stoch14",
                                                    title = "Stochastic (14, 3, 3)",
                                                    subtitle = "Slow %K / %D Oscillator (20 / 80)",
                                                    color = preferences.stoch14Color,
                                                    checked = activeTab.showStoch14,
                                                    onToggle = onToggleStoch14,
                                                    testTag = "chart_stoch14_toggle_button",
                                                    badge = "%K%D",
                                                    subColors = listOf(
                                                        SubComponentColorSpec("stochK", "%K Fast", preferences.stochKColor, "%K"),
                                                        SubComponentColorSpec("stochD", "%D Slow", preferences.stochDColor, "%D")
                                                    )
                                                ),
                                                StudyRowSpec("cci20", "CCI (20)", "Commodity Channel Index (±100 Bands)", preferences.cci20Color, activeTab.showCci20, onToggleCci20, "chart_cci20_toggle_button", "CCI"),
                                                StudyRowSpec("willr14", "Williams %R (14)", "Momentum Oscillator (-20 / -80)", preferences.willr14Color, activeTab.showWillR14, onToggleWillR14, "chart_willr14_toggle_button", "%R"),
                                                StudyRowSpec("obv", "OBV", "On-Balance Volume Cumulative Flow", preferences.obvColor, activeTab.showObv, onToggleObv, "chart_obv_toggle_button", "OBV"),
                                                StudyRowSpec("cmf20", "CMF (20)", "Chaikin Money Flow (-1 to +1)", preferences.cmf20Color, activeTab.showCmf20, onToggleCmf20, "chart_cmf20_toggle_button", "CMF"),
                                                StudyRowSpec("roc12", "ROC (12)", "Price Rate of Change (%)", preferences.roc12Color, activeTab.showRoc12, onToggleRoc12, "chart_roc12_toggle_button", "ROC")
                                            )

                                            for (spec in oscSpecs) {
                                                Column(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalArrangement = Arrangement.spacedBy(4.dp)
                                                ) {
                                                    Row(
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .heightIn(min = 48.dp)
                                                            .clickable(onClick = spec.onToggle)
                                                            .padding(vertical = 2.dp)
                                                            .testTag(spec.testTag),
                                                        horizontalArrangement = Arrangement.SpaceBetween,
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Row(
                                                            modifier = Modifier.weight(1f),
                                                            verticalAlignment = Alignment.CenterVertically,
                                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                                        ) {
                                                            Row(
                                                                modifier = Modifier
                                                                    .clip(RoundedCornerShape(6.dp))
                                                                    .background(MaterialTheme.colorScheme.background)
                                                                    .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                    .clickable {
                                                                        activeColorPickerKey = if (activeColorPickerKey == spec.colorKey) null else spec.colorKey
                                                                    }
                                                                    .padding(horizontal = 8.dp, vertical = 5.dp)
                                                                    .testTag("ind_color_badge_${spec.colorKey}"),
                                                                verticalAlignment = Alignment.CenterVertically,
                                                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                                                            ) {
                                                                Box(
                                                                    modifier = Modifier
                                                                        .size(10.dp)
                                                                        .clip(CircleShape)
                                                                        .background(spec.color)
                                                                )
                                                                Text(
                                                                    text = spec.badge,
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontSize = 10.sp,
                                                                    fontFamily = JetBrainsMonoFontFamily,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.onSurface
                                                                )
                                                            }
                                                            Column {
                                                                Text(
                                                                    text = spec.title,
                                                                    style = MaterialTheme.typography.bodyMedium,
                                                                    fontFamily = JetBrainsMonoFontFamily,
                                                                    fontWeight = FontWeight.SemiBold,
                                                                    color = MaterialTheme.colorScheme.onSurface
                                                                )
                                                                Text(
                                                                    text = spec.subtitle,
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                                )
                                                            }
                                                        }
                                                        Switch(
                                                            checked = spec.checked,
                                                            onCheckedChange = { spec.onToggle() }
                                                        )
                                                    }

                                                    // Sub-component structured 2-column grid (Web Parity)
                                                    if (spec.subColors.isNotEmpty()) {
                                                        Surface(
                                                            modifier = Modifier
                                                                .fillMaxWidth()
                                                                .padding(vertical = 4.dp),
                                                            shape = RoundedCornerShape(8.dp),
                                                            color = MaterialTheme.colorScheme.background,
                                                            border = BorderStroke(1.dp, palette.cardBorder)
                                                        ) {
                                                            Column(
                                                                modifier = Modifier
                                                                    .fillMaxWidth()
                                                                    .padding(8.dp),
                                                                verticalArrangement = Arrangement.spacedBy(6.dp)
                                                            ) {
                                                                Text(
                                                                    text = "رنگ‌بندی مجزای اجزاء:",
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                                )
                                                                for (pair in spec.subColors.chunked(2)) {
                                                                    Row(
                                                                        modifier = Modifier.fillMaxWidth(),
                                                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                                                    ) {
                                                                        for (sub in pair) {
                                                                            val isSubActive = activeColorPickerKey == sub.colorKey
                                                                            Row(
                                                                                modifier = Modifier
                                                                                    .weight(1f)
                                                                                    .clip(RoundedCornerShape(6.dp))
                                                                                    .background(
                                                                                        if (isSubActive) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                                                                                        else MaterialTheme.colorScheme.surface
                                                                                    )
                                                                                    .border(
                                                                                        1.dp,
                                                                                        if (isSubActive) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                                                        RoundedCornerShape(6.dp)
                                                                                    )
                                                                                    .clickable {
                                                                                        activeColorPickerKey = if (activeColorPickerKey == sub.colorKey) null else sub.colorKey
                                                                                    }
                                                                                    .padding(horizontal = 7.dp, vertical = 6.dp)
                                                                                    .testTag("ind_color_badge_${sub.colorKey}"),
                                                                                verticalAlignment = Alignment.CenterVertically,
                                                                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                                                                            ) {
                                                                                Box(
                                                                                    modifier = Modifier
                                                                                        .size(11.dp)
                                                                                        .clip(CircleShape)
                                                                                        .background(sub.color)
                                                                                        .border(1.dp, palette.cardBorder, CircleShape)
                                                                                )
                                                                                Box(
                                                                                    modifier = Modifier
                                                                                        .clip(RoundedCornerShape(3.dp))
                                                                                        .background(sub.color.copy(alpha = 0.16f))
                                                                                        .padding(horizontal = 4.dp, vertical = 1.dp)
                                                                                ) {
                                                                                    Text(
                                                                                        text = sub.badge,
                                                                                        style = MaterialTheme.typography.labelSmall,
                                                                                        fontSize = 9.sp,
                                                                                        fontFamily = JetBrainsMonoFontFamily,
                                                                                        fontWeight = FontWeight.Bold,
                                                                                        color = MaterialTheme.colorScheme.onSurface
                                                                                    )
                                                                                }
                                                                                Text(
                                                                                    text = sub.title,
                                                                                    style = MaterialTheme.typography.labelSmall,
                                                                                    fontSize = 10.5.sp,
                                                                                    maxLines = 1,
                                                                                    overflow = TextOverflow.Ellipsis,
                                                                                    color = MaterialTheme.colorScheme.onSurface,
                                                                                    modifier = Modifier.weight(1f)
                                                                                )
                                                                            }
                                                                        }
                                                                        if (pair.size == 1) {
                                                                            Spacer(modifier = Modifier.weight(1f))
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }

                                                    if (activeColorPickerKey == spec.colorKey) {
                                                        val hasCustomColor = preferences.indicatorCustomColors.containsKey(spec.colorKey)
                                                        Row(
                                                            modifier = Modifier
                                                                .fillMaxWidth()
                                                                .clip(RoundedCornerShape(8.dp))
                                                                .background(MaterialTheme.colorScheme.background)
                                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                                .horizontalScroll(rememberScrollState())
                                                                .padding(horizontal = 10.dp, vertical = 8.dp),
                                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                            verticalAlignment = Alignment.CenterVertically
                                                        ) {
                                                            Text(
                                                                text = "رنگ ${spec.title}:",
                                                                style = MaterialTheme.typography.labelSmall,
                                                                fontWeight = FontWeight.Bold,
                                                                color = MaterialTheme.colorScheme.onSurface
                                                            )
                                                            for (hexOpt in universalPaletteOpts) {
                                                                val swColor = try {
                                                                    Color(android.graphics.Color.parseColor(hexOpt))
                                                                } catch (_: Exception) {
                                                                    spec.color
                                                                }
                                                                val isActiveSw = swColor == spec.color
                                                                Box(
                                                                    modifier = Modifier
                                                                        .size(if (isActiveSw) 25.dp else 22.dp)
                                                                        .clip(CircleShape)
                                                                        .background(swColor)
                                                                        .border(
                                                                            width = if (isActiveSw) 2.5.dp else 1.dp,
                                                                            color = if (isActiveSw) MaterialTheme.colorScheme.onSurface else palette.cardBorder,
                                                                            shape = CircleShape
                                                                        )
                                                                        .clickable {
                                                                            onUpdateIndicatorFamilyColor(spec.colorKey, hexOpt)
                                                                        }
                                                                        .testTag("ind_custom_color_${spec.colorKey}_${hexOpt.removePrefix("#").lowercase()}")
                                                                )
                                                            }
                                                            if (hasCustomColor) {
                                                                Text(
                                                                    text = "↺ پیش‌فرض",
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.primary,
                                                                    modifier = Modifier
                                                                        .clip(RoundedCornerShape(6.dp))
                                                                        .background(MaterialTheme.colorScheme.surface)
                                                                        .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                        .clickable {
                                                                            onUpdateIndicatorFamilyColor("reset_key:${spec.colorKey}", "")
                                                                        }
                                                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                                                )
                                                            }
                                                        }
                                                    }

                                                    // Sub-component expandable color palette
                                                    for (sub in spec.subColors) {
                                                        if (activeColorPickerKey == sub.colorKey) {
                                                            val hasCustomSubColor = preferences.indicatorCustomColors.containsKey(sub.colorKey)
                                                            Row(
                                                                modifier = Modifier
                                                                    .fillMaxWidth()
                                                                    .clip(RoundedCornerShape(8.dp))
                                                                    .background(MaterialTheme.colorScheme.background)
                                                                    .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                                    .horizontalScroll(rememberScrollState())
                                                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                                verticalAlignment = Alignment.CenterVertically
                                                            ) {
                                                                Text(
                                                                    text = "رنگ ${sub.title}:",
                                                                    style = MaterialTheme.typography.labelSmall,
                                                                    fontWeight = FontWeight.Bold,
                                                                    color = MaterialTheme.colorScheme.onSurface
                                                                )
                                                                for (hexOpt in universalPaletteOpts) {
                                                                    val swColor = try {
                                                                        Color(android.graphics.Color.parseColor(hexOpt))
                                                                    } catch (_: Exception) {
                                                                        sub.color
                                                                    }
                                                                    val isActiveSw = swColor == sub.color
                                                                    Box(
                                                                        modifier = Modifier
                                                                            .size(if (isActiveSw) 25.dp else 22.dp)
                                                                            .clip(CircleShape)
                                                                            .background(swColor)
                                                                            .border(
                                                                                width = if (isActiveSw) 2.5.dp else 1.dp,
                                                                                color = if (isActiveSw) MaterialTheme.colorScheme.onSurface else palette.cardBorder,
                                                                                shape = CircleShape
                                                                            )
                                                                            .clickable {
                                                                                onUpdateIndicatorFamilyColor(sub.colorKey, hexOpt)
                                                                            }
                                                                            .testTag("ind_custom_color_${sub.colorKey}_${hexOpt.removePrefix("#").lowercase()}")
                                                                    )
                                                                }
                                                                if (hasCustomSubColor) {
                                                                    Text(
                                                                        text = "↺ پیش‌فرض",
                                                                        style = MaterialTheme.typography.labelSmall,
                                                                        fontWeight = FontWeight.Bold,
                                                                        color = MaterialTheme.colorScheme.primary,
                                                                        modifier = Modifier
                                                                            .clip(RoundedCornerShape(6.dp))
                                                                            .background(MaterialTheme.colorScheme.surface)
                                                                            .border(1.dp, palette.cardBorder, RoundedCornerShape(6.dp))
                                                                            .clickable {
                                                                                onUpdateIndicatorFamilyColor("reset_key:${sub.colorKey}", "")
                                                                            }
                                                                            .padding(horizontal = 8.dp, vertical = 4.dp)
                                                                    )
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                    Spacer(modifier = Modifier.height(36.dp))
                                }
                            }

                            ChartControlSheet.MORE_OPTIONS -> {
                                Text(
                                    text = stringResource(R.string.chart_control_more),
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                // Chart Type: Candles vs Line
                                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(40.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(
                                                    if (activeTab.chartType == ChartType.CANDLESTICK) MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                                    else MaterialTheme.colorScheme.background
                                                )
                                                .border(
                                                    1.dp,
                                                    if (activeTab.chartType == ChartType.CANDLESTICK) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                    RoundedCornerShape(8.dp)
                                                )
                                                .clickable {
                                                    onSelectChartType(ChartType.CANDLESTICK)
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .testTag("chart_type_candlestick_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Icon(Icons.Outlined.CandlestickChart, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(stringResource(R.string.chart_type_candles), style = MaterialTheme.typography.labelLarge)
                                            }
                                        }

                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(40.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(
                                                    if (activeTab.chartType == ChartType.LINE) MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                                    else MaterialTheme.colorScheme.background
                                                )
                                                .border(
                                                    1.dp,
                                                    if (activeTab.chartType == ChartType.LINE) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                    RoundedCornerShape(8.dp)
                                                )
                                                .clickable {
                                                    onSelectChartType(ChartType.LINE)
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .testTag("chart_type_line_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Icon(Icons.Outlined.ShowChart, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(stringResource(R.string.chart_type_line), style = MaterialTheme.typography.labelLarge)
                                            }
                                        }
                                    }

                                    // Historical Date Ranges
                                    if (dateRangePresets.isNotEmpty()) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .horizontalScroll(rememberScrollState()),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            for (preset in dateRangePresets) {
                                                val isSel = activeTab.activeDateRange == preset.id
                                                Box(
                                                    modifier = Modifier
                                                        .height(34.dp)
                                                        .clip(RoundedCornerShape(6.dp))
                                                        .background(
                                                            if (isSel) MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                                            else MaterialTheme.colorScheme.background
                                                        )
                                                        .border(
                                                            1.dp,
                                                            if (isSel) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                            RoundedCornerShape(6.dp)
                                                        )
                                                        .clickable(enabled = preset.enabled) {
                                                            onSelectDateRange(preset.id)
                                                            activeSheet = ChartControlSheet.NONE
                                                        }
                                                        .padding(horizontal = 10.dp)
                                                        .testTag("chart_range_${preset.id.lowercase()}_button"),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Text(
                                                        text = preset.label,
                                                        style = MaterialTheme.typography.labelSmall,
                                                        fontFamily = JetBrainsMonoFontFamily,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (preset.enabled) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f)
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    // Row 1: Scale & Clock Mode (48.dp Material 3 Ergonomic Targets)
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(
                                                    if (activeTab.isAutoScaleY) MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                                    else MaterialTheme.colorScheme.background
                                                )
                                                .border(
                                                    1.dp,
                                                    if (activeTab.isAutoScaleY) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                    RoundedCornerShape(8.dp)
                                                )
                                                .clickable {
                                                    onResetAutoScaleY()
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .padding(horizontal = 6.dp)
                                                .testTag("chart_auto_scale_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                                Icon(Icons.Outlined.UnfoldMore, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(stringResource(R.string.chart_auto_scale), style = MaterialTheme.typography.labelMedium, maxLines = 1)
                                            }
                                        }

                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(
                                                    if (activeTab.isLogScale) MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                                    else MaterialTheme.colorScheme.background
                                                )
                                                .border(
                                                    1.dp,
                                                    if (activeTab.isLogScale) MaterialTheme.colorScheme.primary else palette.cardBorder,
                                                    RoundedCornerShape(8.dp)
                                                )
                                                .clickable {
                                                    onToggleLogScale()
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .padding(horizontal = 6.dp)
                                                .testTag("chart_log_scale_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = stringResource(R.string.chart_axis_log),
                                                style = MaterialTheme.typography.labelMedium,
                                                fontFamily = JetBrainsMonoFontFamily,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }

                                        val tzLabel = if (preferences.timezoneMode.equals("LOCAL", ignoreCase = true)) "Local" else "UTC"
                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(MaterialTheme.colorScheme.background)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                .clickable {
                                                    onToggleTimezoneMode()
                                                }
                                                .padding(horizontal = 6.dp)
                                                .testTag("chart_timezone_toggle_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Icon(Icons.Outlined.Schedule, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(tzLabel, style = MaterialTheme.typography.labelMedium, fontFamily = JetBrainsMonoFontFamily, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }

                                    // Row 2: Viewport & Sync Actions (48.dp Material 3 Ergonomic Targets)
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(MaterialTheme.colorScheme.background)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                .clickable {
                                                    onFitContent()
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .padding(horizontal = 6.dp)
                                                .testTag("chart_fit_content_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Icon(Icons.Outlined.FitScreen, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(stringResource(R.string.chart_fit_short), style = MaterialTheme.typography.labelMedium, maxLines = 1)
                                            }
                                        }

                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(MaterialTheme.colorScheme.background)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                .clickable {
                                                    onResetLatest()
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .padding(horizontal = 6.dp)
                                                .testTag("chart_reset_latest_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Icon(Icons.Outlined.CenterFocusStrong, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(stringResource(R.string.chart_reset_view), style = MaterialTheme.typography.labelMedium, maxLines = 1)
                                            }
                                        }

                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(MaterialTheme.colorScheme.background)
                                                .border(1.dp, palette.cardBorder, RoundedCornerShape(8.dp))
                                                .clickable {
                                                    onSyncActiveSymbolNow(activeTab.symbolCode)
                                                    activeSheet = ChartControlSheet.NONE
                                                }
                                                .padding(horizontal = 6.dp)
                                                .testTag("chart_sync_active_tab_button"),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Icon(Icons.Outlined.Sync, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Text(stringResource(R.string.chart_sync_short), style = MaterialTheme.typography.labelMedium, maxLines = 1)
                                            }
                                        }
                                    }
                                }
                            }

                            ChartControlSheet.OBJECT_TREE -> {
                                val catOverlay = stringResource(R.string.object_tree_cat_overlay)
                                val catOsc = stringResource(R.string.object_tree_cat_oscillator)
                                val catStruct = stringResource(R.string.object_tree_cat_structure)
                                val catVol = stringResource(R.string.object_tree_cat_volume)
                                val activeLayers = buildList {
                                    if (activeTab.showSma20) add(ActiveIndicatorLayer("sma20", "SMA 20", catOverlay, Color(0xFFF59E0B), onToggleSma20))
                                    if (activeTab.showSma50) add(ActiveIndicatorLayer("sma50", "SMA 50", catOverlay, Color(0xFFF97316), onToggleSma50))
                                    if (activeTab.showSma200) add(ActiveIndicatorLayer("sma200", "SMA 200", catOverlay, Color(0xFFEF4444), onToggleSma200))
                                    if (activeTab.showEma20) add(ActiveIndicatorLayer("ema20", "EMA 20", catOverlay, Color(0xFF38BDF8), onToggleEma20))
                                    if (activeTab.showEma50) add(ActiveIndicatorLayer("ema50", "EMA 50", catOverlay, Color(0xFF2962FF), onToggleEma50))
                                    if (activeTab.showEma200) add(ActiveIndicatorLayer("ema200", "EMA 200", catOverlay, Color(0xFF6366F1), onToggleEma200))
                                    if (activeTab.showBollinger) add(ActiveIndicatorLayer("bollinger", "Bollinger (${preferences.bollingerPeriod}, ${preferences.bollingerStdDev})", catOverlay, Color(0xFF8B5CF6), onToggleBollinger))
                                    if (activeTab.showSupertrend) add(ActiveIndicatorLayer("supertrend", "Supertrend", catOverlay, Color(0xFF10B981), onToggleSupertrend))
                                    if (activeTab.showVwap) add(ActiveIndicatorLayer("vwap", "VWAP", catOverlay, Color(0xFFEC4899), onToggleVwap))
                                    if (activeTab.showPsar) add(ActiveIndicatorLayer("psar", "Parabolic SAR", catOverlay, Color(0xFFEAB308), onTogglePsar))
                                    if (activeTab.showIchimoku) add(ActiveIndicatorLayer("ichimoku", "Ichimoku Cloud", catOverlay, Color(0xFF14B8A6), onToggleIchimoku))
                                    if (activeTab.showKeltner) add(ActiveIndicatorLayer("keltner", "Keltner Channel", catOverlay, Color(0xFF0EA5E9), onToggleKeltner))
                                    if (activeTab.showDonchian) add(ActiveIndicatorLayer("donchian", "Donchian Channel", catOverlay, Color(0xFFA855F7), onToggleDonchian))
                                    if (activeTab.showMtfEma) add(ActiveIndicatorLayer("mtf_ema", "MTF EMA", catOverlay, Color(0xFFF43F5E), onToggleMtfEma))
                                    if (activeTab.showKillzones) add(ActiveIndicatorLayer("killzones", "Session Killzones", catStruct, Color(0xFF64748B), onToggleKillzones))
                                    if (activeTab.showSmcStructure) add(ActiveIndicatorLayer("smc", "SMC BOS / CHoCH / OB", catStruct, Color(0xFF22C55E), onToggleSmcStructure))
                                    if (activeTab.showMsbOb) add(ActiveIndicatorLayer("msb_ob", "MSB & OB Probability [LuxAlgo]", catStruct, preferences.msbObColor, onToggleMsbOb))
                                    if (activeTab.showFvg) add(ActiveIndicatorLayer("fvg", "Fair Value Gaps (FVG)", catStruct, Color(0xFF06B6D4), onToggleFvg))
                                    if (activeTab.showVolumeProfile) add(ActiveIndicatorLayer("vp", "Volume Profile (VP)", catStruct, Color(0xFFF59E0B), onToggleVolumeProfile))
                                    if (activeTab.showPivotPoints) add(ActiveIndicatorLayer("pivots", "Pivot Points (${activeTab.pivotType})", catStruct, Color(0xFF8B5CF6), onTogglePivotPoints))
                                    if (activeTab.showSrZones) add(ActiveIndicatorLayer("sr_zones", stringResource(R.string.chart_indicator_sr_zones), catStruct, Color(0xFF10B981), onToggleSrZones))
                                    if (activeTab.showCandlePatterns) add(ActiveIndicatorLayer("candle_patterns", stringResource(R.string.chart_indicator_candle_patterns), catStruct, Color(0xFFF97316), onToggleCandlePatterns))
                                    if (activeTab.showOverlayMacd) add(ActiveIndicatorLayer("overlay_macd", "Overlay MACD", catOverlay, Color(0xFF3B82F6), onToggleOverlayMacd))
                                    if (activeTab.showVolume) add(ActiveIndicatorLayer("volume", "Volume", catVol, Color(0xFF64748B), onToggleVolume))
                                    if (activeTab.showRsi14) add(ActiveIndicatorLayer("rsi14", "RSI 14", catOsc, Color(0xFFA855F7), onToggleRsi14))
                                    if (activeTab.showMacd) add(ActiveIndicatorLayer("macd", "MACD (12, 26, 9)", catOsc, Color(0xFF3B82F6), onToggleMacd))
                                    if (activeTab.showAtr14) add(ActiveIndicatorLayer("atr14", "ATR 14", catOsc, Color(0xFFF97316), onToggleAtr14))
                                    if (activeTab.showAdx14) add(ActiveIndicatorLayer("adx14", "ADX 14", catOsc, Color(0xFFEC4899), onToggleAdx14))
                                    if (activeTab.showStoch14) add(ActiveIndicatorLayer("stoch14", "Stochastic 14", catOsc, Color(0xFF14B8A6), onToggleStoch14))
                                    if (activeTab.showCci20) add(ActiveIndicatorLayer("cci20", "CCI 20", catOsc, Color(0xFFEAB308), onToggleCci20))
                                    if (activeTab.showWillR14) add(ActiveIndicatorLayer("willr14", "Williams %R 14", catOsc, Color(0xFFEF4444), onToggleWillR14))
                                    if (activeTab.showObv) add(ActiveIndicatorLayer("obv", "OBV", catVol, Color(0xFF06B6D4), onToggleObv))
                                    if (activeTab.showCmf20) add(ActiveIndicatorLayer("cmf20", "CMF 20", catVol, Color(0xFF22C55E), onToggleCmf20))
                                    if (activeTab.showRoc12) add(ActiveIndicatorLayer("roc12", "ROC 12", catOsc, Color(0xFF6366F1), onToggleRoc12))
                                }
                                ObjectTreeSheetContent(
                                    tab = activeTab,
                                    activeIndicators = activeLayers,
                                    onSelectDrawing = onSelectDrawing,
                                    onToggleDrawingVisibility = onToggleDrawingVisibility,
                                    onToggleDrawingLock = onToggleDrawingLock,
                                    onDeleteDrawing = onDeleteDrawingById,
                                    onSetAllDrawingsVisibility = onSetAllDrawingsVisibility,
                                    onClearUnlockedDrawings = onClearUnlockedDrawings,
                                    onDismiss = { activeSheet = ChartControlSheet.NONE }
                                )
                            }

                            ChartControlSheet.STRATEGY_LAB -> {
                                es.manico.chartintelligence.ui.components.StrategyLabSheetContent(
                                    symbolCode = activeTab.symbolCode,
                                    timeframe = activeTab.timeframe,
                                    chartId = activeTab.chartId,
                                    candles = activeTab.candles,
                                    onDismiss = { activeSheet = ChartControlSheet.NONE }
                                )
                            }

                            ChartControlSheet.NONE -> Unit
                        }
                        Spacer(modifier = Modifier.height(16.dp))
                    }
                }
            }
        }
    }
}

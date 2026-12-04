package es.manico.chartintelligence

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.FormatListBulleted
import androidx.compose.material.icons.automirrored.outlined.TrendingUp
import androidx.compose.material.icons.outlined.CandlestickChart
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarDefaults
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import es.manico.chartintelligence.ui.screens.ChartViewScreen
import es.manico.chartintelligence.ui.screens.LoginScreen
import es.manico.chartintelligence.ui.screens.SettingsScreen
import es.manico.chartintelligence.ui.screens.WatchlistScreen
import es.manico.chartintelligence.ui.state.MainViewModel
import es.manico.chartintelligence.ui.state.WorkspaceScreen
import es.manico.chartintelligence.ui.theme.ChartIntelligenceTheme
import es.manico.chartintelligence.ui.theme.LocalFinancialPalette

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ChartIntelligenceApp()
        }
    }
}

@Composable
fun ChartIntelligenceApp(
    mainViewModel: MainViewModel = viewModel()
) {
    val state by mainViewModel.uiState.collectAsStateWithLifecycle()
    val hideBottomBar = false

    val handleSignOut: () -> Unit = {
        mainViewModel.signOut()
    }

    ChartIntelligenceTheme(
        darkTheme = state.isDarkTheme,
        language = state.language
    ) {
        val financialPalette = LocalFinancialPalette.current
        val haptic = androidx.compose.ui.platform.LocalHapticFeedback.current

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = MaterialTheme.colorScheme.background,
            contentWindowInsets = WindowInsets.safeDrawing,
            bottomBar = {
                if (state.isAuthenticated && !hideBottomBar) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        HorizontalDivider(
                            thickness = 1.dp,
                            color = financialPalette.cardBorder
                        )
                        NavigationBar(
                            modifier = Modifier.clip(
                                RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp)
                            ),
                            containerColor = MaterialTheme.colorScheme.surfaceContainer,
                            tonalElevation = 3.dp,
                            windowInsets = NavigationBarDefaults.windowInsets
                        ) {
                            val navColors = NavigationBarItemDefaults.colors(
                                selectedIconColor = MaterialTheme.colorScheme.primary,
                                selectedTextColor = MaterialTheme.colorScheme.primary,
                                indicatorColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.16f),
                                unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                disabledIconColor = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.38f),
                                disabledTextColor = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.38f)
                            )

                            // 1. Watchlist
                            NavigationBarItem(
                                selected = state.currentScreen == WorkspaceScreen.WATCHLIST,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    mainViewModel.navigateTo(WorkspaceScreen.WATCHLIST)
                                },
                                colors = navColors,
                                icon = {
                                    BadgedBox(
                                        badge = {
                                            if (state.watchlistSymbols.isNotEmpty()) {
                                                Badge(
                                                    containerColor = MaterialTheme.colorScheme.primary,
                                                    contentColor = MaterialTheme.colorScheme.onPrimary
                                                ) {
                                                    Text(state.watchlistSymbols.size.toString())
                                                }
                                            }
                                        }
                                    ) {
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Outlined.FormatListBulleted,
                                            contentDescription = stringResource(R.string.nav_watchlist)
                                        )
                                    }
                                },
                                label = {
                                    Text(
                                        text = stringResource(R.string.nav_watchlist),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = if (state.currentScreen == WorkspaceScreen.WATCHLIST) FontWeight.Bold else FontWeight.Medium
                                    )
                                },
                                modifier = Modifier.testTag("nav_watchlist_item")
                            )

                            // 2. Chart
                            NavigationBarItem(
                                selected = state.currentScreen == WorkspaceScreen.CHART_VIEW,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    mainViewModel.navigateTo(WorkspaceScreen.CHART_VIEW)
                                },
                                colors = navColors,
                                icon = {
                                    Icon(
                                        imageVector = Icons.Outlined.CandlestickChart,
                                        contentDescription = stringResource(R.string.nav_chart_view)
                                    )
                                },
                                label = {
                                    Text(
                                        text = stringResource(R.string.nav_chart_view),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = if (state.currentScreen == WorkspaceScreen.CHART_VIEW) FontWeight.Bold else FontWeight.Medium
                                    )
                                },
                                modifier = Modifier.testTag("nav_chart_view_item")
                            )

                            // 3. Forecast Lab (Disabled pending redesign)
                            NavigationBarItem(
                                selected = false,
                                enabled = false,
                                onClick = {},
                                colors = navColors,
                                icon = {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Outlined.TrendingUp,
                                        contentDescription = stringResource(R.string.nav_forecast_lab)
                                    )
                                },
                                label = {
                                    Text(
                                        text = stringResource(R.string.nav_forecast_lab),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Medium
                                    )
                                },
                                modifier = Modifier.testTag("nav_prediction_item")
                            )

                            // 4. Settings
                            NavigationBarItem(
                                selected = state.currentScreen == WorkspaceScreen.SETTINGS,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    mainViewModel.navigateTo(WorkspaceScreen.SETTINGS)
                                },
                                colors = navColors,
                                icon = {
                                    Icon(
                                        imageVector = Icons.Outlined.Settings,
                                        contentDescription = stringResource(R.string.nav_settings)
                                    )
                                },
                                label = {
                                    Text(
                                        text = stringResource(R.string.nav_settings),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = if (state.currentScreen == WorkspaceScreen.SETTINGS) androidx.compose.ui.text.font.FontWeight.Bold else androidx.compose.ui.text.font.FontWeight.Medium
                                    )
                                },
                                modifier = Modifier.testTag("nav_settings_item")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (!state.isAuthenticated) {
                    LoginScreen(
                        isOwnerRegistered = state.isOwnerRegistered,
                        initialUsername = state.ownerUsername,
                        initialEmail = state.ownerEmail,
                        initialPassword = "",
                        rememberCredentials = state.rememberCredentials,
                        authMode = state.authMode,
                        authErrorResId = state.authErrorResId,
                        authInfoResId = state.authInfoResId,
                        currentLanguage = state.language,
                        isDarkTheme = state.isDarkTheme,
                        onLanguageSelected = mainViewModel::setLanguage,
                        onThemeSelected = mainViewModel::setDarkTheme,
                        onRememberCredentialsChanged = mainViewModel::setRememberCredentials,
                        onRegisterFirstOwner = mainViewModel::registerFirstTimeOwner,
                        onSignInOwner = mainViewModel::signInOwner,
                        onSetAuthMode = mainViewModel::setAuthMode,
                        onRequestPasswordRecoveryCode = mainViewModel::requestPasswordRecoveryCode,
                        onConfirmPasswordRecovery = mainViewModel::confirmPasswordRecovery
                    )
                } else {
                    when (state.currentScreen) {
                        WorkspaceScreen.WATCHLIST -> WatchlistScreen(
                            watchlistSymbols = state.watchlistSymbols,
                            allSymbols = state.symbols,
                            openTabs = state.openTabs,
                            isSyncingAll = state.isSyncingAll,
                            statusBannerResId = state.statusBannerResId,
                            preferences = state.chartPreferences,
                            onSyncSymbolNow = mainViewModel::syncSingleSymbolUpToNow,
                            onSyncAllNow = mainViewModel::syncAllWatchlistUpToNow,
                            onOpenSymbolInChartTab = mainViewModel::openSymbolInChartTab,
                            onToggleSymbolInWatchlist = mainViewModel::toggleSymbolInWatchlist,
                            onReorderSymbol = mainViewModel::reorderSymbol,
                            onAddCustomSymbol = mainViewModel::addCustomSymbol,
                            onNavigateToSettings = { mainViewModel.navigateTo(WorkspaceScreen.SETTINGS) },
                            onNavigateToPrediction = {},
                            currentLanguage = state.language,
                            symbolIntelByCode = state.symbolIntelByCode,
                            isIntelLoading = state.isIntelLoading,
                            onLoadSymbolIntel = mainViewModel::loadSymbolIntel,
                            onGetD1CandlesForSymbol = mainViewModel::getD1CandlesForSymbol,
                            onExportCandlesCsvToUri = { uri, sym, tf -> mainViewModel.exportCandlesCsvToUri(uri, sym, tf) },
                            onExportCandlesJsonToUri = { uri, sym, tf -> mainViewModel.exportCandlesJsonToUri(uri, sym, tf) }
                        )

                        WorkspaceScreen.CHART_VIEW -> ChartViewScreen(
                            openTabs = state.openTabs,
                            activeTab = state.activeTab,
                            watchlistSymbols = state.watchlistSymbols,
                            preferences = state.chartPreferences,
                            onSelectTab = mainViewModel::selectChartTab,
                            onCloseTab = mainViewModel::closeChartTab,
                            onOpenSymbolFromWatchlist = mainViewModel::openSymbolInChartTab,
                            onSyncActiveSymbolNow = mainViewModel::syncSingleSymbolUpToNow,
                            onBackToWatchlist = mainViewModel::navigateBack,
                            onSelectTimeframe = mainViewModel::selectTimeframeForActiveTab,
                            onSelectDateRange = mainViewModel::selectDateRangeForActiveTab,
                            onSelectChartType = mainViewModel::selectChartTypeForActiveTab,
                            onToggleVolume = mainViewModel::toggleVolumeOnActiveTab,
                            onCycleVolumeHeight = mainViewModel::cycleVolumePaneHeightOnActiveTab,
                            onToggleSma20 = mainViewModel::toggleSma20OnActiveTab,
                            onToggleSma50 = mainViewModel::toggleSma50OnActiveTab,
                            onToggleSma200 = mainViewModel::toggleSma200OnActiveTab,
                            onToggleEma20 = mainViewModel::toggleEma20OnActiveTab,
                            onToggleEma50 = mainViewModel::toggleEma50OnActiveTab,
                            onToggleBollinger = mainViewModel::toggleBollingerOnActiveTab,
                            onToggleSupertrend = mainViewModel::toggleSupertrendOnActiveTab,
                            onToggleVwap = mainViewModel::toggleVwapOnActiveTab,
                            onToggleRsi14 = mainViewModel::toggleRsi14OnActiveTab,
                            onToggleMacd = mainViewModel::toggleMacdOnActiveTab,
                            onToggleOverlayMacd = mainViewModel::toggleOverlayMacdOnActiveTab,
                            onToggleAtr14 = mainViewModel::toggleAtr14OnActiveTab,
                            onToggleSmcStructure = mainViewModel::toggleSmcStructureOnActiveTab,
                            onToggleMsbOb = mainViewModel::toggleMsbObOnActiveTab,
                            onSelectMsbZScoreThreshold = mainViewModel::setMsbZScoreThresholdOnActiveTab,
                            onToggleMsbSessions = mainViewModel::toggleMsbSessionsOnActiveTab,
                            onToggleMsbDashboard = mainViewModel::toggleMsbDashboardOnActiveTab,
                            onToggleFvg = mainViewModel::toggleFvgOnActiveTab,
                            onToggleVolumeProfile = mainViewModel::toggleVolumeProfileOnActiveTab,
                            onTogglePivotPoints = mainViewModel::togglePivotPointsOnActiveTab,
                            onToggleSrZones = mainViewModel::toggleSrZonesOnActiveTab,
                            onToggleCandlePatterns = mainViewModel::toggleCandlePatternsOnActiveTab,
                            onSelectPivotType = mainViewModel::setPivotTypeOnActiveTab,
                            onToggleEma200 = mainViewModel::toggleEma200OnActiveTab,
                            onTogglePsar = mainViewModel::togglePsarOnActiveTab,
                            onToggleIchimoku = mainViewModel::toggleIchimokuOnActiveTab,
                            onToggleKeltner = mainViewModel::toggleKeltnerOnActiveTab,
                            onToggleDonchian = mainViewModel::toggleDonchianOnActiveTab,
                            onToggleMtfEma = mainViewModel::toggleMtfEmaOnActiveTab,
                            onToggleKillzones = mainViewModel::toggleKillzonesOnActiveTab,
                            onToggleAdx14 = mainViewModel::toggleAdx14OnActiveTab,
                            onToggleStoch14 = mainViewModel::toggleStoch14OnActiveTab,
                            onToggleCci20 = mainViewModel::toggleCci20OnActiveTab,
                            onToggleWillR14 = mainViewModel::toggleWillR14OnActiveTab,
                            onToggleObv = mainViewModel::toggleObvOnActiveTab,
                            onToggleCmf20 = mainViewModel::toggleCmf20OnActiveTab,
                            onToggleRoc12 = mainViewModel::toggleRoc12OnActiveTab,
                            onUpdateBollingerParams = mainViewModel::updateBollingerParams,
                            onUpdateIndicatorFamilyColor = mainViewModel::updateIndicatorFamilyColor,
                            onZoom = mainViewModel::zoomActiveTab,
                            onPinchZoom = mainViewModel::pinchZoomActiveTab,
                            onFitContent = mainViewModel::fitContentOnActiveTab,
                            onPanCandles = mainViewModel::panActiveTab,
                            onResetLatest = mainViewModel::resetActiveTabPosition,
                            onScaleYAxisByDrag = mainViewModel::scaleYAxisByDrag,
                            onResetAutoScaleY = mainViewModel::resetAutoScaleY,
                            onToggleLogScale = mainViewModel::toggleLogScaleOnActiveTab,
                            onToggleTimezoneMode = mainViewModel::toggleTimezoneMode,
                            onSelectCandle = mainViewModel::selectCandleOnActiveTab,
                            onSelectDrawingTool = mainViewModel::selectDrawingTool,
                            onSelectPitchforkVariant = mainViewModel::setPitchforkVariantOnActiveTab,
                            onToggleMagnetMode = mainViewModel::toggleMagnetModeOnActiveTab,
                            onSelectDrawingColorHex = mainViewModel::setDrawingColorOnActiveTab,
                            onSelectDrawingWidthDp = mainViewModel::setDrawingWidthOnActiveTab,
                            onToggleDrawingDockCollapsed = mainViewModel::toggleDrawingDockOnActiveTab,
                            onPlaceDrawingAt = mainViewModel::placeDrawingAtCoordinate,
                            onSelectDrawing = mainViewModel::selectDrawingOnActiveTab,
                            onTranslateSelectedDrawing = mainViewModel::translateSelectedDrawing,
                            onDeleteSelectedDrawing = mainViewModel::deleteSelectedDrawingOnActiveTab,
                            onDeleteDrawingById = mainViewModel::deleteDrawingByIdOnActiveTab,
                            onToggleDrawingVisibility = mainViewModel::toggleDrawingVisibilityOnActiveTab,
                            onToggleDrawingLock = mainViewModel::toggleDrawingLockOnActiveTab,
                            onSetAllDrawingsVisibility = mainViewModel::setAllDrawingsVisibilityOnActiveTab,
                            onClearUnlockedDrawings = mainViewModel::clearUnlockedDrawingsOnActiveTab,
                            onClearAllDrawings = mainViewModel::clearAllDrawingsOnActiveTab
                        )

                        WorkspaceScreen.PREDICTION -> WatchlistScreen(
                            watchlistSymbols = state.watchlistSymbols,
                            allSymbols = state.symbols,
                            openTabs = state.openTabs,
                            isSyncingAll = state.isSyncingAll,
                            statusBannerResId = state.statusBannerResId,
                            preferences = state.chartPreferences,
                            onSyncSymbolNow = mainViewModel::syncSingleSymbolUpToNow,
                            onSyncAllNow = mainViewModel::syncAllWatchlistUpToNow,
                            onOpenSymbolInChartTab = mainViewModel::openSymbolInChartTab,
                            onToggleSymbolInWatchlist = mainViewModel::toggleSymbolInWatchlist,
                            onReorderSymbol = mainViewModel::reorderSymbol,
                            onAddCustomSymbol = mainViewModel::addCustomSymbol,
                            onNavigateToSettings = { mainViewModel.navigateTo(WorkspaceScreen.SETTINGS) },
                            onNavigateToPrediction = {},
                            currentLanguage = state.language,
                            symbolIntelByCode = state.symbolIntelByCode,
                            isIntelLoading = state.isIntelLoading,
                            onLoadSymbolIntel = mainViewModel::loadSymbolIntel,
                            onGetD1CandlesForSymbol = mainViewModel::getD1CandlesForSymbol,
                            onExportCandlesCsvToUri = { uri, sym, tf -> mainViewModel.exportCandlesCsvToUri(uri, sym, tf) },
                            onExportCandlesJsonToUri = { uri, sym, tf -> mainViewModel.exportCandlesJsonToUri(uri, sym, tf) }
                        )

                        WorkspaceScreen.SETTINGS -> SettingsScreen(
                            currentLanguage = state.language,
                            isDarkTheme = state.isDarkTheme,
                            symbols = state.symbols,
                            ownerUsername = state.ownerUsername,
                            ownerEmail = state.ownerEmail,
                            statusBannerResId = state.statusBannerResId,
                            chartPreferences = state.chartPreferences,
                            systemStatus = state.systemStatus,
                            isWorkspaceSyncing = state.isWorkspaceSyncing,
                            lastWorkspaceSyncedAt = state.lastWorkspaceSyncedAt,
                            onSyncCloudWorkspace = mainViewModel::syncCloudWorkspace,
                            onLanguageSelected = mainViewModel::setLanguage,
                            onThemeSelected = mainViewModel::setDarkTheme,
                            onToggleSymbolInWatchlist = mainViewModel::toggleSymbolInWatchlist,
                            onSelectProviderForSymbol = mainViewModel::selectProviderForSymbol,
                            onUpdateRecoveryEmail = mainViewModel::updateRecoveryEmail,
                            onUpdatePassword = mainViewModel::changePassword,
                            onSignOut = handleSignOut,
                            onBackToWatchlist = mainViewModel::navigateBack,
                            onUpdateBullColor = mainViewModel::updateBullCandleColor,
                            onUpdateBearColor = mainViewModel::updateBearCandleColor,
                            onUpdateTrendColor = mainViewModel::updateTrendLineColor,
                            onUpdateHLineColor = mainViewModel::updateHorizontalLineColor,
                            onUpdateVLineColor = mainViewModel::updateVerticalLineColor,
                            onResetColors = mainViewModel::resetChartColorsToDefault,
                            onUpdateAlgoParams = mainViewModel::updateAlgorithmParams,
                            onResetAlgoParams = mainViewModel::resetAlgorithmParamsToDefault,
                            onUpdateDefaultDrawingWidth = mainViewModel::updateDefaultDrawingWidth,
                            onUpdateBollingerParams = mainViewModel::updateBollingerParams,
                            onResetAllPreferences = mainViewModel::resetAllPreferencesToDefault,
                            onUpdateTradingViewPreference = mainViewModel::updateTradingViewPreference,
                            onUpdateTimezoneMode = mainViewModel::updateTimezoneMode,
                            onSaveApiKeys = mainViewModel::updatePersonalApiKeys,
                            onAddCustomSymbol = mainViewModel::addCustomSymbol,
                            onDeleteSymbol = mainViewModel::deleteSymbol,
                            activeGapReport = state.activeGapAuditReport ?: state.activeTab?.gapSummary,
                            activeGapSymbolLabel = state.activeTab?.symbolCode ?: state.watchlistSymbols.firstOrNull()?.symbolCode,
                            backupStatusMessage = state.backupStatusMessage,
                            importBatches = state.importBatches,
                            importStatusMessage = state.importStatusMessage,
                            onRunGapAudit = mainViewModel::auditGapReportForActiveTab,
                            onExportBackupToUri = mainViewModel::exportEncryptedBackupToUri,
                            onRestoreBackupFromUri = mainViewModel::restoreEncryptedBackupFromUri,
                            onImportDocumentUri = mainViewModel::importHistoricalDocumentFromUri,
                            onSubmitManualOhlc = mainViewModel::submitManualOhlcEntry,
                            onRefreshImportBatches = mainViewModel::refreshImportBatches,
                            currentUserRole = state.userRole,
                            adminUsers = state.adminUsers,
                            isAdminUsersLoading = state.isAdminUsersLoading,
                            adminUsersError = state.adminUsersError,
                            onRefreshAdminUsers = mainViewModel::refreshAdminUsers,
                            onCreateAdminUser = mainViewModel::createAdminUser,
                            onUpdateAdminUserRole = mainViewModel::updateAdminUserRole,
                            onToggleAdminUserActive = mainViewModel::toggleAdminUserActive,
                            onRevokeAdminUserSessions = mainViewModel::revokeAdminUserSessions,
                            onDeleteAdminUser = mainViewModel::deleteAdminUser
                        )
                    }
                }
            }
        }
    }
}

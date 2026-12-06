import { PriceFormatter } from '../algorithms/priceFormatter.js?v=1.47.43';
import {
  state,
  escapeHtml,
  getIndicatorColorPalette,
  UNIVERSAL_COLOR_PALETTE,
  DEFAULT_INDICATOR_COLORS,
} from '../core/store.js?v=1.47.43';
import { renderSymbolBadge } from './watchlistView.js?v=1.47.43';

export function renderTopHeaderBar(activeTab, i18n) {
  const sym = activeTab
    ? state.symbols.find((s) => s.symbolCode === activeTab.symbolCode)
    : state.symbols[0];

  const allowedTfs =
    activeTab && (activeTab.provider === 'eia_brent_spot' || activeTab.provider === 'stooq')
      ? ['D1', 'W1']
      : ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'];

  const currentTf = (activeTab && activeTab.timeframe) || 'M15';
  const currentTfLabel = PriceFormatter.displayTimeframeLabel(currentTf);
  const isFa = i18n.getCurrentLanguage() === 'fa';
  const activeTopDropdown = state.activeTopDropdown || null;
  const tfFullNames = {
    M15: isFa ? '۱۵ دقیقه' : '15 minutes',
    M30: isFa ? '۳۰ دقیقه' : '30 minutes',
    H1: isFa ? '۱ ساعت' : '1 hour',
    H4: isFa ? '۴ ساعت' : '4 hours',
    D1: isFa ? '۱ روز' : '1 day',
    W1: isFa ? '۱ هفته' : '1 week',
  };
  const caretSvg = `<svg class="tv-dropdown-caret" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
  const checkSvg = `<svg class="tv-dropdown-check" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const candlesIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4v16"/><rect x="6" y="8" width="6" height="8" rx="1"/><path d="M17 3v18"/><rect x="14" y="7" width="6" height="9" rx="1"/></svg>`;
  const lineIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg>`;

  const tfMenuItems = allowedTfs
    .map((tf) => {
      const isAct = currentTf === tf;
      const shortLbl = PriceFormatter.displayTimeframeLabel(tf);
      const longLbl = tfFullNames[tf] || shortLbl;
      return `
        <button
          type="button"
          class="tv-dropdown-item ${isAct ? 'active' : ''}"
          role="menuitemradio"
          aria-checked="${isAct ? 'true' : 'false'}"
          data-action="set-timeframe"
          data-tf="${tf}"
        >
          <span class="tv-dropdown-item-main">
            <span class="tv-dropdown-item-code ltr-num">${shortLbl}</span>
            <span class="tv-dropdown-item-desc">${longLbl}</span>
          </span>
          ${isAct ? checkSvg : ''}
        </button>`;
    })
    .join('');

  const tfDropdownHtml = `
        <div class="tv-topbar-dropdown-wrap" data-top-dropdown-wrap="timeframe">
          <button
            type="button"
            class="tv-tool-btn tv-dropdown-trigger ltr-num ${activeTopDropdown === 'timeframe' ? 'active is-open' : ''}"
            data-action="toggle-top-dropdown"
            data-dropdown="timeframe"
            aria-haspopup="menu"
            aria-expanded="${activeTopDropdown === 'timeframe' ? 'true' : 'false'}"
            title="${isFa ? 'انتخاب تایم‌فریم کندل‌ها' : 'Select Candle Timeframe'}"
          >
            <span>${currentTfLabel}</span>
            ${caretSvg}
          </button>
          <div
            class="tv-topbar-dropdown-menu ${activeTopDropdown === 'timeframe' ? 'is-open' : ''}"
            data-top-dropdown-menu="timeframe"
            role="menu"
            dir="${isFa ? 'rtl' : 'ltr'}"
          >
            <div class="tv-dropdown-section-label">${isFa ? 'تایم‌فریم' : 'TIMEFRAME'}</div>
            ${tfMenuItems}
          </div>
        </div>
  `;

  const isLineChart = Boolean(activeTab && activeTab.chartType === 'line');
  const candlesLabel = i18n.t('chart_type_candles') || (isFa ? 'کندل (Candles)' : 'Candles');
  const lineLabel = i18n.t('chart_type_line') || (isFa ? 'خطی (Line)' : 'Line');
  const chartTypeDropdownHtml = `
        <div class="tv-topbar-dropdown-wrap" data-top-dropdown-wrap="chart-type">
          <button
            type="button"
            class="tv-tool-btn tv-dropdown-trigger ${activeTopDropdown === 'chart-type' ? 'active is-open' : ''}"
            data-action="toggle-top-dropdown"
            data-dropdown="chart-type"
            aria-haspopup="menu"
            aria-expanded="${activeTopDropdown === 'chart-type' ? 'true' : 'false'}"
            title="${isLineChart ? lineLabel : candlesLabel}"
          >
            ${isLineChart ? lineIconSvg : candlesIconSvg}
            ${caretSvg}
          </button>
          <div
            class="tv-topbar-dropdown-menu ${activeTopDropdown === 'chart-type' ? 'is-open' : ''}"
            data-top-dropdown-menu="chart-type"
            role="menu"
            dir="${isFa ? 'rtl' : 'ltr'}"
          >
            <div class="tv-dropdown-section-label">${isFa ? 'نوع نمودار' : 'CHART STYLE'}</div>
            <button
              type="button"
              class="tv-dropdown-item ${!isLineChart ? 'active' : ''}"
              role="menuitemradio"
              aria-checked="${!isLineChart ? 'true' : 'false'}"
              data-action="set-chart-type"
              data-type="candles"
            >
              <span class="tv-dropdown-item-main">
                ${candlesIconSvg}
                <span>${candlesLabel}</span>
              </span>
              ${!isLineChart ? checkSvg : ''}
            </button>
            <button
              type="button"
              class="tv-dropdown-item ${isLineChart ? 'active' : ''}"
              role="menuitemradio"
              aria-checked="${isLineChart ? 'true' : 'false'}"
              data-action="set-chart-type"
              data-type="line"
            >
              <span class="tv-dropdown-item-main">
                ${lineIconSvg}
                <span>${lineLabel}</span>
              </span>
              ${isLineChart ? checkSvg : ''}
            </button>
          </div>
        </div>
  `;

  const activeIndicatorsCount = activeTab
    ? (activeTab.showSma20 ? 1 : 0) +
      (activeTab.showSma50 ? 1 : 0) +
      (activeTab.showSma200 ? 1 : 0) +
      (activeTab.showEma20 ? 1 : 0) +
      (activeTab.showEma50 ? 1 : 0) +
      (activeTab.showEma200 ? 1 : 0) +
      (activeTab.showSupertrend ? 1 : 0) +
      (activeTab.showVwap ? 1 : 0) +
      (activeTab.showPsar ? 1 : 0) +
      (activeTab.showIchimoku ? 1 : 0) +
      (activeTab.showKeltner ? 1 : 0) +
      (activeTab.showDonchian ? 1 : 0) +
      (activeTab.showMtfEma ? 1 : 0) +
      (activeTab.showKillzones ? 1 : 0) +
      (activeTab.showBollinger ? 1 : 0) +
      (activeTab.showOverlayMacd ? 1 : 0) +
      (activeTab.showVolume !== false ? 1 : 0) +
      (activeTab.showRsi14 ? 1 : 0) +
      (activeTab.showMacd ? 1 : 0) +
      (activeTab.showAtr14 ? 1 : 0) +
      (activeTab.showAdx14 ? 1 : 0) +
      (activeTab.showStoch14 ? 1 : 0) +
      (activeTab.showCci20 ? 1 : 0) +
      (activeTab.showWillR14 ? 1 : 0) +
      (activeTab.showObv ? 1 : 0) +
      (activeTab.showCmf20 ? 1 : 0) +
      (activeTab.showRoc12 ? 1 : 0) +
      (activeTab.showSmcStructure ? 1 : 0) +
      (activeTab.showMsbOb ? 1 : 0) +
      (activeTab.showFvg ? 1 : 0) +
      (activeTab.showVolumeProfile ? 1 : 0) +
      (activeTab.showPivotPoints ? 1 : 0) +
      (activeTab.showSrZones ? 1 : 0) +
      (activeTab.showCandlePatterns ? 1 : 0)
    : 1;

  const connStatus = (sym && sym.connectionStatus) || 'OFFLINE';
  const lastFetchMs = Number((sym && sym.lastSuccessfulFetchMs) || 0);
  const lastCloseMs = Number((sym && sym.lastCandleCloseMs) || 0);
  const fetchTimeStr = lastFetchMs > 0 ? new Date(lastFetchMs).toISOString().slice(11, 19) + 'Z' : '—';
  const closeTimeStr = lastCloseMs > 0 ? new Date(lastCloseMs).toISOString().slice(5, 16).replace('T', ' ') + 'Z' : '—';
  const errNote = sym && sym.syncErrorMessage ? ` · ${sym.syncErrorMessage}` : '';

  let statusDotColor = 'var(--text-muted)';
  let statusDotClass = 'ci-status-dot ci-status-closed';
  let statusText = i18n.t('status_never_synced');
  if (sym && sym.isSyncing) {
    statusDotColor = 'var(--gold)';
    statusDotClass = 'ci-status-dot ci-status-syncing';
    statusText = i18n.t('chart_status_syncing');
  } else if (sym && sym.providerStatus === 'API_KEY_REQUIRED') {
    statusDotColor = 'var(--gold)';
    statusDotClass = 'ci-status-dot ci-status-syncing';
    statusText = isFa ? 'نیاز به کلید API' : 'API Key Needed';
  } else if (connStatus === 'ERROR' || (sym && sym.syncError && connStatus !== 'STALE')) {
    statusDotColor = 'var(--bear)';
    statusDotClass = 'ci-status-dot ci-status-closed';
    statusText = i18n.t('chart_status_error');
  } else if (connStatus === 'STALE') {
    statusDotColor = 'var(--gold)';
    statusDotClass = 'ci-status-dot ci-status-syncing';
    statusText = i18n.t('chart_status_stale') || i18n.t('chart_status_cached');
  } else if (connStatus === 'CLOSED' || (sym && !PriceFormatter.isMarketOpen(Date.now(), sym.symbolCode) && lastCloseMs > 0)) {
    statusDotColor = 'var(--bear)';
    statusDotClass = 'ci-status-dot ci-status-closed';
    statusText = i18n.t('chart_status_market_closed');
  } else if (connStatus === 'CACHED') {
    statusDotColor = 'var(--gold)';
    statusDotClass = 'ci-status-dot ci-status-syncing';
    statusText = i18n.t('chart_status_cached');
  } else if (connStatus === 'LIVE' && PriceFormatter.isMarketOpen(Date.now(), sym ? sym.symbolCode : 'XAUUSD')) {
    statusDotColor = 'var(--bull)';
    statusDotClass = 'ci-status-dot ci-status-live';
    statusText = i18n.t('chart_status_live');
  }

  const statusTooltip = escapeHtml(
    `${statusText} · ${sym ? sym.activeProvider : ''} · ${connStatus} · Fetch: ${fetchTimeStr} · BarClose: ${closeTimeStr}${errNote}`
  );
  const indicatorsLabel = isFa ? 'اندیکاتورها' : 'Indicators';
  const chartNavLabel = isFa ? 'چارت' : 'Chart';
  const forecastNavLabel = isFa ? 'پیش‌بینی' : 'Forecast';
  const strategyNavLabel = isFa ? 'استراتژی' : 'Strategy';
  const performanceNavLabel = isFa ? 'عملکرد' : 'Performance';
  const watchlistNavLabel = isFa ? 'واچ‌لیست' : 'Watchlist';
  const settingsNavLabel = isFa ? 'تنظیمات' : 'Settings';

  const activeCode = sym ? sym.symbolCode : 'SPOTBRENT';
  const openTabsList =
    Array.isArray(state.openTabs) && state.openTabs.length > 0
      ? state.openTabs
      : [
          activeTab || {
            tabId: `tab_${activeCode}_M15`,
            symbolCode: activeCode,
            timeframe: 'M15',
            provider: sym ? sym.activeProvider : 'tvdatafeed',
          },
        ];

  const openTabsHtml = openTabsList
    .map((t) => {
      const isSelected = activeTab ? t.tabId === activeTab.tabId : t.tabId === state.activeTabId;
      const tfLabel = PriceFormatter.displayTimeframeLabel(t.timeframe || 'M15');
      const canClose = openTabsList.length > 1;
      const safeTabId = escapeHtml(t.tabId);
      const safeSym = escapeHtml(t.symbolCode);
      const safeProv = escapeHtml(t.provider || 'tvdatafeed');
      return `
        <div
          class="tv-open-tab-chip ltr-num ${isSelected ? 'active' : ''}"
          data-action="select-tab"
          data-tab-id="${safeTabId}"
          title="${safeSym} · ${tfLabel} (${safeProv})"
        >
          ${renderSymbolBadge(t.symbolCode, 17)}
          <span class="tv-open-tab-sym">${safeSym}</span>
          <span class="tv-open-tab-tf">${tfLabel}</span>
          ${
            canClose
              ? `<button type="button" class="tv-open-tab-close" data-action="close-tab" data-tab-id="${safeTabId}" title="${i18n.t('chart_close_tab')}">✕</button>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  const isForecastView = state.activeWorkspaceView === 'forecast';
  const isSettingsActive = state.activeModal === 'settings';
  const isStrategyActive = state.activeModal === 'strategy-lab';
  const isOverviewActive = !isSettingsActive && !isStrategyActive && Boolean(state.symbolOverviewCode);
  const isWatchlistActive =
    !isSettingsActive &&
    !isStrategyActive &&
    !isOverviewActive &&
    Boolean(state.isSideDrawerOpen);

  const forecastDisabledTitle = isFa ? 'ورود به فضای مستقل پیش‌بینی' : 'Open dedicated Forecast workspace';
  const strategyNavTitle = isFa ? 'شبیه‌ساز آفلاین استراتژی (فاز ۶)' : 'Offline Strategy Simulator (Phase 6)';

  const topWorkspaceNavHtml = `
        <div class="tv-toolbar-group tv-top-nav-group" role="navigation" aria-label="Workspace Navigation">
          <button
            type="button"
            class="tv-tool-btn ${!isOverviewActive && !isSettingsActive && !isStrategyActive && !isForecastView ? 'active' : ''}"
            data-action="set-workspace-view"
            data-view="chart"
            title="${chartNavLabel}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4v16"/><rect x="6" y="8" width="6" height="8" rx="1"/><path d="M17 3v18"/><rect x="14" y="7" width="6" height="9" rx="1"/></svg>
            <span>${chartNavLabel}</span>
          </button>
          <button
            type="button"
            class="tv-tool-btn ${isForecastView ? 'active' : ''}"
            data-action="set-workspace-view"
            data-view="forecast"
            title="${forecastDisabledTitle}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>
            <span>${forecastNavLabel}</span>
          </button>
          <button
            type="button"
            class="tv-tool-btn ${isStrategyActive ? 'active' : ''}"
            data-action="open-modal"
            data-modal="strategy-lab"
            title="${strategyNavTitle}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>
            <span>${strategyNavLabel}</span>
          </button>
          <button
            type="button"
            class="tv-tool-btn ${isOverviewActive ? 'active' : ''}"
            data-action="open-active-symbol-overview"
            title="${i18n.t('symbol_overview_seasonals') || performanceNavLabel}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>
            <span>${performanceNavLabel}</span>
          </button>
          <button
            type="button"
            class="tv-tool-btn ${isWatchlistActive ? 'active' : ''}"
            data-action="toggle-right-panel"
            title="${i18n.t('nav_watchlist') || watchlistNavLabel}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="15" y1="3" x2="15" y2="21"/><line x1="7" y1="8" x2="12" y2="8"/><line x1="7" y1="12" x2="12" y2="12"/><line x1="7" y1="16" x2="12" y2="16"/></svg>
            <span>${watchlistNavLabel}</span>
          </button>
          <button
            type="button"
            class="tv-tool-btn ${isSettingsActive ? 'active' : ''}"
            data-action="open-modal"
            data-modal="settings"
            title="${i18n.t('nav_settings') || settingsNavLabel}"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>${settingsNavLabel}</span>
          </button>
        </div>
  `;

  const leftControlsHtml = isForecastView
    ? `
        <div class="tv-brand">
          <div class="tv-logo">
            <img src="./assets/img/app_icon_32.png" alt="CI" class="tv-brand-logo-img" />
          </div>
        </div>

        <!-- Multi-Tab Chart Bar (Symbol selector at top of screen) -->
        <div class="tv-open-tabs-strip" role="tablist" aria-label="Open Chart Tabs">
          ${openTabsHtml}
          <button
            type="button"
            class="tv-tab-add-btn"
            data-action="focus-watchlist-search"
            title="${isFa ? 'جستجو و باز کردن نماد جدید در تب موازی' : 'Search & open symbol in parallel tab'}"
          >+</button>
        </div>

        <div class="tv-divider"></div>

        <!-- TradingView-style Candle Timeframe Dropdown -->
        ${tfDropdownHtml}

        <span class="tv-ws-header-pill" style="display: none;">${isFa ? 'آزمایشگاه پیش‌بینی و سناریو' : 'Forecast Studio'}</span>
      `
    : `
        <div class="tv-brand">
          <div class="tv-logo">
            <img src="./assets/img/app_icon_32.png" alt="CI" class="tv-brand-logo-img" />
          </div>
        </div>

        <!-- Multi-Tab Chart Bar (1-click switching between open chart tabs + Add/Search button) -->
        <div class="tv-open-tabs-strip" role="tablist" aria-label="Open Chart Tabs">
          ${openTabsHtml}
          <button
            type="button"
            class="tv-tab-add-btn"
            data-action="focus-watchlist-search"
            title="${isFa ? 'جستجو و باز کردن نماد جدید در تب موازی' : 'Search & open symbol in parallel tab'}"
          >+</button>
        </div>

        <div class="tv-divider"></div>

        <!-- TradingView-style Candle Timeframe Dropdown -->
        ${tfDropdownHtml}

        <div class="tv-divider"></div>

        <!-- TradingView-style Chart Style Dropdown (Candles / Line) -->
        ${chartTypeDropdownHtml}

        <div class="tv-divider"></div>

        <!-- Dedicated TradingView Indicators Button (Opens Unified Indicators Modal) -->
        <button
          class="tv-tool-btn ${state.activeModal === 'indicators' ? 'active' : ''}"
          data-action="open-modal"
          data-modal="indicators"
          title="${indicatorsLabel}"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
          <span>${indicatorsLabel}</span>
          ${
            activeIndicatorsCount > 0
              ? `<span class="tv-badge-count ltr-num">${activeIndicatorsCount}</span>`
              : ''
          }
        </button>
      `;

  return `
    <header class="tv-topbar" dir="ltr">
      <div class="tv-topbar-left">
        ${leftControlsHtml}
      </div>

      <div class="tv-topbar-right">
        ${topWorkspaceNavHtml}
        <div class="tv-divider"></div>
        ${
          isForecastView
            ? ''
            : `
        <button
          type="button"
          class="tv-tool-btn tv-mobile-only-btn ${state.mobileSheet === 'tools' ? 'active' : ''}"
          data-action="open-mobile-sheet"
          data-sheet="tools"
          title="${i18n.t('draw_tools_toggle')}"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="20" x2="20" y2="4"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/></svg>
        </button>

        <button
          type="button"
          class="tv-tool-btn tv-mobile-only-btn ${state.mobileSheet === 'indicators' ? 'active' : ''}"
          data-action="open-mobile-sheet"
          data-sheet="indicators"
          title="${indicatorsLabel}"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
        </button>

        <button
          type="button"
          class="tv-tool-btn tv-mobile-only-btn ${state.activeModal === 'object-tree' ? 'active' : ''}"
          data-action="open-modal"
          data-modal="object-tree"
          title="${isFa ? 'درخت اشیاء (Object Tree)' : 'Object Tree'}"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
        </button>
        `
        }

        <span
          class="tv-status-dot-wrap ltr-num"
          style="display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 28px; flex-shrink: 0;"
          title="${statusTooltip}"
          aria-label="${statusTooltip}"
        >
          <span
            class="${statusDotClass}"
            style="--status-color: ${statusDotColor}; width: 9px; height: 9px; border-radius: 50%; display: inline-block; background: ${statusDotColor}; box-shadow: 0 0 6px ${statusDotColor};"
          ></span>
        </span>

        <button class="tv-tool-btn ltr-num" data-action="export-candles-csv" title="${i18n.t('action_export_csv') || 'Export CSV'}">
          CSV
        </button>

        <button class="tv-tool-btn" data-action="take-chart-snapshot" title="${i18n.t('action_take_snapshot')}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        </button>

        <button class="tv-tool-btn" data-action="sync-active-tab" title="${i18n.t('action_sync_now')}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
        </button>

        <button class="tv-tool-btn" data-action="toggle-fullscreen" title="${i18n.t('action_fullscreen')}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
        </button>
      </div>
    </header>
  `;
}

export function renderBottomChartBar(activeTab, i18n) {
  if (!activeTab) return '';
  const ranges = ['1D', '5D', '1W', '1M', '3M', '6M', '9M', 'YTD', '1Y', '5Y', 'All'];
  const rangeButtons = ranges
    .map((rk) => {
      const isAct = activeTab.selectedRangePreset === rk;
      return `<button class="tv-range-btn ltr-num ${isAct ? 'active' : ''}" data-action="set-date-range" data-range="${rk}">${rk}</button>`;
    })
    .join('');

  const isFa = i18n.getCurrentLanguage() === 'fa';
  const isLog = Boolean(activeTab.isLogScale ?? state.chartPreferences.isLogScale);
  const isAuto =
    activeTab.isAutoScaleY !== false &&
    Math.abs(Number(activeTab.priceScaleFactor || 1) - 1) < 0.01 &&
    Math.abs(Number(activeTab.verticalPriceOffset || 0)) < 0.0001;
  const tzMode = state.chartPreferences.timezoneMode === 'LOCAL' ? 'LOCAL' : 'UTC';
  const nowClockStr = PriceFormatter.formatLiveClock(tzMode);

  return `
    <div class="tv-bottom-bar" dir="ltr">
      <div class="tv-bottom-ranges">
        ${rangeButtons}
        <div class="tv-divider"></div>
        <button class="tv-range-btn" data-action="fit-content" title="${i18n.t('chart_fit_content')}">⤢</button>
        <button class="tv-range-btn" data-action="reset-view" title="${i18n.t('chart_reset_view')}">⏭</button>
      </div>

      <div class="tv-bottom-scales">
        <button
          type="button"
          id="tv-live-utc-clock"
          class="tv-scale-btn ltr-num"
          data-action="toggle-timezone-mode"
          title="${isFa ? 'تغییر ساعت بین UTC و ساعت محلی سیستم' : 'Click to toggle between UTC and Local System Time'}"
          style="color: var(--text); font-size: 11px; margin-right: 4px; white-space: nowrap;"
        >
          ${nowClockStr}
        </button>
        <div class="tv-divider"></div>
        <button type="button" class="tv-scale-btn ltr-num ${isLog ? 'active' : ''}" data-action="toggle-log-scale" title="${i18n.t('tv_log_scale')}">
          log
        </button>
        <button type="button" class="tv-scale-btn ltr-num ${isAuto ? 'active' : ''}" data-action="reset-price-scale" title="${i18n.t('chart_auto_scale')}">
          auto
        </button>
      </div>
    </div>
  `;
}

export function renderIndicatorsModal(activeTab, i18n) {
  if (state.activeModal !== 'indicators' || !activeTab) return '';
  const isFa = i18n.getCurrentLanguage() === 'fa';
  const volRatioPct = Math.round((activeTab.volumePaneRatio || 0.22) * 100);
  const pal = getIndicatorColorPalette(state.chartPreferences);

  const renderSectionHeader = (title, subtitle) => `
    <div style="margin-top: 12px; margin-bottom: 4px; padding: 6px 10px; border-inline-start: 3px solid var(--primary); background: var(--primary-soft); border-radius: 0 6px 6px 0;">
      <div style="font-size: 12px; font-weight: 800; color: var(--text-strong); letter-spacing: 0.2px;">
        ${title}
      </div>
      <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
        ${subtitle}
      </div>
    </div>
  `;

  const renderColorDrawer = (indicatorKey, currentColor, label) => {
    if (state.activeColorPickerKey !== indicatorKey) return '';
    const normCur = String(currentColor || '#2962FF').toUpperCase();
    const defCol = String(DEFAULT_INDICATOR_COLORS[indicatorKey] || '#2962FF').toUpperCase();
    const isCustom = normCur !== defCol;
    return `
      <div class="tv-ind-color-drawer" data-ind-drawer="${escapeHtml(indicatorKey)}">
        <div class="tv-ind-color-drawer-head">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="tv-ind-color-dot" style="background-color: ${normCur};"></span>
            <span style="font-size: 11.5px; font-weight: 700; color: var(--text-strong);">${isFa ? 'انتخاب رنگ:' : 'Color:'} ${escapeHtml(label)}</span>
            <span class="ltr-num" style="font-size: 10.5px; color: var(--primary); font-weight: 700;">${normCur}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 4px;">
            ${
              isCustom
                ? `<button type="button" class="btn btn-sm" data-action="reset-single-indicator-color" data-indicator="${escapeHtml(indicatorKey)}" style="font-size: 10px; padding: 2px 6px;">↺ ${isFa ? 'پیش‌فرض' : 'Default'}</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-icon" data-action="toggle-ind-color-picker" data-indicator="${escapeHtml(indicatorKey)}" title="${isFa ? 'بستن' : 'Close'}" style="width: 24px; height: 24px; font-size: 11px;">✕</button>
          </div>
        </div>
        <div class="tv-ind-swatch-grid">
          ${UNIVERSAL_COLOR_PALETTE.map((hex) => {
            const isSel = normCur === hex.toUpperCase();
            return `<button type="button" class="tv-ind-swatch-btn ${isSel ? 'active' : ''}" style="background-color: ${hex};" data-action="pick-indicator-color-swatch" data-indicator="${escapeHtml(indicatorKey)}" data-color="${hex}" title="${hex}" aria-label="${hex}"></button>`;
          }).join('')}
        </div>
        <div class="tv-ind-custom-row">
          <span style="font-size: 11px; color: var(--text-muted);">${isFa ? 'رنگ دلخواه:' : 'Custom:'}</span>
          <input
            type="color"
            class="tv-ind-native-color-input"
            data-action="set-indicator-color"
            data-indicator="${escapeHtml(indicatorKey)}"
            value="${normCur}"
            title="${isFa ? 'انتخاب رنگ دلخواه سیستم' : 'System color picker'}"
          />
          <input
            type="text"
            class="tv-ind-hex-input ltr-num"
            id="ci-ind-hex-${escapeHtml(indicatorKey)}"
            data-indicator="${escapeHtml(indicatorKey)}"
            value="${normCur}"
            maxlength="7"
            placeholder="#2962FF"
            dir="ltr"
          />
          <button
            type="button"
            class="btn btn-sm btn-primary"
            data-action="apply-ind-hex-color"
            data-indicator="${escapeHtml(indicatorKey)}"
            style="font-size: 11px; padding: 3px 9px; height: 28px;"
          >
            ${isFa ? 'اعمال' : 'Apply'}
          </button>
        </div>
      </div>
    `;
  };

  const renderToggleRow = (indicatorKey, color, title, subtitle, isActive, actionName, styleBadge = '──') => {
    const isPickerOpen = state.activeColorPickerKey === indicatorKey;
    return `
    <div class="card-subtle" style="padding: 8px 12px;">
      <div class="row-between" style="gap: 10px;">
        <div style="display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0;">
          <button
            type="button"
            class="tv-ind-color-badge-btn ${isPickerOpen ? 'active' : ''}"
            data-action="toggle-ind-color-picker"
            data-indicator="${escapeHtml(indicatorKey)}"
            title="${isFa ? 'تغییر رنگ ' + title : 'Change color for ' + title}"
          >
            <span class="tv-ind-color-dot" style="background-color: ${color};"></span>
            <span class="tv-ind-badge-tag ltr-num" style="--ind-accent: ${color};">${styleBadge}</span>
          </button>
          <div style="min-width: 0; flex: 1;">
            <div style="font-weight: 700; color: var(--text-strong); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${title}
            </div>
            <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px; line-height: 1.35;">
              ${subtitle}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-sm ${isActive ? 'btn-primary' : ''}"
          data-action="${actionName}"
          style="white-space: nowrap; flex-shrink: 0; min-width: 68px;"
        >
          ${isActive ? (isFa ? 'فعال ✓' : 'Active ✓') : isFa ? 'افزودن' : 'Add'}
        </button>
      </div>
      ${renderColorDrawer(indicatorKey, color, title)}
    </div>
  `;
  };

  const renderColorRow = (indicatorKey, color, title, styleBadge = '──') => {
    const isPickerOpen = state.activeColorPickerKey === indicatorKey;
    return `
    <button
      type="button"
      class="card-subtle row-between"
      data-action="toggle-ind-color-picker"
      data-indicator="${escapeHtml(indicatorKey)}"
      title="${isFa ? 'تغییر رنگ ' + title : 'Change color for ' + title}"
      style="padding: 6px 9px; gap: 6px; cursor: pointer; width: 100%; text-align: start; border: 1px solid ${isPickerOpen ? 'var(--primary)' : 'var(--border)'}; background: ${isPickerOpen ? 'var(--primary-soft)' : 'var(--bg)'};"
    >
      <div style="display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0;">
        <span class="tv-ind-color-dot" style="background-color: ${color};"></span>
        <span class="tv-ind-badge-tag tv-ind-badge-tag-sm ltr-num" style="--ind-accent: ${color};">${styleBadge}</span>
        <span style="font-weight: 700; color: var(--text-strong); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${title}</span>
      </div>
    </button>
  `;
  };

  const renderSubColorSectionDrawer = (subItems) => {
    const match = subItems.find((item) => item.key === state.activeColorPickerKey);
    return match ? renderColorDrawer(match.key, match.color, match.label) : '';
  };

  const activeIndCat = state.activeIndicatorCategory || 'all';
  const indCategories = [
    { key: 'all', label: isFa ? 'همه (All)' : 'All' },
    { key: 'ma', label: isFa ? 'میانگین‌ها (MA)' : 'Moving Averages' },
    { key: 'bands_levels', label: isFa ? 'کانال و سطوح' : 'Bands & Levels' },
    { key: 'trend_smc', label: isFa ? 'روند و SMC' : 'Trend & SMC' },
    { key: 'osc', label: isFa ? 'اسیلاتور و حجم' : 'Oscillators & Vol' },
  ];

  return `
    <div class="modal-backdrop" data-action="close-modal-backdrop">
      <div class="modal-card" style="max-width: 580px; max-height: 86vh; display: flex; flex-direction: column;" dir="${isFa ? 'rtl' : 'ltr'}">
        <div class="tv-modal-header">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; flex: 1;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2.2" style="flex-shrink: 0;"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
            <span style="min-width: 0;">${isFa ? 'اندیکاتورها، رنگ‌بندی مستقل و اسیلاتورها' : 'Indicators, Independent Colors & Oscillators'}</span>
            <span class="badge badge-live" style="font-size: 10px; padding: 2px 7px;">
              ${
                Object.keys(state.chartPreferences.indicatorCustomColors || {}).length > 0
                  ? isFa
                    ? `✓ ${Object.keys(state.chartPreferences.indicatorCustomColors || {}).length} رنگ سفارشی ذخیره‌شده`
                    : `✓ ${Object.keys(state.chartPreferences.indicatorCustomColors || {}).length} Custom Colors Saved`
                  : isFa
                    ? '✓ ذخیره خودکار رنگ‌ها'
                    : '✓ Colors Auto-Saved'
              }
            </span>
          </div>
          <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
            <button type="button" class="btn btn-sm" data-action="reset-indicator-colors" title="${isFa ? 'بازگردانی رنگ اندیکاتورها به حالت پیش‌فرض' : 'Reset indicator colors to default'}" style="font-size: 11px; padding: 3px 8px;">↺ ${isFa ? 'پیش‌فرض رنگ‌ها' : 'Reset Colors'}</button>
            <button class="btn btn-sm btn-icon" data-action="close-modal">✕</button>
          </div>
        </div>

        <div class="chip-group" style="padding: 8px 14px; border-bottom: 1px solid var(--border); flex-wrap: wrap; gap: 6px;">
          ${indCategories
            .map(
              (c) =>
                `<button type="button" class="chip ${activeIndCat === c.key ? 'active' : ''}" data-action="set-indicator-category" data-category="${c.key}">${c.label}</button>`
            )
            .join('')}
        </div>

        <div class="tv-modal-body" style="display: flex; flex-direction: column; gap: 6px; overflow-y: auto; padding-bottom: 14px;">
          ${
            activeIndCat === '__forecast_legacy_removed__'
              ? `
          ${renderSectionHeader(
            isFa ? 'موتور پیش‌بینی ساختاری بومی (Native Structural Forecast · JS)' : 'Native Browser Structural Wave Forecast (JS)',
            isFa
              ? 'استخراج Swingهای واقعی، تحلیل امواج حرکتی/اصلاحی، رژیم نوسان، نقاط برگشت احتمالی و محدوده عدم قطعیت روی مرورگر — بدون PHP exec یا Python'
              : 'Real closed-candle swings, impulse/correction wave geometry, volatility regime, probable turning points & uncertainty bands — 100% in-browser'
          )}
          ${renderToggleRow(
            'structuralForecastPath',
            pal.structuralForecastPath || '#8B5CF6',
            isFa ? 'مسیر پیش‌بینی ساختاری (Structural Path)' : 'Structural Forecast Central Path',
            isFa
              ? 'رسم مسیر مرکزی ساختارمند از آخرین کندل بسته‌شده به همراه نقاط برگشت احتمالی (بدون کندل مصنوعی یا نویز سینوسی)'
              : 'Structured central wave projection anchored on last closed candle with probable reversal nodes (zero synthetic OHLC or sine noise)',
            Boolean(activeTab.showStructuralForecast),
            'toggle-structural-forecast',
            'WAVE'
          )}
          <div class="card-subtle" style="padding: 8px 11px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div class="row-between" style="font-size: 11.5px; margin-bottom: 7px; flex-wrap: wrap; gap: 6px;">
              <span style="color: var(--text-muted);">${isFa ? 'محدوده عدم قطعیت (Uncertainty Band):' : 'Uncertainty Band:'}</span>
              <button
                type="button"
                class="btn btn-sm ${activeTab.showForecastBand !== false ? 'btn-primary' : ''}"
                data-action="toggle-forecast-band"
              >
                ${activeTab.showForecastBand !== false ? (isFa ? 'محدوده عدم قطعیت فعال ✓' : 'Uncertainty Band ON ✓') : isFa ? 'محدوده خاموش' : 'Band OFF'}
              </button>
            </div>
            <div class="row-between" style="font-size: 11.5px; flex-wrap: wrap; gap: 6px;">
              <span style="color: var(--text-muted);">${isFa ? 'افق پیش‌بینی (تعداد کندل آینده — پیش‌فرض ۳۰):' : 'Forecast Horizon (Future Bars — Default 30):'}</span>
              <div class="chip-group ltr-num">
                ${[15, 30, 45, 60]
                  .map((hVal) => {
                    const curH = Number(activeTab.forecastHorizonBars || state.chartPreferences.forecastHorizonBars || 30);
                    return `<button type="button" class="chip ${curH === hVal ? 'active' : ''}" data-action="set-forecast-horizon" data-horizon="${hVal}">${hVal}</button>`;
                  })
                  .join('')}
              </div>
            </div>
          </div>
          <div class="card-subtle" style="padding: 8px 11px; opacity: 0.68; border-style: dashed;">
            <div class="row-between" style="gap: 8px; flex-wrap: wrap;">
              <div>
                <div style="font-size: 12px; font-weight: 700; color: var(--text-muted);">
                  ${isFa ? 'Chronos-2 (amazon/chronos-2) — موتور مستقل غیرفعال' : 'Chronos-2 (amazon/chronos-2) — Inactive Preserved Engine'}
                </div>
                <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                  ${isFa ? 'به‌علت غیرفعال بودن exec/Python روی هاست اشتراکی، این موتور در حالت رزرو و غیرفعال نگهداری شده است.' : 'Preserved inactive for future architecture (requires Python/PyTorch host).'}
                </div>
              </div>
              <button type="button" class="btn btn-sm" disabled aria-disabled="true" style="cursor: not-allowed;">
                ${isFa ? 'غیرفعال' : 'Disabled'}
              </button>
            </div>
          </div>
          `
              : ''
          }
          ${
            activeIndCat === 'all' || activeIndCat === 'ma'
              ? `
          ${renderSectionHeader(
            isFa ? '۱. میانگین‌های متحرک (Moving Averages)' : '1. Moving Averages',
            isFa ? 'طیف آبی‌های متمایز و هماهنگ — روی دایره رنگ برای تغییر رنگ هر میانگین کلیک کنید' : 'Distinct graduated blue spectrum — click color dot to customize each MA'
          )}
          ${renderToggleRow('sma20', pal.sma20, 'SMA 20', isFa ? 'میانگین متحرک ساده ۲۰ دوره‌ای (روشن — کوتاه‌مدت)' : '20-Period Simple Moving Average (Light Sky)', activeTab.showSma20, 'toggle-sma20', '──')}
          ${renderToggleRow('sma50', pal.sma50, 'SMA 50', isFa ? 'میانگین متحرک ساده ۵۰ دوره‌ای (میانی — میان‌مدت)' : '50-Period Simple Moving Average (Royal Blue)', activeTab.showSma50, 'toggle-sma50', '──')}
          ${renderToggleRow('sma200', pal.sma200, 'SMA 200', isFa ? 'میانگین متحرک ساده ۲۰۰ دوره‌ای (سرمه‌ای بولد — روند کلان)' : '200-Period Institutional Simple Moving Average (Deep Bold)', activeTab.showSma200, 'toggle-sma200', '━━')}
          ${renderToggleRow('ema20', pal.ema20, 'EMA 20', isFa ? 'میانگین متحرک نمایی سریع ۲۰ دوره‌ای (فیروزه‌ای زنده)' : '20-Period Fast Exponential Moving Average (Cyan)', activeTab.showEma20, 'toggle-ema20', '──')}
          ${renderToggleRow('ema50', pal.ema50, 'EMA 50', isFa ? 'میانگین متحرک نمایی ۵۰ دوره‌ای (آبی شفاف)' : '50-Period Exponential Moving Average (Electric Blue)', activeTab.showEma50, 'toggle-ema50', '──')}
          ${renderToggleRow('ema200', pal.ema200, 'EMA 200', isFa ? 'میانگین متحرک نمایی ۲۰۰ دوره‌ای (نیلی بولد — روند بلندمدت)' : '200-Period Institutional Exponential Moving Average (Indigo)', activeTab.showEma200, 'toggle-ema200', '━━')}
          ${renderToggleRow('mtfEma', pal.mtfEma, 'MTF EMA (20)', isFa ? 'میانگین نمایی تایم‌فریم بالاتر (خط‌چین پله‌ای بدون نشت آینده)' : 'Higher-Timeframe closed-bar EMA 20 step overlay (Dashed)', activeTab.showMtfEma, 'toggle-mtf-ema', '╌╌')}
          `
              : ''
          }

          ${
            activeIndCat === 'all' || activeIndCat === 'bands_levels'
              ? `
          ${renderSectionHeader(
            isFa ? '۲. کانال‌ها و باندهای نوسان (Volatility Bands & Channels)' : '2. Volatility Bands & Channels',
            isFa ? 'باندهای بولینگر، کلتنر و دونچیان با رنگ‌های گرم و مستقل' : 'Bollinger Bands, Keltner & Donchian with customizable colors'
          )}
          ${renderToggleRow('bollinger', pal.bollinger, `Bollinger Bands (${state.chartPreferences.bollingerPeriod || 20}, ${state.chartPreferences.bollingerStdDev || 2})`, isFa ? 'کانال نوسان بولینگر با قابلیت تنظیم دوره (Period) و انحراف معیار (StdDev)' : 'Configurable Bollinger volatility channel (Period & StdDev)', activeTab.showBollinger, 'toggle-bollinger', '≈≈')}
          <div class="card-subtle" style="padding: 7px 11px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div class="row-between" style="font-size: 11.5px; margin-bottom: 5px; flex-wrap: wrap; gap: 6px;">
              <span style="color: var(--text-muted);">${isFa ? 'دوره باند بولینگر (Period):' : 'Bollinger Period:'}</span>
              <div class="chip-group ltr-num">
                ${[10, 14, 20, 30, 50]
                  .map(
                    (pVal) =>
                      `<button type="button" class="chip ${Number(state.chartPreferences.bollingerPeriod || 20) === pVal ? 'active' : ''}" data-action="set-bb-period" data-period="${pVal}">${pVal}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="row-between" style="font-size: 11.5px; flex-wrap: wrap; gap: 6px;">
              <span style="color: var(--text-muted);">${isFa ? 'ضریب انحراف معیار (StdDev):' : 'Bollinger StdDev:'}</span>
              <div class="chip-group ltr-num">
                ${[1.5, 2.0, 2.5, 3.0]
                  .map(
                    (sdVal) =>
                      `<button type="button" class="chip ${Math.abs(Number(state.chartPreferences.bollingerStdDev || 2.0) - sdVal) < 0.05 ? 'active' : ''}" data-action="set-bb-stddev" data-stddev="${sdVal}">${sdVal}σ</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
          ${renderToggleRow('keltner', pal.keltner, 'Keltner Channels (20, 10, 2.0)', isFa ? 'کانال کلتنر بر پایه EMA 20 و ۲ برابر ATR 10' : 'EMA 20 basis ± 2.0× Wilder ATR 10 channel', activeTab.showKeltner, 'toggle-keltner', '≈≈')}
          ${renderToggleRow('donchian', pal.donchian, 'Donchian Channels (20)', isFa ? 'کانال شکست دونچیان ۲۰ دوره‌ای (سقف/کف/میانه)' : '20-Period Highest High / Lowest Low breakout channel', activeTab.showDonchian, 'toggle-donchian', '══')}

          ${renderSectionHeader(
            isFa ? '۳. سطوح کلیدی، پیوت و پروفایل حجم (Levels, Pivots & VRVP)' : '3. Key Levels, Pivots & Volume Profile',
            isFa ? 'تگ‌های راست‌چین ضدتداخل با رنگ‌های متمایز' : 'Right-docked non-overlapping level tags with customizable colors'
          )}
          ${renderToggleRow('vwap', pal.vwap, 'Session VWAP', isFa ? 'میانگین قیمت وزنی حجم (خط‌چین طلایی تراز سشن روزانه UTC)' : 'Session-Anchored Volume Weighted Average Price', activeTab.showVwap, 'toggle-vwap', '╌╌')}
          ${renderToggleRow('pivotPoints', pal.pivotP, 'Pivot Points (Standard / Fibonacci / Camarilla / Woodie)', isFa ? 'سطوح پیوت چندحالته (P, R1..R4, S1..S4) با برچسب‌های ضدتداخل' : 'Multi-variant Pivot Points (P, R1..R4, S1..S4) with collision-free right-edge badges', activeTab.showPivotPoints, 'toggle-pivot-points', 'P/R/S')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div class="row-between" style="font-size: 11.5px; flex-wrap: wrap; gap: 6px;">
              <span style="color: var(--text-muted);">${isFa ? 'نوع پیوت (Pivot Variant):' : 'Pivot Method:'}</span>
              <div class="chip-group ltr-num">
                ${['STANDARD', 'FIBONACCI', 'CAMARILLA', 'WOODIE']
                  .map((v) => {
                    const activeVar = String(activeTab.pivotType || state.chartPreferences.pivotType || 'STANDARD').toUpperCase();
                    const lbl = v === 'STANDARD' ? 'Standard' : v === 'FIBONACCI' ? 'Fibonacci' : v === 'CAMARILLA' ? 'Camarilla' : 'Woodie';
                    return `<button type="button" class="chip ${activeVar === v ? 'active' : ''}" data-action="set-pivot-type" data-pivot-type="${v}">${lbl}</button>`;
                  })
                  .join('')}
              </div>
            </div>
          </div>
          ${renderToggleRow('srZones', '#10B981', isFa ? 'نواحی حمایت و مقاومت (S/R Zones — ≥۲ برخورد)' : 'Support & Resistance Zones (≥2 Touches)', isFa ? 'خوشه‌بندی سوئینگ‌های علّی با ردشدگی شدو و وضعیت فعال/شکست/ریتست' : 'Causal swing clusters with wick rejections & Active/Broken/Retested status', activeTab.showSrZones, 'toggle-sr-zones', 'S/R')}
          ${renderToggleRow('volumeProfile', pal.vrvpPoc, 'Volume Profile (VRVP — POC / VAH / VAL)', isFa ? 'پروفایل حجم محدوده با هیستوگرام فیروزه‌ای و خط POC' : 'Visible Range Volume Profile histogram with Point of Control & 70% Value Area', activeTab.showVolumeProfile, 'toggle-volume-profile', '▋POC')}
          `
              : ''
          }

          ${
            activeIndCat === 'all' || activeIndCat === 'trend_smc'
              ? `
          ${renderSectionHeader(
            isFa ? '۴. سیستم‌های روند، ابر و مکدی (Trend, Cloud & Momentum)' : '4. Trend Systems, Cloud & Momentum',
            isFa ? 'رنگ‌بندی جذاب و قابل تغییر برای سوپرترند، پارابولیک سار و ایچیموکو' : 'Distinct styling for Supertrend, Parabolic SAR, Ichimoku & Overlay MACD'
          )}
          ${renderToggleRow('supertrend', pal.supertrend, 'Supertrend (10, 3)', isFa ? 'خط روند هوشمند سوپرترند (سبز زمردی)' : 'Dynamic ATR Supertrend trailing stop (Emerald Green)', activeTab.showSupertrend, 'toggle-supertrend', '━━')}
          ${renderToggleRow('psar', pal.psar, 'Parabolic SAR (0.02, 0.20)', isFa ? 'نقاط چرخش و تعقیب روند پارابولیک سار (بنفش)' : 'Wilder Parabolic Stop and Reverse dots (Purple)', activeTab.showPsar, 'toggle-psar', '•••')}
          ${renderToggleRow('ichimoku', pal.ichimoku, 'Ichimoku Cloud (9, 26, 52, 26)', isFa ? 'ابر ایچیموکو با تنکانسن، کیجونسن و ابر سنکو' : 'Tenkan, Kijun, Senkou Span A/B cloud & Chikou Span', activeTab.showIchimoku, 'toggle-ichimoku', '☁')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="font-size: 11.5px; font-weight: 700; color: var(--text-strong); margin-bottom: 6px;">${isFa ? 'رنگ‌بندی مجزای اجزای ایچیموکو:' : 'Ichimoku Component Colors:'}</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('ichimokuTenkan', pal.ichimokuTenkan, 'Tenkan-sen (تنکان‌سن)', 'TEN')}
              ${renderColorRow('ichimokuKijun', pal.ichimokuKijun, 'Kijun-sen (کیجون‌سن)', 'KIJ')}
              ${renderColorRow('ichimokuCloud', pal.ichimokuCloud, 'Cloud Span A/B (ابر)', 'CLOUD')}
              ${renderColorRow('ichimokuChikou', pal.ichimokuChikou, 'Chikou Span (چیکو)', 'CHK')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'ichimokuTenkan', color: pal.ichimokuTenkan, label: 'Tenkan-sen' },
              { key: 'ichimokuKijun', color: pal.ichimokuKijun, label: 'Kijun-sen' },
              { key: 'ichimokuCloud', color: pal.ichimokuCloud, label: 'Cloud Span A/B' },
              { key: 'ichimokuChikou', color: pal.ichimokuChikou, label: 'Chikou Span' },
            ])}
          </div>
          ${renderToggleRow('overlayMacd', pal.overlayMacd, isFa ? 'MACD Classic (روی چارت اصلی — Overlay)' : 'MACD Classic (Main Chart Overlay)', isFa ? 'مکدی کلاسیک (۱۲، ۲۶، ۹) مستقیماً روی چارت قیمت' : 'Render Classic MACD directly overlaid on the main price canvas', activeTab.showOverlayMacd, 'toggle-overlay-macd', '∿')}

          ${renderSectionHeader(
            isFa ? '۵. ساختار بازار و سشن‌ها (SMC & Session Killzones)' : '5. Smart Money Concepts (SMC) & Killzones',
            isFa ? 'تشخیص شکست ساختار BOS، گپ نقدینگی FVG و سشن‌های لندن/نیویورک' : 'Market Structure Breaks, Fair Value Gaps & UTC Session Killzones'
          )}
          ${renderToggleRow('smcStructure', pal.smcStructure, 'BOS / CHoCH & EQH / EQL', isFa ? 'تشخیص خودکار شکست ساختار و نقدینگی سقف/کف برابر' : 'Auto Market Structure Breaks (BOS/CHoCH) & Equal Highs/Lows liquidity pools', activeTab.showSmcStructure, 'toggle-smc-structure', 'BOS')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="font-size: 11.5px; font-weight: 700; color: var(--text-strong); margin-bottom: 6px;">${isFa ? 'رنگ‌بندی مجزای مؤلفه‌های BOS / CHoCH / EQH / EQL:' : 'Distinct SMC Component Colors:'}</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('smcBullBos', pal.smcBullBos, isFa ? 'شکست صعودی (Bullish BOS)' : 'Bullish BOS', 'BOS↑')}
              ${renderColorRow('smcBearBos', pal.smcBearBos, isFa ? 'شکست نزولی (Bearish BOS)' : 'Bearish BOS', 'BOS↓')}
              ${renderColorRow('smcBullChoch', pal.smcBullChoch, isFa ? 'تغییر کاراکتر صعودی' : 'Bullish CHoCH', 'CHO↑')}
              ${renderColorRow('smcBearChoch', pal.smcBearChoch, isFa ? 'تغییر کاراکتر نزولی' : 'Bearish CHoCH', 'CHO↓')}
              ${renderColorRow('smcEqh', pal.smcEqh, 'Equal Highs (EQH)', 'EQH')}
              ${renderColorRow('smcEql', pal.smcEql, 'Equal Lows (EQL)', 'EQL')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'smcBullBos', color: pal.smcBullBos, label: isFa ? 'شکست صعودی (Bullish BOS)' : 'Bullish BOS' },
              { key: 'smcBearBos', color: pal.smcBearBos, label: isFa ? 'شکست نزولی (Bearish BOS)' : 'Bearish BOS' },
              { key: 'smcBullChoch', color: pal.smcBullChoch, label: isFa ? 'تغییر کاراکتر صعودی' : 'Bullish CHoCH' },
              { key: 'smcBearChoch', color: pal.smcBearChoch, label: isFa ? 'تغییر کاراکتر نزولی' : 'Bearish CHoCH' },
              { key: 'smcEqh', color: pal.smcEqh, label: 'Equal Highs (EQH)' },
              { key: 'smcEql', color: pal.smcEql, label: 'Equal Lows (EQL)' },
            ])}
          </div>
          ${renderToggleRow(
            'msbOb',
            pal.msbOb,
            'MSB & OB Probability Toolkit [LuxAlgo]',
            isFa
              ? 'شکست ساختار با فیلتر آماری Momentum Z-Score، امتیازدهی خودکار Order Block (های‌پرابابیلیتی ≥ ۸۰٪)، داشبورد Reliability و محدوده سشن‌های لندن/نیویورک/توکیو/سیدنی'
              : 'Momentum Z-Score filtered Market Structure Breaks, scored Order Blocks (HP-OB ≥ 80%), Reliability HUD & London/NY/Tokyo/Sydney session ranges',
            activeTab.showMsbOb,
            'toggle-msb-ob',
            'HP-OB'
          )}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px;">
              <span style="font-size: 11px; font-weight: 700; color: var(--text-strong);">${isFa ? 'فیلتر مومنتوم Z-Score:' : 'Momentum Z-Score Gate:'}</span>
              <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                ${[0.5, 1.0, 1.5]
                  .map((zv) => {
                    const curZ = Number(activeTab.msbZScoreThreshold ?? state.chartPreferences.msbZScoreThreshold ?? 0.5);
                    const isSel = Math.abs(curZ - zv) < 0.05;
                    return `<button type="button" class="btn-chip ${isSel ? 'active' : ''}" data-action="set-msb-zscore" data-msb-zscore="${zv}" style="padding: 2px 8px; font-size: 10.5px;">Z ≥ ${zv.toFixed(1)}</button>`;
                  })
                  .join('')}
                <button type="button" class="btn-chip ${activeTab.msbShowSessions !== false ? 'active' : ''}" data-action="toggle-msb-sessions" style="padding: 2px 8px; font-size: 10.5px;">${isFa ? 'سشن‌ها (LDN/NY/TKY/SYD)' : 'Sessions (LDN/NY/TKY/SYD)'}</button>
                <button type="button" class="btn-chip ${activeTab.msbShowDashboard !== false ? 'active' : ''}" data-action="toggle-msb-dashboard" style="padding: 2px 8px; font-size: 10.5px;">${isFa ? 'داشبورد HUD' : 'HUD Dashboard'}</button>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('msbObBull', pal.msbObBull, isFa ? 'MSB / OB صعودی' : 'Bullish MSB / OB', 'OB↑')}
              ${renderColorRow('msbObBear', pal.msbObBear, isFa ? 'MSB / OB نزولی' : 'Bearish MSB / OB', 'OB↓')}
              ${renderColorRow('msbHpOb', pal.msbHpOb, isFa ? 'HP-OB (≥ ۸۰٪)' : 'High-Prob OB (≥80%)', 'HP')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'msbObBull', color: pal.msbObBull, label: isFa ? 'MSB / OB صعودی' : 'Bullish MSB / OB' },
              { key: 'msbObBear', color: pal.msbObBear, label: isFa ? 'MSB / OB نزولی' : 'Bearish MSB / OB' },
              { key: 'msbHpOb', color: pal.msbHpOb, label: isFa ? 'HP-OB (≥ ۸۰٪)' : 'High-Prob OB (≥80%)' },
            ])}
          </div>
          ${renderToggleRow('fvg', pal.fvg, 'Fair Value Gaps (FVG / Imbalance)', isFa ? 'باکس گپ‌های ارزش منصفانه صعودی و نزولی تسویه‌نشده' : 'Highlight unmitigated 3-candle Bullish & Bearish Fair Value Gaps', activeTab.showFvg, 'toggle-fvg', '▭FVG')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="font-size: 11.5px; font-weight: 700; color: var(--text-strong); margin-bottom: 6px;">${isFa ? 'رنگ‌بندی مجزای باکس‌های FVG صعودی و نزولی:' : 'FVG Component Colors:'}</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('fvgBull', pal.fvgBull, isFa ? 'FVG صعودی (Bullish)' : 'Bullish FVG', 'FVG↑')}
              ${renderColorRow('fvgBear', pal.fvgBear, isFa ? 'FVG نزولی (Bearish)' : 'Bearish FVG', 'FVG↓')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'fvgBull', color: pal.fvgBull, label: isFa ? 'FVG صعودی (Bullish)' : 'Bullish FVG' },
              { key: 'fvgBear', color: pal.fvgBear, label: isFa ? 'FVG نزولی (Bearish)' : 'Bearish FVG' },
            ])}
          </div>
          ${renderToggleRow('candlePatterns', '#F59E0B', isFa ? 'الگوهای کندلی قطعی (Candlestick Patterns)' : 'Candlestick Patterns (Price Action)', isFa ? 'تشخیص قطعی Hammer، Shooting Star، Engulfing، Pin Bar و Doji روی کندل واقعی' : 'Deterministic Hammer, Shooting Star, Engulfing, Pin Bar & Doji markers anchored to real candles', activeTab.showCandlePatterns, 'toggle-candle-patterns', '▲▼')}
          ${renderToggleRow('killzones', pal.killzones, isFa ? 'Trading Killzones (Asia / London / NY)' : 'Session Killzones (Asia / London / NY Overlap)', isFa ? 'نوارهای زمانی سشن‌های آسیا، لندن، نیویورک و همپوشانی (UTC)' : 'UTC session background bands (Asia 00-09, London 07-16, NY 13-22)', activeTab.showKillzones, 'toggle-killzones', '▒▒')}
          `
              : ''
          }

          ${
            activeIndCat === 'all' || activeIndCat === 'osc'
              ? `
          ${renderSectionHeader(
            isFa ? '۶. پنل‌های پایینی همگام (Multi-Pane Sub-Charts)' : '6. Synchronized Sub-Pane Oscillators',
            isFa ? 'هر اسیلاتور دارای رنگ اختصاصی و قابل تغییر است' : 'Each oscillator has its own customizable distinct color'
          )}
          ${renderToggleRow('rsi14', pal.rsi14, 'RSI (14)', isFa ? 'شاخص قدرت نسبی ۱۴ دوره‌ای با سطوح اشباع ۳۰ و ۷۰' : '14-Period Wilder Relative Strength Index with 30/70 levels', activeTab.showRsi14, 'toggle-rsi14', 'RSI')}
          ${renderToggleRow('macd', pal.macd, 'MACD (12, 26, 9)', isFa ? 'خطوط مکدی، سیگنال و هیستوگرام مومنتوم در پنل پایین' : 'MACD Line, Signal Line, and Momentum Histogram sub-pane', activeTab.showMacd, 'toggle-macd', 'MACD')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="font-size: 11.5px; font-weight: 700; color: var(--text-strong); margin-bottom: 6px;">${isFa ? 'رنگ‌بندی مجزای اجزای MACD:' : 'MACD Component Colors:'}</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('macdLine', pal.macdLine, 'MACD Line', 'MACD')}
              ${renderColorRow('macdSignal', pal.macdSignal, 'Signal Line', 'SIG')}
              ${renderColorRow('macdHistBull', pal.macdHistBull, 'Histogram Bull (+)', 'HIST+')}
              ${renderColorRow('macdHistBear', pal.macdHistBear, 'Histogram Bear (-)', 'HIST-')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'macdLine', color: pal.macdLine, label: 'MACD Line' },
              { key: 'macdSignal', color: pal.macdSignal, label: 'Signal Line' },
              { key: 'macdHistBull', color: pal.macdHistBull, label: 'Histogram Bull (+)' },
              { key: 'macdHistBear', color: pal.macdHistBear, label: 'Histogram Bear (-)' },
            ])}
          </div>
          ${renderToggleRow('atr14', pal.atr14, 'ATR (14)', isFa ? 'میانگین دامنه نوسان واقعی ۱۴ دوره‌ای در پنل مجزای پایین' : '14-Period Wilder Average True Range volatility sub-pane', activeTab.showAtr14, 'toggle-atr14', 'ATR')}
          ${renderToggleRow('adx14', pal.adx14, 'ADX / DMI (14)', isFa ? 'شاخص قدرت روند و جهت حرکتی (+DI / -DI / ADX) با خط مرجع ۲۵' : 'Directional Movement Index (+DI / -DI) & ADX trend strength (Ref 25)', activeTab.showAdx14, 'toggle-adx14', 'ADX')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="font-size: 11.5px; font-weight: 700; color: var(--text-strong); margin-bottom: 6px;">${isFa ? 'رنگ‌بندی مجزای اجزای ADX / DMI:' : 'ADX / DMI Component Colors:'}</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('adxLine', pal.adxLine, 'ADX Line', 'ADX')}
              ${renderColorRow('plusDi', pal.plusDi, '+DI Line', '+DI')}
              ${renderColorRow('minusDi', pal.minusDi, '-DI Line', '-DI')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'adxLine', color: pal.adxLine, label: 'ADX Line' },
              { key: 'plusDi', color: pal.plusDi, label: '+DI Line' },
              { key: 'minusDi', color: pal.minusDi, label: '-DI Line' },
            ])}
          </div>
          ${renderToggleRow('stoch14', pal.stoch14, 'Stochastic (14, 3, 3)', isFa ? 'اسیلاتور استوکاستیک کند (%K / %D) با سطوح اشباع ۲۰ و ۸۰' : 'Slow Stochastic Oscillator (%K / %D) with 20/80 thresholds', activeTab.showStoch14, 'toggle-stoch14', '%K%D')}
          <div class="card-subtle" style="padding: 8px 10px; margin-top: -3px; border-top: 1px dashed var(--border);">
            <div style="font-size: 11.5px; font-weight: 700; color: var(--text-strong); margin-bottom: 6px;">${isFa ? 'رنگ‌بندی مجزای اجزای Stochastic:' : 'Stochastic Component Colors:'}</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px;">
              ${renderColorRow('stochK', pal.stochK, '%K Line', '%K')}
              ${renderColorRow('stochD', pal.stochD, '%D Line', '%D')}
            </div>
            ${renderSubColorSectionDrawer([
              { key: 'stochK', color: pal.stochK, label: '%K Line' },
              { key: 'stochD', color: pal.stochD, label: '%D Line' },
            ])}
          </div>
          ${renderToggleRow('cci20', pal.cci20, 'CCI (20)', isFa ? 'شاخص کانال کالا ۲۰ دوره‌ای با سطوح -۱۰۰ و +۱۰۰' : 'Commodity Channel Index (20) with ±100 bands', activeTab.showCci20, 'toggle-cci20', 'CCI')}
          ${renderToggleRow('willr14', pal.willr14, 'Williams %R (14)', isFa ? 'شاخص ویلیامز درصد آر (-۱۰۰ تا ۰) با سطوح -۲۰ و -۸۰' : 'Williams Percent Range (-100 to 0) with -20 / -80 bands', activeTab.showWillR14, 'toggle-willr14', '%R')}
          ${renderToggleRow('obv', pal.obv, 'OBV', isFa ? 'حجم تعادلی تجمعی (On-Balance Volume)' : 'On-Balance Volume cumulative flow', activeTab.showObv, 'toggle-obv', 'OBV')}
          ${renderToggleRow('cmf20', pal.cmf20, 'CMF (20)', isFa ? 'جریان نقدینگی چایکین ۲۰ دوره‌ای (-۱ تا +۱)' : 'Chaikin Money Flow (20) accumulation/distribution oscillator', activeTab.showCmf20, 'toggle-cmf20', 'CMF')}
          ${renderToggleRow('roc12', pal.roc12, 'ROC (12)', isFa ? 'نرخ تغییر قیمت ۱۲ دوره‌ای حول محور صفر' : '12-Period Price Rate of Change (%) around 0.0', activeTab.showRoc12, 'toggle-roc12', 'ROC')}

          <!-- Volume Pane & Height Control -->
          <div class="card-subtle" style="padding: 8px 11px;">
            <div class="row-between">
              <div>
                <div style="font-weight: 700; color: var(--text-strong); font-size: 12.5px;">
                  <span style="display: inline-block; width: 9px; height: 9px; border-radius: 2px; background: #26A69A; margin-inline-end: 6px;"></span>
                  Volume (${i18n.t('chart_volume_toggle')})
                </div>
                <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                  ${isFa ? 'نمایش هیستوگرام حجم معاملات در پنل مجزای پایین چارت' : 'Render transaction volume bars in dedicated bottom sub-pane'}
                </div>
              </div>
              <button
                class="btn btn-sm ${activeTab.showVolume !== false ? 'btn-primary' : ''}"
                data-action="toggle-volume"
              >
                ${activeTab.showVolume !== false ? (isFa ? 'فعال ✓' : 'Active ✓') : isFa ? 'افزودن' : 'Add'}
              </button>
            </div>

            ${
              activeTab.showVolume !== false
                ? `
              <div class="row-between" style="margin-top: 8px; padding-top: 6px; border-top: 1px solid var(--border); font-size: 11.5px;">
                <span style="color: var(--text-muted);">${isFa ? 'نسبت ارتفاع پنل حجم:' : 'Volume Pane Height:'}</span>
                <div class="chip-group ltr-num">
                  <button class="chip ${volRatioPct <= 18 ? 'active' : ''}" data-action="set-volume-height" data-ratio="0.16">16%</button>
                  <button class="chip ${volRatioPct > 18 && volRatioPct <= 25 ? 'active' : ''}" data-action="set-volume-height" data-ratio="0.22">22%</button>
                  <button class="chip ${volRatioPct > 25 ? 'active' : ''}" data-action="set-volume-height" data-ratio="0.30">30%</button>
                </div>
              </div>
            `
                : ''
            }
          </div>
          `
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

export const renderSubToolbar = renderBottomChartBar;

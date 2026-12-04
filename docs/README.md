# CHART Documentation Hub

> **Unified Index & Single Source of Truth (`docs/`)**  
> کل مستندات پروژه به‌صورت موضوعی در ۴ پوشه استاندارد دسته‌بندی شده‌اند تا پیگیری نیازمندی‌ها، معماری، خطاهای باز و نقشه راه توسعه بدون تکرار یا ابهام انجام شود.

> **Product direction:** The primary CHART product mission is governed by [CHART_INTELLIGENCE_MASTER_SPEC.md](./01-product/CHART_INTELLIGENCE_MASTER_SPEC.md): reliable technical analysis and chart rendering first; forecasting/AI models are optional, replaceable consumers of the deterministic analysis core. The implementation sequence is defined in [TECHNICAL_ANALYSIS_CORE_IMPLEMENTATION_PLAN_V1.md](./02-architecture/TECHNICAL_ANALYSIS_CORE_IMPLEMENTATION_PLAN_V1.md). Forecast-specific documents remain scoped to the optional forecasting subsystem and do not override the primary product mission.

> **Live State Snapshot (Authoritative for AI & Developers — `v1.47.41`, 2026-12-03):**
> - **Live Web Production Runtime (`host_subdomain/` → `https://chart.manico.es`):** 100% browser-native JavaScript **Unified Forecast Studio** (12 panels, **Phase P0 centralized 4-step Decision Layer (`decisionLayer.js`)**, **Simple vs Research UX modes**, **Phase P1 Causal Market Context Engine (`marketContextEngine.js`) & 7-Dimensional Path Quality Vector**, **Phase P3 Controlled Forecast → Strategy Bridge (`forecastStrategyBridge.js`) & Purged Walk-Forward + Final Untouched Holdout Backtester**, 5-state Data Readiness contract, Model Governance with `Research-only / Experimental` isolation, `AUTO (OOS Best)` + `AUTO_RELATIVE_PROVISIONAL`, **`Causal Historical Analogs Rev 2.3`**, **`Structural JS Rev 2.3`**, and **`SMC Prediction Engine Rev 2.3`** — all three on the unified `0.0000` Horizon Prefix-Invariance & Hybrid Two-Cluster MTF standard — plus 10 native JS registry models, `Calibrated Ensemble`, `Quantile Fan / Hybrid / Quantile Bars`, `Coordinated MTF`, `Compare Overlays`, `Replay`, live on-chart forecast persistence with realized candle-by-candle hit/miss comparison & **`Refresh (Keep Previous)`** pinned comparison paths, duplicate-guarded `ForecastLedger` with **Bidirectional Cloud Sync (`api/v1/forecast_ledger_sync.php` + MariaDB `005_phase4_forecast_ledger_sync.sql`)**, **one-click Ledger-to-Chart Historical Replay (`view-ledger-entry-on-chart`)**, 7D Path Quality evaluation & simplified `موفق/ناموفق/در انتظار` results, explicit **Compare Selected Models** & Multi-Model Batch `Best Performer` comparison, History Filters, and Visual Replay Overlay `#forecast-ledger-overlay-canvas`). Legacy Forecast Studio UI was **permanently removed** in `v1.47.38`.
> - **Owner-Confirmed Preferred Browser Models (All Rev 2.3):** `Causal Historical Analogs` (`empiricalAnalogEngine.js` v2.3.0), `Structural JS` (`structuralForecastEngine.js` v2.3.0), and `SMC Prediction Engine` (`smcPredictionEngine.js` v2.3.0).
> - **Shelved / Inactive (`Python` & `Chronos-2`):** Shared cPanel hosting blocks `PHP exec()` and Python execution. `host_subdomain/api/v1/chronos2_forecast.php`, `host_subdomain/scripts/chronos2_worker.py`, and `.github/workflows/chronos2-manual-forecast.yml` are **NOT wired to the live UI** and are preserved (`Shelved`) until a dedicated Python server is provisioned.
> - **Repository Hygiene (`2026-11-21`):** Obsolete `/archive/`, unused `public/assets/aistudio/`, and 11 superseded/duplicate docs were permanently removed (full external owner backup taken).
> - **Technical Analysis & Indicators (Web + Android Parity):** Deterministic `TechnicalAnalysisCore` (`ta-core/1.1`), full MAs/Bands/Oscillators/SMC (`BOS/CHoCH/EQH/EQL/FVG/VRVP/Killzones`), and **Market Structure Break & OB Probability Toolkit [LuxAlgo]** (`MSB-OB-TOOLKIT`: Momentum Z-Score gated MSBs, 0–99% scored Order Blocks, distinct gold-accented `HP-OB ≥ 80%` zones, Reliability/Active HP-OB Mini-Dashboard HUD, and intraday Sydney/Tokyo/London/New York session ranges synced across Web and Android).
> - **Mandatory Invariants:** Unified `?v=1.47.41` across all 34 JS modules + `index.html` (`ARCH-02`), zero bare `localStorage.setItem` calls (`STORAGE-QUOTA-01` → use `safeLocalStorageSet()`), `npm test` = **72/72 passing**, Android unit tests = **36/36 passing**.

---

## Directory Structure (`docs/`)

| Category | File | Purpose & Scope |
|---|---|---|
| **01 — Product & Research** | [CHART_INTELLIGENCE_MASTER_SPEC.md](./01-product/CHART_INTELLIGENCE_MASTER_SPEC.md) | Primary CHART-wide product and engineering reference. For Forecast product direction, the independent `FORECAST_PRODUCT_FOUNDATION_V1.md` takes precedence. |
| | [FORECAST_PRODUCT_FOUNDATION_V1.md](./01-product/FORECAST_PRODUCT_FOUNDATION_V1.md) | **Product Foundation (v1.3.0)**: Authoritative Forecast mission, structured path/OHLC requirements, multi-timeframe consistency (§6), model comparison, snapshots and evaluation direction |
| | [FORECAST_SYSTEM_SPEC_V1.md](./01-product/FORECAST_SYSTEM_SPEC_V1.md) | **System Specification (v1.1.0)**: Model-independent system responsibilities, lifecycle, chart display, comparison, live/replay workflows, provenance & gates |
| | [FORECAST_MODEL_INTAKE_AND_COMPARISON_V1.md](./01-product/FORECAST_MODEL_INTAKE_AND_COMPARISON_V1.md) | **Model Intake Framework (v1.0.5)**: Evidence-based screening protocol; live Web runtime uses 10 native JS registry models + `Structural JS` + `SMC Prediction Engine` + `Causal Historical Analogs` + `Ensemble`; `Chronos-2`/Python shelved until dedicated server |
| | [FORECAST_CHRONOS2_INPUT_OUTPUT_AND_PATH_CONTRACT_V1.md](./01-product/FORECAST_CHRONOS2_INPUT_OUTPUT_AND_PATH_CONTRACT_V1.md) | **Chronos-2 Contract (`Shelved` until dedicated Python server)**: Close-only baseline, native quantile integrity, path interpretation, uncertainty and walk-forward evaluation |
| | [GROK_OPENMARKET_RESEARCH_NOTES.md](./01-product/GROK_OPENMARKET_RESEARCH_NOTES.md) | Research benchmarks: OpenMarket tick/order-flow patterns, Free/Freemium market APIs (`biquote`, `Stooq`, `Alpha Vantage`, `Finnhub`), and `Kronos` / `SMC` ML evaluation |
| | [TRADING_STRATEGY_SPEC.md](./01-product/TRADING_STRATEGY_SPEC.md) | **Phase 6 Scope (`strategy-sim/2.0` + `forecast-strategy-bridge/1.0.0`)**: Offline strategy simulation (`Initial Equity EUR 1,000`, `1%` risk, real trading costs, Purged Walk-Forward + Final Holdout, Controlled Forecast → Strategy Bridge) |
| **02 — Architecture & Design** | [ARCHITECTURE.md](./02-architecture/ARCHITECTURE.md) | Single unified system architecture: Android (Kotlin/Compose) + Web (Vanilla ES6) + PHP REST API + MariaDB, data providers (`tvdatafeed` active), 94 canonical symbols (22 default watchlist + 72 global equities), Workspace JSON sync contract, DB-First Delta Sync, BYOK isolation |
| | [TECHNICAL_ANALYSIS_CORE_IMPLEMENTATION_PLAN_V1.md](./02-architecture/TECHNICAL_ANALYSIS_CORE_IMPLEMENTATION_PLAN_V1.md) | **Active Plan (`DECIDED`)**: Deterministic analysis core separation from renderers, canonical schema, candlestick pattern detection and Web/Android numerical parity |
| | [SIGNAL_GENERATOR_AND_RR_INTELLIGENCE_V1.md](./02-architecture/SIGNAL_GENERATOR_AND_RR_INTELLIGENCE_V1.md) | **Implemented Spec (`signal-gen/1.0` + `strategy-sim/2.0` + `forecast-strategy-bridge/1.0.0`)**: 5 classical signal generators on `ta-core/1.1`, immutable Hard Gate `Net R:R ≥ 2.0`, anti-TP-fabrication, Purged Walk-Forward, Forecast → Strategy Bridge, Canvas overlay, MIT external source audit, and known limitations |
| | [DESIGN_WORKSPACE_SPEC.md](./02-architecture/DESIGN_WORKSPACE_SPEC.md) | TradingView Pro desktop & mobile workspace layout, 5-layer chart hierarchy, Z-index stacking, gesture precedence, responsive tokens (`#131722` / `#26A69A` / `#EF5350`), and chart attribution policy |
| | [FORECAST_CONSISTENCY_AND_ANALOG_ANALYSIS_V1.md](./02-architecture/FORECAST_CONSISTENCY_AND_ANALOG_ANALYSIS_V1.md) | **Implemented Spec (`v2.1.0 — Rev 2.3`)**: Root-cause audit, 5 owner-approved decisions, Hybrid Two-Cluster MTF (`H1×60` vs `H4×15`), Horizon Prefix-Invariance (`H_ref=60`), and verified benchmark results across all 3 preferred models (`Causal Historical Analogs`, `Structural JS`, `SMC Prediction Engine`) |
| | [FORECAST_ACCEPTANCE_TEST_PLAN_V1.md](./02-architecture/FORECAST_ACCEPTANCE_TEST_PLAN_V1.md) | **Acceptance Test Plan (v1.0.3)**: Model-independent test scenarios for readiness, execution, output validation, chart behavior, persistence, evaluation, historical replay, security and cross-platform integrity |
| | [FORECASTING_ALGORITHM_REFERENCE.md](./02-architecture/FORECASTING_ALGORITHM_REFERENCE.md) | Curated review of upstream ARIMA, Prophet, LSTM, Monte Carlo Dropout, and TFT experiments; evaluation leakage, interval-calibration requirements, and CHART integration boundaries |
| | [CHRONOS2_MANUAL_GITHUB_ACTIONS_RUNBOOK_V1.md](./02-architecture/CHRONOS2_MANUAL_GITHUB_ACTIONS_RUNBOOK_V1.md) | **Chronos-2 Manual Runbook (`Shelved`)**: On-demand GitHub Actions runner and FTP publication workflow for future Python/Chronos-2 execution |
| | [INFRASTRUCTURE_INVENTORY.md](./02-architecture/INFRASTRUCTURE_INVENTORY.md) | Verified cPanel shared hosting inventory (`chart.manico.es`, `MariaDB 10.6.28`, `Apache 2.4.69`), 8 GitHub Secrets registry, backup risk (`jetbackup5d: down`), and Section 5 verification gates |
| | [SECURITY.md](./02-architecture/SECURITY.md) | Security policy, secret isolation, prepared PDO statements, personal authentication, and responsible disclosure |
| **03 — Roadmap & Issues** | [OPEN_ISSUES.md](./03-roadmap-and-issues/OPEN_ISSUES.md) | **Active Backlog & Verification Tracker**: Verified open bugs, Forecast blockers (`FCST-*`), unverified server checks and open design questions |
| | [FORECAST_AND_STRATEGY_ISSUES_REPORT.md](./03-roadmap-and-issues/FORECAST_AND_STRATEGY_ISSUES_REPORT.md) | **Forecast & Strategy Decision Audit (`Resolved in Code — Phases P0, P1 & P3 Verified 68/68; P2 Conditional`)**: Verbatim product/UX decision-architecture reviews, Decision Layer (`Simple` vs `Research`) UI flow, Path Quality & 3-layer Market/Forecast/Strategy architecture audit, and §8 Resolution Matrix |
| | [FORECAST_AND_STRATEGY_IMPROVEMENT_MASTER_PLAN.md](./03-roadmap-and-issues/FORECAST_AND_STRATEGY_IMPROVEMENT_MASTER_PLAN.md) | **Implementation Master Plan (`v1.3.0 — Phases P0, P1 & P3 Completed & Verified 68/68; P2 External Model Benchmark Conditional`)**: Consolidated engineering execution plan (§§0–18) covering Data Readiness, Market Context, Path Quality, Trajectory Behavioral Events, 3-Part Behavior Scenarios, Decision Layer, Model Governance, Simple/Research UX, Strategy Purged Walk-Forward, Portfolio Risk, Forecast→Strategy Bridge, Ledger, and Test Matrix (`F-01..O-03`) |
| | [ROADMAP_BACKLOG.md](./03-roadmap-and-issues/ROADMAP_BACKLOG.md) | **Truthful Feature Status**: Verified Shipped Core (Phases 1–3 + Phase 4 Web Browser-Native Studio) vs Remaining Backlog & Phases 5–6 |
| **04 — Development & Ops** | [PROJECT_GUIDE.md](./04-development/PROJECT_GUIDE.md) | Comprehensive developer guide, truthful Code-vs-Spec verification matrix, file layout, secrets mapping, and CI/CD pipeline (`build-apk.yml`) |
| | [AGENTS.md](./04-development/AGENTS.md) | Mandatory UI/UX design directives, operational invariants, user flows, and build/test verification commands for AI assistants & developers |
| | [CONTRIBUTING.md](./04-development/CONTRIBUTING.md) | Local development setup (Android Gradle, ES6 Web, PHP/MariaDB), code standards, PR workflow, and documentation policy |
| | [CHANGELOG.md](./04-development/CHANGELOG.md) | Chronological release history (`Keep a Changelog` / SemVer) |

---

## Reading Order by Role

1. **Starting a New Coding Task / Fixing Bugs:**  
   Read [`OPEN_ISSUES.md`](./03-roadmap-and-issues/OPEN_ISSUES.md) and [`ROADMAP_BACKLOG.md`](./03-roadmap-and-issues/ROADMAP_BACKLOG.md) first, then follow [`AGENTS.md`](./04-development/AGENTS.md) and [`ARCHITECTURE.md`](./02-architecture/ARCHITECTURE.md).
2. **Starting or Redesigning Forecast Product Work:**  
   Read [`FORECAST_PRODUCT_FOUNDATION_V1.md`](./01-product/FORECAST_PRODUCT_FOUNDATION_V1.md) and [`FORECAST_CONSISTENCY_AND_ANALOG_ANALYSIS_V1.md`](./02-architecture/FORECAST_CONSISTENCY_AND_ANALOG_ANALYSIS_V1.md) first, then inspect [`FORECAST_SYSTEM_SPEC_V1.md`](./01-product/FORECAST_SYSTEM_SPEC_V1.md) and actual implementation code.
3. **Checking Existing Product Rules, Formulas, or Technical Contracts:**  
   Read [`CHART_INTELLIGENCE_MASTER_SPEC.md`](./01-product/CHART_INTELLIGENCE_MASTER_SPEC.md) and [`TECHNICAL_ANALYSIS_CORE_IMPLEMENTATION_PLAN_V1.md`](./02-architecture/TECHNICAL_ANALYSIS_CORE_IMPLEMENTATION_PLAN_V1.md).
4. **Working on UI Layout or Mobile/Web Ergonomics:**  
   Read [`DESIGN_WORKSPACE_SPEC.md`](./02-architecture/DESIGN_WORKSPACE_SPEC.md) + Section 1 of [`AGENTS.md`](./04-development/AGENTS.md).
5. **Deploying, Debugging cPanel, or Touching Workflows:**  
   Read [`INFRASTRUCTURE_INVENTORY.md`](./02-architecture/INFRASTRUCTURE_INVENTORY.md) + [`SECURITY.md`](./02-architecture/SECURITY.md) + [`PROJECT_GUIDE.md`](./04-development/PROJECT_GUIDE.md).

---

## Documentation Governance Rules

- **Truth Over Checkboxes:** Never mark an item `VERIFIED` or `100%` unless the implementation actually exists and is verified in code across target platforms.
- **In-Place Updates:** When an issue in `OPEN_ISSUES.md` or a backlog item in `ROADMAP_BACKLOG.md` is completed and verified in code, update/move its status immediately rather than appending contradicting notes.
- **No Case-Duplicate Filenames:** Keep filenames uppercase/consistent so Windows, macOS, and Linux checkouts never collide.

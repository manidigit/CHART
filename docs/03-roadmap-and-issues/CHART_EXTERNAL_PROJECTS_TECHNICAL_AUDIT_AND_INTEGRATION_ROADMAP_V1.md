# ممیزی فنی Chart Intelligence و نقشهٔ راه ادغام

تاریخ بررسی ۶ دسامبر ۲۰۲۶. دامنهٔ بررسی خواندنی است. هیچ فایل، شاخه، پایگاه داده، استقرار یا Workflow پروژه تغییر نکرد.

## دامنهٔ اجرای فعلی

- تمام کارهای نسخهٔ وب، شامل پیاده‌سازی، آزمون، مستندسازی و استقرار، روی شاخهٔ اصلی `main` انجام می‌شود.
- پس از تکمیل کارهای وب، وضعیت تست و استقرار گزارش می‌شود. پیاده‌سازی، آزمون و انتشار اندروید پس از درخواست صریح کاربر آغاز می‌شود. ارجاعات اندروید در این سند برای مرحلهٔ بعد ثبت شده‌اند.
- تغییر قبلی شبیه‌ساز اندروید در تاریخچهٔ `main` ثبت شده است و هنوز آزمون یا انتشار اندروید برای آن انجام نشده است.

## ۱. خلاصهٔ مدیریتی

اولویت اجرایی، پذیرش مدل تازه نیست. دو مسیر موجود باید قبل از اعتماد به آرشیو و بک‌تست اصلاح شوند. همگام‌سازی دفتر قدیمی برای هش تکراری JSON را جایگزین می‌کند. بک‌تست کلاسیک برای پوزیشن باز هنگام گپ عبوری، خروج را روی خود سطح SL ثبت می‌کند. هر دو یافته از سورس تأیید شده‌اند. وقوع آن‌ها روی هاست یا در حساب کاربر آزمایش نشده است.

سه مدل روی نمودار مقایسهٔ ساده، انتخاب اولیهٔ رابط کاربری هستند. سورس برای این نما شناسه‌های Structural JS، SMC و Historical Analogs را ترجیح می‌دهد. گزینهٔ «همه» در ساخت نشست تمام مسیرهای برگشتی را نگه می‌دارد. مسیرهای موفق دیگر از «انتخاب خطوط نمودار» قابل افزودن‌اند. تعیین اینکه در یک نشست مشخص چه مدل‌هایی واقعاً موفق شده‌اند به وضعیت runs همان نشست نیاز دارد.

## ۲. نسخه و وضعیت واقعی CHART

کامیت main برابر `b0d13335f224cde99bd1b2b1b81fc80015345248` در ۵ دسامبر ۲۰۲۶ ساعت ۲۱:۲۷:۲۲ UTC است. Changelog و تگ importهای وب نسخهٔ 1.47.41 را نشان می‌دهند. نسخهٔ پیش‌فرض Gradle اندروید 1.27.0 و نسخهٔ CI طبق کد 1.27.<run number> است. [کامیت](https://github.com/manidigit/CHART/commit/b0d13335f224cde99bd1b2b1b81fc80015345248) · [ساخت موفق همین کامیت](https://github.com/manidigit/CHART/actions/runs/47571293207)

| بخش | شاهد کد و اتصال اجرایی | سطح تأیید |
|---|---|---|
| Forecast Studio وب | خواندن کندل بستهٔ همان نماد و provider، اجرای ForecastEngine.project، ثبت snapshot و hash، نمایش مقایسه و آرشیو | سورس مسیر اجرایی |
| مدل‌ها | Baseline persistence و drift، Kalman/GARCH/ARIMA-ETS/GP، تقریب‌های Native، سه مسیر ساختاری، ensemble و انتخاب OOS در Registry/Engine | سورس، موفقیت فردی وابسته به داده |
| Chronos-2 | API، Workflow دستی و مستند مسیر خروجی موجود است. حاکمیت registry آن را خارج از استخر تصمیم و در وضعیت suspended قرار می‌دهد | کد و تنظیمات، اجرای زنده تأیید نشده |
| Historical Analogs | سقف مرجع ۶۰، embargo مرجع ۱۵، حذف هم‌پوشانی، declustering و حداقل ۶ مشابه؛ تاریخچهٔ کم باعث تضعیف ceiling مرجع یا رد می‌شود | سورس |
| نمودار و Strategy Lab اندروید | Compose Canvas و اتصال StrategyLabSheet در ChartViewScreen؛ کد هستهٔ TA و شبیه‌ساز Kotlin وجود دارد. هم‌ارزی Forecast Studio، دفتر ابری و ارزیابی مدل‌های وب در مسیر بررسی‌شده تأیید نشد | سورس و وضعیت Build |
| بررسی CI | workflow forecast-validation شامل node --test و syntax checks است؛ موفقیت Run بالا وضعیت workflow ساخت را ثابت می‌کند | وضعیت GitHub Actions، استقرار مستقلاً بررسی نشده |

## ۳. یافته‌ها و تفاوت قرارداد با سورس

- **P0 / دفتر قدیمی**. نشست جدید با `(username, session_id)`، درج idempotent و پاسخ 409 برای محتوای متفاوت محافظت می‌شود. در مسیر legacy، ورودی با کلید forecastHash روی رکورد قبلی merge می‌شود و SQL، `entry_json` و `batch_id` را به‌روزرسانی می‌کند. Lifecycle نیز upsert دارد. بنابراین تضمین append-only قرارداد در هر دو مسیر یکسان نیست. بررسی یکپارچگی باید سمت سرور و قبل از درج انجام شود.
- **P0 / گپ خروج**. `runClassicalStrategyBacktest` ابتدا ورود را در گپ نامعتبر رد می‌کند و برای پوزیشن باز با لمس SL/TP سطح دقیق را به closePositionOnBar می‌دهد. مثال LONG با SL=95، بازشدن=90 و high=93 با این شاخه روی 95 خارج می‌شود. این قیمت در محدودهٔ OHLC آن بار نیست. نمونه، استنتاج از سورس است.
- **P1 / ثبت درخواست مدل**. `createLiveForecastSession` پس از project نتایج را بر اساس selectedModel فیلتر می‌کند و requestedModelIds را از runs می‌سازد. انتخاب یک مدل از UI مبنای محدودکردن محاسبهٔ project در این فراخوانی نیست. هویت مدل درخواست‌شده باید مستقل از لیست مدل‌های برگشتی حفظ شود.
- **P1 / مقایسهٔ ساده**. نمایش اولیهٔ سه مسیر، سیاست UX است. عنوان «همه» به اجرای نشست مربوط است و UI باید تعداد مدل‌های درخواست‌شده، موفق و انتخاب‌شده برای نمایش را خوانا کند.
- **P1 / معناشناسی داده**. در alignForecastSessionActuals هویت نماد/provider جزو محاسبهٔ زمان مورد انتظار است ولی تابع actual کندل‌ها را از روی زمان و close می‌پذیرد. اعتبار هویت ورودی actuals در call site و API باید با سناریوی جابه‌جایی سری و قیمت‌پایه آزموده شود. این مورد نیازمند آزمون یکپارچه است.
- **P1 / هم‌ارزی دامنه**. Trend، pivot، SR، BOS/CHoCH و سایر رخدادها باید با causal-prefix و زمان مشاهده امتیازدهی شوند. `TechnicalAnalysisCore` در وب confirmIndex را صریح دارد. ثبت pivot در زمان وقوع برای نمایش قابل استفاده است و در بک‌تست باید پس از زمان تأیید قابل مصرف باشد. پوشش کامل برابری وب/اندروید برای تک‌تک اندیکاتورها و مسیرها تأیید نشد.

## ۴. پیوندهای ثابت سورس CHART

- [گردش کار وب](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/app.js#L3408)
- [نشست و هویت داده](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/views/forecastView.js#L907-L967)
- [پیش‌فرض سه نمودار](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/views/forecastView.js#L1235-L1250)
- [حاکمیت مدل](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/forecast/modelRegistry.js#L22-L78)
- [انتخاب OOS](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/forecast/forecastEngine.js#L694-L706)
- [قاعدهٔ علّی analog](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/forecast/empiricalAnalogEngine.js#L467-L487)
- [جداسازی ارزیابی](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/forecast/walkForwardEvaluator.js#L80)
- [تأیید pivot](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/algorithms/technicalAnalysisCore.js#L170-L228)
- [ریسک و ریوارد واقعی](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/strategy/riskRewardEngine.js#L234-L360)
- [ترتیب SL و TP و گپ](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/strategy/signalBacktester.js#L192-L218)
- [نشست immutable](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/api/v1/forecast_ledger_sync.php#L235-L256)
- [جایگزینی ledger](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/api/v1/forecast_ledger_sync.php#L366-L443)
- [نسخه Android](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/app/build.gradle.kts#L43-L44)
- [Canvas وب](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/host_subdomain/assets/js/components/chartRenderer.js#L335)
- [تست‌ها](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/tests/web_parity.test.mjs#L1)
- [تغییرات](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/docs/04-development/CHANGELOG.md#L10)
- [معماری](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/docs/02-architecture/ARCHITECTURE.md#L1)
- [نقشهٔ مشکلات پیشین](https://github.com/manidigit/CHART/blob/b0d13335f224cde99bd1b2b1b81fc80015345248/docs/03-roadmap-and-issues/FORECAST_AND_STRATEGY_ISSUES_REPORT.md#L1)
## ۵. پروندهٔ مستقل پروژه‌های مرجع

ستاره‌ها از API در ۶ دسامبر ۲۰۲۶ خوانده شده‌اند و در تصمیم اثر ندارند. «بدون release تأییدشده» یعنی endpoint آخرین GitHub Release مقدار tag برنگرداند. مجوز در این جدول مجوز اعلام‌شدهٔ مخزن است. تست‌های ارجاع‌شده مشاهده شده‌اند و اجرا نشده‌اند.

### Kronos

[مخزن](https://github.com/shiyu-coder/Kronos) · شاخهٔ `master` · [`67b630e67f6a18c9e9be918d9b4337c960db1e9a`](https://github.com/shiyu-coder/Kronos/commit/67b630e67f6a18c9e9be918d9b4337c960db1e9a) · 2026-04-13T12:38:49Z · Python · MIT · 48506 ستاره · بدون release تأییدشده

Tokenizer دو سطحی و نمونه‌گیری خودرگرسیو OHLCV در PyTorch. ورودی context و timestamp و خروجی مسیر عددی OHLCV است. تابع عمومی نمونه‌ها را در گام نهایی میانگین می‌گیرد و به‌تنهایی باند کالیبره تحویل نمی‌دهد. حافظه با شمار نمونه و طول context رشد می‌کند. CPU/CUDA/MPS در سورس مسیر دارند. تست رگرسیون و MSE موجود است. حداکثر context پیش‌فرض ۵۱۲ پارامتر predictor است. بودجه latency، همهٔ وزن‌ها و دادهٔ آموزش، و کارایی روی نفت/طلا/فارکس تأیید نشده‌اند. مدل را فقط با چند مسیر مستقل، seed ثابت، benchmark خارج از هاست و بررسی مجوز وزن ارزیابی کنید.

تصمیم **Benchmark مشروط**.

- [model/kronos.py](https://github.com/shiyu-coder/Kronos/blob/67b630e67f6a18c9e9be918d9b4337c960db1e9a/model/kronos.py#L389-L506)
- [tests/test_kronos_regression.py](https://github.com/shiyu-coder/Kronos/blob/67b630e67f6a18c9e9be918d9b4337c960db1e9a/tests/test_kronos_regression.py#L46)
- [requirements.txt](https://github.com/shiyu-coder/Kronos/blob/67b630e67f6a18c9e9be918d9b4337c960db1e9a/requirements.txt)

### k-online

[مخزن](https://github.com/kuhung/k-online) · شاخهٔ `main` · [`7d53812ac8e6f1602ec158e987db08381f266a14`](https://github.com/kuhung/k-online/commit/7d53812ac8e6f1602ec158e987db08381f266a14) · 2026-12-06T00:46:43Z · Python · MIT · 2 ستاره · بدون release تأییدشده

MarketPredictor بازهٔ آخر را برای validation می‌بُرد و JSON مقایسه می‌سازد. امتیاز endpoint یا یک تقسیم آخر، شاهد Walk-Forward نیست. جداسازی validation از ورودی همین فراخوانی در کد دیده می‌شود. تثبیت نسخهٔ مدل و جلوگیری از نشت سراسری یا ذخیرهٔ immutable تأیید نشده است. پشتهٔ Python/Kronos به هاست نمی‌خورد. جداسازی سری واقعی و پیش‌بینی در نمایش ارزش نمونه‌برداری دارد.

تصمیم **مرجع UX**.

- [scripts/market_predictor.py](https://github.com/kuhung/k-online/blob/7d53812ac8e6f1602ec158e987db08381f266a14/scripts/market_predictor.py#L114-L159)
- [scripts/prediction_merger.py](https://github.com/kuhung/k-online/blob/7d53812ac8e6f1602ec158e987db08381f266a14/scripts/prediction_merger.py#L36)
- [model/chart_data_generator.py](https://github.com/kuhung/k-online/blob/7d53812ac8e6f1602ec158e987db08381f266a14/model/chart_data_generator.py#L19)
- [requirements.txt](https://github.com/kuhung/k-online/blob/7d53812ac8e6f1602ec158e987db08381f266a14/requirements.txt)

### kronos-prediction-skills

[مخزن](https://github.com/AxisJu/kronos-prediction-skills) · شاخهٔ `main` · [`a07b8d82d4329eb17e903ed2f8255f61935155d6`](https://github.com/AxisJu/kronos-prediction-skills/commit/a07b8d82d4329eb17e903ed2f8255f61935155d6) · 2026-08-28T15:26:52Z · Python · MIT · 4 ستاره · بدون release تأییدشده

اسکریپت Python با AkShare، matplotlib و Kronos خروجی خام و clip می‌سازد. sample_count=1 و clip نسبت به آخرین close روی OHLC اعمال می‌شود. CSV و خلاصهٔ گزارش از نسخهٔ clip‌شده ساخته می‌شوند. بنابراین این خروجی بازهٔ عدم قطعیت نیست و clamp برای Brent یا XAUUSD قابل تعمیم نیست. نمایش خام در کنار نسخهٔ محدودشده فقط مرجع بصری است.

تصمیم **رد برای پیش‌بینی عملیاتی**.

- [src/predict.py](https://github.com/AxisJu/kronos-prediction-skills/blob/a07b8d82d4329eb17e903ed2f8255f61935155d6/src/predict.py#L56-L68)
- [src/predict.py](https://github.com/AxisJu/kronos-prediction-skills/blob/a07b8d82d4329eb17e903ed2f8255f61935155d6/src/predict.py#L209-L218)
- [requirements.txt](https://github.com/AxisJu/kronos-prediction-skills/blob/a07b8d82d4329eb17e903ed2f8255f61935155d6/requirements.txt)

### AI-Kline

[مخزن](https://github.com/QuantMLResearch/AI-Kline) · شاخهٔ `main` · [`fa914ca1d41f03c6cfb63445bebb26fd5fec6fd5`](https://github.com/QuantMLResearch/AI-Kline/commit/fa914ca1d41f03c6cfb63445bebb26fd5fec6fd5) · 2025-08-06T02:37:26Z · Python · مجوز تأییدنشده · 345 ستاره · بدون release تأییدشده

TechnicalAnalyzer اندیکاتورهای MA، MACD، RSI، KDJ و Bollinger را از سری می‌سازد. AIAnalyzer با داده و prompt تحلیل متنی می‌سازد و MCP مسیر تحلیل A-share را صدا می‌زند. کد بررسی‌شده اعتبارسنجی پیش‌بینی ساختاری مستقل از LLM را ثابت نمی‌کند. مجوز صریح در متادیتا تأیید نشد. انتقال کد کنار گذاشته شود.

تصمیم **رد برای هسته**.

- [modules/technical_analyzer.py](https://github.com/QuantMLResearch/AI-Kline/blob/fa914ca1d41f03c6cfb63445bebb26fd5fec6fd5/modules/technical_analyzer.py#L12)
- [modules/ai_analyzer.py](https://github.com/QuantMLResearch/AI-Kline/blob/fa914ca1d41f03c6cfb63445bebb26fd5fec6fd5/modules/ai_analyzer.py#L43)
- [mcp_server.py](https://github.com/QuantMLResearch/AI-Kline/blob/fa914ca1d41f03c6cfb63445bebb26fd5fec6fd5/mcp_server.py#L26)
- [requirements.txt](https://github.com/QuantMLResearch/AI-Kline/blob/fa914ca1d41f03c6cfb63445bebb26fd5fec6fd5/requirements.txt)

### Stock-Prediction-Models

[مخزن](https://github.com/huseinzol05/Stock-Prediction-Models) · شاخهٔ `master` · [`33266732b0b16188b565e0aeb6b24efa71161f6a`](https://github.com/huseinzol05/Stock-Prediction-Models/commit/33266732b0b16188b565e0aeb6b24efa71161f6a) · 2021-01-05T10:31:50Z · Jupyter Notebook · Apache-2.0 · 9525 ستاره · بدون release تأییدشده

وجود notebookهای LSTM، Seq2Seq و GRU در سورس تأیید شد. این پرونده‌ها نمونهٔ تحقیقاتی‌اند و شواهد یک قرارداد عملیاتی مشترک برای کندل بسته، پنجره‌های purge یا ارزیابی مسیر ارائه نشد. برای حکم دربارهٔ نشت هر notebook باید ترتیب split، scaler و هدف همان notebook مستقلاً آزمایش شود. کپی مدل آموزشی هزینهٔ نگهداشت دارد و اولویت پایین است.

تصمیم **مرجع آموزشی**.

- [deep-learning/1.lstm.ipynb](https://github.com/huseinzol05/Stock-Prediction-Models/blob/33266732b0b16188b565e0aeb6b24efa71161f6a/deep-learning/1.lstm.ipynb)
- [deep-learning/10.lstm-seq2seq.ipynb](https://github.com/huseinzol05/Stock-Prediction-Models/blob/33266732b0b16188b565e0aeb6b24efa71161f6a/deep-learning/10.lstm-seq2seq.ipynb)
- [deep-learning/13.gru-seq2seq.ipynb](https://github.com/huseinzol05/Stock-Prediction-Models/blob/33266732b0b16188b565e0aeb6b24efa71161f6a/deep-learning/13.gru-seq2seq.ipynb)

### FinSeer

[مخزن](https://github.com/The-FinAI/FinSeer) · شاخهٔ `main` · [`0e74f9707d3a86698e2a2f4e2e0deead3f02d039`](https://github.com/The-FinAI/FinSeer/commit/0e74f9707d3a86698e2a2f4e2e0deead3f02d039) · 2026-10-08T12:01:36Z · Python · MIT · 25 ستاره · بدون release تأییدشده

get_similarity کاندیداهای با تاریخ قبل از query را می‌گیرد و با ضرب ماتریس امتیاز می‌دهد. مسیر DTW نیز وجود دارد. predict_with_retrieval تاریخچهٔ مشابه را به prompt حرکت سهم تبدیل می‌کند. بررسی date به‌تنهایی ثابت نمی‌کند prediction target کاندیدا پیش از query بالغ شده است. هزینهٔ مقایسهٔ خام برای Q پرس‌وجو، M کاندید و بُعد d حدود O(QMd) است. به جای LLM، embedding و reranking را آفلاین در برابر مشابه‌یاب فعلی بسنجید. مجوز وزن/داده مستقل است.

تصمیم **Benchmark مشروط**.

- [src/3_stock_movement_prediction/get_similarity.py](https://github.com/The-FinAI/FinSeer/blob/0e74f9707d3a86698e2a2f4e2e0deead3f02d039/src/3_stock_movement_prediction/get_similarity.py#L12-L60)
- [src/3_stock_movement_prediction/3_similarity_retrieval.py](https://github.com/The-FinAI/FinSeer/blob/0e74f9707d3a86698e2a2f4e2e0deead3f02d039/src/3_stock_movement_prediction/3_similarity_retrieval.py#L83)
- [src/2_train_retriever/get_llm_feedback_scores.py](https://github.com/The-FinAI/FinSeer/blob/0e74f9707d3a86698e2a2f4e2e0deead3f02d039/src/2_train_retriever/get_llm_feedback_scores.py#L57)

### openchart

[مخزن](https://github.com/longsurf-ai/openchart) · شاخهٔ `main` · [`01b0ad35f44fc886855356da1e7281b7320fbaac`](https://github.com/longsurf-ai/openchart/commit/01b0ad35f44fc886855356da1e7281b7320fbaac) · 2026-11-10T20:36:57Z · TypeScript · MIT · 452 ستاره · v0.1.25

کد TypeScript replay feed با تست و RenderCache با کلید id/version مشاهده شد. cache برای اشیای نمایش مرجع است. وجود زیرساخت agent و اتصال Tea از درخت پروژه مشخص است. کیفیت سیگنال، تحلیل ساختاری خودکار و عملکرد زیر بار از این نمونه‌ها نتیجه نمی‌شود. انتقال الگوی cache و تست replay کم‌ریسک‌تر از انتقال workspace کامل است.

تصمیم **مرجع اجرایی P2**.

- [app/src/lib/feed/bars/replay.ts](https://github.com/longsurf-ai/openchart/blob/01b0ad35f44fc886855356da1e7281b7320fbaac/app/src/lib/feed/bars/replay.ts#L35)
- [app/src/lib/feed/__tests__/bars-replay.test.ts](https://github.com/longsurf-ai/openchart/blob/01b0ad35f44fc886855356da1e7281b7320fbaac/app/src/lib/feed/__tests__/bars-replay.test.ts)
- [common/chart-core/src/render/cache.ts](https://github.com/longsurf-ai/openchart/blob/01b0ad35f44fc886855356da1e7281b7320fbaac/common/chart-core/src/render/cache.ts#L23)
- [app/package.json](https://github.com/longsurf-ai/openchart/blob/01b0ad35f44fc886855356da1e7281b7320fbaac/app/package.json)

### asc-charts

[مخزن](https://github.com/arne-sea/asc-charts) · شاخهٔ `main` · [`b0a60c966f848ae4e0915c62f10d44aaff9f3001`](https://github.com/arne-sea/asc-charts/commit/b0a60c966f848ae4e0915c62f10d44aaff9f3001) · 2026-11-27T00:04:17Z · JavaScript · MIT · 1 ستاره · v0.1.0

findPivots با پنجرهٔ دوطرفه به strength کندل سمت راست وابسته است. خروجی نباید قبل از زمان تأیید وارد تصمیم شود. runBacktest سفارش معوق را در open اجرا می‌کند و stop-first و قیمت گپ را لحاظ می‌کند. SL/TP آن درصدی و برای قرارداد ساختاری CHART مناسب نیست. Agent Panel و Drawings و Replay در سورس وجود دارند. ایمنی همهٔ tool callهای agent تأیید نشده است.

تصمیم **مرجع Replay و رفتار گپ**.

- [analysis.js](https://github.com/arne-sea/asc-charts/blob/b0a60c966f848ae4e0915c62f10d44aaff9f3001/analysis.js#L7-L28)
- [backtest.js](https://github.com/arne-sea/asc-charts/blob/b0a60c966f848ae4e0915c62f10d44aaff9f3001/backtest.js#L53-L62)
- [replay.js](https://github.com/arne-sea/asc-charts/blob/b0a60c966f848ae4e0915c62f10d44aaff9f3001/replay.js#L14)
- [drawings.js](https://github.com/arne-sea/asc-charts/blob/b0a60c966f848ae4e0915c62f10d44aaff9f3001/drawings.js#L25)
- [agent-panel.js](https://github.com/arne-sea/asc-charts/blob/b0a60c966f848ae4e0915c62f10d44aaff9f3001/agent-panel.js#L53)
- [package.json](https://github.com/arne-sea/asc-charts/blob/b0a60c966f848ae4e0915c62f10d44aaff9f3001/package.json)

### degenview

[مخزن](https://github.com/degenview/degenview) · شاخهٔ `main` · [`a9b8ee994b18c8c9559490222820701dbabbf8f4`](https://github.com/degenview/degenview/commit/a9b8ee994b18c8c9559490222820701dbabbf8f4) · 2026-12-06T16:35:14Z · Rust · GPL-3.0 · 282 ستاره · بدون release تأییدشده

ماشین وضعیت Rust برای ساعت و کنترل Replay وجود دارد. تست corpus و security_slice برای زیرمجموعه Pine مشاهده شد. این تست‌ها پوشش کامل Pine v6 یا throughput روی دادهٔ حجیم را ثابت نمی‌کنند. بازپیاده‌سازی قرارداد state machine در JS/Kotlin ممکن است. ادغام مستقیم Rust و GPL برای این مسئله هزینه و ریسک بیشتری دارد.

تصمیم **مرجع معماری Replay**.

- [src/model/chart/replay.rs](https://github.com/degenview/degenview/blob/a9b8ee994b18c8c9559490222820701dbabbf8f4/src/model/chart/replay.rs#L186-L245)
- [src/pine/tests/corpus.rs](https://github.com/degenview/degenview/blob/a9b8ee994b18c8c9559490222820701dbabbf8f4/src/pine/tests/corpus.rs)
- [src/pine/runtime/security_slice/tests.rs](https://github.com/degenview/degenview/blob/a9b8ee994b18c8c9559490222820701dbabbf8f4/src/pine/runtime/security_slice/tests.rs)
- [Cargo.toml](https://github.com/degenview/degenview/blob/a9b8ee994b18c8c9559490222820701dbabbf8f4/Cargo.toml)

### OpenBar

[مخزن](https://github.com/margbug01/OpenBar) · شاخهٔ `main` · [`8cc9213b40aeb30d61c01a9ce32ad764fa49c40d`](https://github.com/margbug01/OpenBar/commit/8cc9213b40aeb30d61c01a9ce32ad764fa49c40d) · 2026-12-06T13:49:24Z · Go · MIT · 133 ستاره · v0.13.1

replay_steps.go از sub-bar برای کندل در حال تشکیل استفاده می‌کند و تست سطح کوچک‌تر و fallback دارد. آزمون Pine طول کندل بزرگ‌تر موجود است، سازگاری کامل v5/v6 تأیید نشده است. برای CHART، دادهٔ ریزتر فقط در صورت وجود واقعی، هم‌هویتی و پوشش کامل به کار رود. رابط Native Go/MyGo مستقیماً به JS/Kotlin منتقل نمی‌شود.

تصمیم **پذیرش برای طراحی Replay**.

- [work/replay_steps.go](https://github.com/margbug01/OpenBar/blob/8cc9213b40aeb30d61c01a9ce32ad764fa49c40d/work/replay_steps.go#L45-L99)
- [work/replay_steps_test.go](https://github.com/margbug01/OpenBar/blob/8cc9213b40aeb30d61c01a9ce32ad764fa49c40d/work/replay_steps_test.go#L78)
- [work/pine/security_test.go](https://github.com/margbug01/OpenBar/blob/8cc9213b40aeb30d61c01a9ce32ad764fa49c40d/work/pine/security_test.go)
- [work/go.mod](https://github.com/margbug01/OpenBar/blob/8cc9213b40aeb30d61c01a9ce32ad764fa49c40d/work/go.mod)

### freqtrade

[مخزن](https://github.com/freqtrade/freqtrade) · شاخهٔ `develop` · [`60ec9a00f894d7544ec41c0c14bea103e611e80e`](https://github.com/freqtrade/freqtrade/commit/60ec9a00f894d7544ec41c0c14bea103e611e80e) · 2026-12-06T14:42:16Z · Python · GPL-3.0 · 57613 ستاره · 2026.11

LookaheadAnalysis سری کامل و سری محدود را کنار هم می‌گذارد و به اختلاف اندیکاتور و سیگنال حساس است. RecursiveAnalysis پایداری وابسته به warm-up را بررسی می‌کند. بک‌تست مسیر fee و detail timeframe دارد. این اجزا شاهد پوشش تمام حالت‌های لغزش یا تضمین فقدان نشت نیستند. الگوی آزمون را مستقل پیاده کنید، GPL را قبل از انتقال کد بررسی کنید.

تصمیم **پذیرش الگوی آزمون P0/P1**.

- [freqtrade/optimize/analysis/lookahead.py](https://github.com/freqtrade/freqtrade/blob/60ec9a00f894d7544ec41c0c14bea103e611e80e/freqtrade/optimize/analysis/lookahead.py#L66)
- [freqtrade/optimize/analysis/recursive.py](https://github.com/freqtrade/freqtrade/blob/60ec9a00f894d7544ec41c0c14bea103e611e80e/freqtrade/optimize/analysis/recursive.py#L47)
- [freqtrade/optimize/backtesting.py](https://github.com/freqtrade/freqtrade/blob/60ec9a00f894d7544ec41c0c14bea103e611e80e/freqtrade/optimize/backtesting.py#L266)
- [freqtrade/freqai/data_kitchen.py](https://github.com/freqtrade/freqtrade/blob/60ec9a00f894d7544ec41c0c14bea103e611e80e/freqtrade/freqai/data_kitchen.py#L316)
- [tests/optimize/test_lookahead_analysis.py](https://github.com/freqtrade/freqtrade/blob/60ec9a00f894d7544ec41c0c14bea103e611e80e/tests/optimize/test_lookahead_analysis.py)
- [pyproject.toml](https://github.com/freqtrade/freqtrade/blob/60ec9a00f894d7544ec41c0c14bea103e611e80e/pyproject.toml)

### jesse

[مخزن](https://github.com/jesse-ai/jesse) · شاخهٔ `master` · [`58ff14ff58ba691b0733601f26a9b0e1f4f0e7d8`](https://github.com/jesse-ai/jesse/commit/58ff14ff58ba691b0733601f26a9b0e1f4f0e7d8) · 2026-12-03T18:17:43Z · Python · MIT · 8878 ستاره · بدون release تأییدشده

Strategy نقطه اتصال ایجاد سفارش و مدیریت چرخه است. backtest_mode و fixture اختصاصی گپ، گزینهٔ مستقیم برای طراحی تست‌های gap-through و long/short است. metrics دادهٔ بازده می‌گیرد و Sharpe، Sortino و drawdown می‌دهد. فرض دوره و نحوهٔ mark-to-market باید با تقویم هر سری CHART تنظیم شود. اجرای Jesse برای تغییر موتور لازم نیست.

تصمیم **پذیرش الگوی اجرای گپ و متریک**.

- [jesse/strategies/Strategy.py](https://github.com/jesse-ai/jesse/blob/58ff14ff58ba691b0733601f26a9b0e1f4f0e7d8/jesse/strategies/Strategy.py#L50)
- [jesse/modes/backtest_mode.py](https://github.com/jesse-ai/jesse/blob/58ff14ff58ba691b0733601f26a9b0e1f4f0e7d8/jesse/modes/backtest_mode.py)
- [tests/test_price_gap_backtest.py](https://github.com/jesse-ai/jesse/blob/58ff14ff58ba691b0733601f26a9b0e1f4f0e7d8/tests/test_price_gap_backtest.py)
- [jesse/services/metrics.py](https://github.com/jesse-ai/jesse/blob/58ff14ff58ba691b0733601f26a9b0e1f4f0e7d8/jesse/services/metrics.py#L75)

### hummingbot

[مخزن](https://github.com/hummingbot/hummingbot) · شاخهٔ `master` · [`3351adad0a09f6a57a202219d3e52fe794672421`](https://github.com/hummingbot/hummingbot/commit/3351adad0a09f6a57a202219d3e52fe794672421) · 2026-11-18T13:29:45Z · Python · Apache-2.0 · 21527 ستاره · v2.18.0

OrderBook در Cython bid/ask snapshot و delta را اعمال می‌کند و مدل Executor lifecycle دارد. مدل عمق دفتر برای بحث spread/impact مفید است اما CHART فعلاً ورودی معتبر L2 معرفی نکرده است. استنتاج depth، slippage لحظه‌ای یا ترتیب معاملات از OHLC نامعتبر است. market making و arbitrage با دامنه فعلی کنار گذاشته شوند.

تصمیم **مرجع تحقیقاتی آینده**.

- [hummingbot/core/data_type/order_book.pyx](https://github.com/hummingbot/hummingbot/blob/3351adad0a09f6a57a202219d3e52fe794672421/hummingbot/core/data_type/order_book.pyx#L39)
- [hummingbot/strategy_v2/executors/executor_base.py](https://github.com/hummingbot/hummingbot/blob/3351adad0a09f6a57a202219d3e52fe794672421/hummingbot/strategy_v2/executors/executor_base.py#L30)
- [hummingbot/strategy_v2/backtesting/backtesting_engine_base.py](https://github.com/hummingbot/hummingbot/blob/3351adad0a09f6a57a202219d3e52fe794672421/hummingbot/strategy_v2/backtesting/backtesting_engine_base.py#L154)
- [test/hummingbot/core/data_type/test_order_book.py](https://github.com/hummingbot/hummingbot/blob/3351adad0a09f6a57a202219d3e52fe794672421/test/hummingbot/core/data_type/test_order_book.py)
- [pyproject.toml](https://github.com/hummingbot/hummingbot/blob/3351adad0a09f6a57a202219d3e52fe794672421/pyproject.toml)

[مقالهٔ FinSeer](https://arxiv.org/abs/2502.05878) · [کارت وزن FinSeer](https://huggingface.co/TheFinAI/FinSeer)

## ۶. ماتریس تصمیم

| قابلیت | CHART | مرجع و مسیر | مزیت | وب | اندروید | مجوز مخزن | ریسک | اولویت | تصمیم |
|---|---|---|---|---|---|---|---|---|---|
| تشخیص نشت و warm-up | Walk-Forward و تست replay دارد | Freqtrade / optimize/analysis | مقایسهٔ بازاجرای prefix با سری کامل و warm-upهای مختلف | تست JS | fixture Kotlin | GPL-3.0 | کپی کد | P0/P1 | بازپیاده‌سازی تست |
| خروج با گپ | قاعده SL-before-TP دارد، پوزیشن باز با سطح ثابت خارج می‌شود | ASC / backtest.js؛ Jesse / tests/test_price_gap_backtest.py | fill ممکن روی open + اصطکاک | بله | با fixture مشترک | MIT / MIT | تغییر نتایج قبلی | P0 | اصلاح مستقل |
| مشابه‌یابی علّی | پنجره و embargo و declustering دارد | FinSeer / get_similarity.py | مقایسهٔ DTW/embedding با فاصلهٔ فعلی | rerank سبک | rerank سبک | MIT، وزن جدا | نشت برچسب و هزینه | P1 | Benchmark آفلاین |
| OHLCV خودرگرسیو | چند مسیر بومی و Chronos دستی | Kronos / model/kronos.py | مسیرهای نمونه‌گیری مستقل برای مطالعهٔ احتمال | آزمایشی | آزمایشی | MIT، وزن جدا | هزینه، هم‌پوشانی دادهٔ آموزش | P3 | مشروط |
| آرشیو و قیاس | session جدید و ledger قدیمی | k-online / chart_data_generator.py | الگوی نمایش ناحیهٔ تاریخی/آینده | بله | بله | MIT | اشتباه گرفتن score با OOS | P2 | مرجع UI |
| Replay | replay تحقیقاتی Forecast و رسم Canvas | OpenBar / replay_steps.go؛ DegenView / replay.rs؛ OpenChart / replay.ts | ساعت مستقل و نمایش مرحله‌ای با sub-bar معتبر | بله | بله | MIT / GPL-3.0 / MIT | هزینهٔ cache و هم‌هویتی | P2 | قرارداد مستقل |
| ابطال و هدف ساختاری | R:R خالص حداقل ۲ و هدف علّی در riskRewardEngine | ASC / backtest.js | نمونهٔ گپ، SL/TP درصدی مزیتی برای ساختار ندارد | بله | نیازمند parity | MIT | تحمیل R:R مصنوعی | P0/P1 | حفظ منطق ساختاری |
| Spread و depth | هزینهٔ مدل‌سازی‌شده، OHLC TradingView | Hummingbot / order_book.pyx | قیمت اجرا با دادهٔ واقعی دفتر | وابسته به داده | وابسته به داده | Apache-2.0 | داده ناکافی | P3 | تعویق |
| تحلیل LLM یا Pine کامل | هستهٔ TA بومی | AI-Kline / ai_analyzer.py؛ DegenView / corpus.rs | قابلیت جانبی بدون شاهد برتری هسته | با وابستگی | هزینه بالا | نامشخص / GPL-3.0 | خروجی غیرقابل داوری یا مجوز | P3 | رد در فاز جاری |

امتیاز عددی برای پروژه‌ها ثبت نشده است. برای قابلیت‌هایی که از اجرا، مجوز وزن یا آزمون هم‌داده شاهد کافی ندارند، کاربرد، شواهد، سازگاری، نگهداشت، تست و مجوز را پیش از امتیازدهی کامل کنید. وزن معیارها به‌ترتیب ۲۵، ۲۵، ۲۰، ۱۰، ۱۰ و ۱۰ درصد است.

## ۷. طرح آزمون پیش‌بینی و تحلیل ساختاری

1. **داده و هویت.** سری‌های TradingView با provider، نماد کامل و بازار، تایم‌فریم، priceBasis و تقویم مستقل. برنت Spot/Futures/CFD، طلا و فارکس سری‌های جدا. از کندل بسته و منظم استفاده شود. شکاف، کندل تکراری، تعطیلی و تغییر ساعت ثبت شوند. نمونهٔ Spot Brent مخزن برای بازتولید در CI مناسب است و برای اثبات برتری چندبازاری کفایت ندارد.
2. **تقسیم زمانی.** آخرین بخش هر سری holdout قفل‌شده. تعدیل و انتخاب مدل در پنجرهٔ داخلی، آزمایش پنجرهٔ بیرونی که بعد از purge و embargo شروع شود. برچسب در زمان تأیید بالغ می‌شود. هیچ کاندیدای analog با target نابالغ، تقویم ناسازگار یا تداخل با query مصرف نشود. دو اجرای مستقل روی prefix و دادهٔ کامل باید در هر origin ورودی و خروجی همسان داشته باشند.
3. **مبنا.** Last-value و random-walk با میانهٔ ثابت می‌توانند نقطهٔ یکسان داشته باشند؛ دومی باند احتمالی مستقل می‌سازد. Drift و linear trend تنها روی گذشته fit شوند. Historical Analogs و Structural JS مبناهای قوی‌تر همین پروژه هستند. همه از timestamp، OHLC ورودی و افق یکسان استفاده کنند. ۱۵، ۳۰ و ۶۰ کندل در تایم‌فریم‌های موجود آزمایش و زمان تقویمی نیز ثبت شود.
4. **کیفیت مسیر.** MAE و RMSE روی مسیر و انتها جدا. MASE با مقیاس خطای naive روی بخش train و رفتار صریح برای مقیاس صفر. Directional accuracy با ناحیهٔ خنثی از ATR در origin. برای turnها، رخداد هم‌نوع با تطبیق یک‌به‌یک در ±۲ کندل و ±۰٫۵ ATR همان origin، سپس F1 و خطای زمان/قیمت. این تلورانس‌ها نقطهٔ شروع پژوهش‌اند و پیش از holdout تثبیت می‌شوند. اصلاح را با اختلاف عمق از peak/trough مقایسه کنید. BOS/CHoCH، تماس با SR، پیوستگی روند و سازگاری افق‌ها به‌صورت معیارهای جدا ثبت شوند.
5. **عدم قطعیت.** pinball loss برای q10/q50/q90، پوشش و عرض بازهٔ ۸۰٪ بر حسب horizon و regime، و reliability برای جهت. باند نقطه‌ای با احتمال پوشش کل مسیر متفاوت است. مقایسه بین تایم‌فریم فقط روی زمان واقعی مشترک و با توجه به تجمیع انجام شود. خروجی ضعیف و skipped در مخرج پوشش اجرا گزارش شود.
6. **پذیرش.** بهبود روی چند ابزار و رژیم با bootstrap بلوکی یا آزمون مناسب خطاهای هم‌بسته. مدل جدید باید baseline و روش ساختاری موجود را تحت پروتکل ثابت بهبود دهد. ثبت زمان p50/p95، مصرف حافظه، seed، نسخهٔ مدل، وزن، dependency lock و hash داده. هیچ برنده‌ای از این ممیزی استاتیک تعیین نشده است.

### علّیت الگوریتم‌های TA

| خانواده | زمان قابل استفاده | آزمون لازم |
|---|---|---|
| Swing و pivot دوطرفه | پس از بسته‌شدن کندل مبدأ + طول پنجرهٔ راست | حذف suffix و ثبات confirmIndex برای pivot تأییدشده |
| SR، Liquidity، BOS و CHoCH | سطح از pivot تأییدشده و break پس از close طبق قرارداد تعریف شود | wick-only، دو شکست، فشردگی، و pivot تأییدنشده |
| FVG، شکست کاذب، divergence، pattern | FVG بعد از تکمیل الگوی کندل‌های لازم. شکست کاذب و divergence با تأیید بعدی | پیش‌نویس و تأیید همراه با timestamps جدا |
| Fibonacci، ATR، مومنتوم | anchorهای کامل و اندیکاتور عقب‌نگر | warm-up کوتاه/بلند، گپ، قیمت نزدیک صفر |
| Volume Profile و چندتایم‌فریم | Volume Profile فقط با معناشناسی volume معتبر. HTF فقط بعد از close واقعی | حجم tick، حجم غایب، HTF جاری و DST، بدون فرض حجم معامله |
| Regime | طبقه‌بندی با دادهٔ origin، تغییر برچسب آینده مستقل از تصمیم قبلی | بازار رونددار/خنثی/پرتلاطم، حساسیت پارامتر |

## ۸. Strategy و Backtest

- Trend، momentum، MA، MACD و Supertrend را به‌عنوان راه‌های تولید setup مستقل بسنجید. mean reversion، RSI و Bollinger منطق شکل‌گیری متفاوتی دارند. Donchian، Breakout، Pullback و بازگشت از SR به ساختار تأییدشده و زمان قابل اقدام وابسته‌اند. ATR، volume و HTF عمدتاً فیلتر یا زمینه‌اند. صرف وجود generator از اعتبار معامله خبر نمی‌دهد.
- نقطهٔ ورود، ابطال، هدف و هزینه را ثبت کنید. اگر هدف ساختاری بعد از هزینه به R:R خالص حداقل ۲ نرسد، `NO_TRADE`. برای spread و slippage بدون دادهٔ واقعی، حساسیت بر حسب سناریو گزارش شود. درصد برد همراه expectancy، profit factor، exposure، تعداد معاملات، drawdown، Sharpe و Sortino و هزینهٔ اجرای مسیر عرضه شود. Risk of ruin فقط روی فرض‌های مشخص و بازنمونه‌گیری وابستگی‌دار بازده‌ها گزارش شود.
- روی SL و TP داخل یک بار، خروج پیش‌فرض محافظه‌کارانه موجود حفظ شود. اگر دادهٔ ریزتر هم‌هویت در بازه موجود و کامل بود، ترتیب زمانی آن قابل استفاده است. خروج هنگام شکاف بازگشایی باید semantics سفارش را رعایت کند. برای معاملهٔ باز، گپ عبوری stop به قیمت قابل دسترس open با اصطکاک خروج اعمال شود. Limit target و stop market را با یک قاعده یکسان مدل نکنید.
- مقایسهٔ تاریخی نمادها و تنظیم پارامتر با خطر survivorship و overfitting همراه است. universe قابل معامله را از زمان همان دوره تثبیت کنید. گزارش foldها، holdout و تعداد معامله را جدا بدهید. ارزیابی Forecast قبل از این موتور و مستقل از سود انجام شود.

## ۹. نمودار، سازگاری و مجوز

Canvas وب viewport را برش می‌دهد و کش محاسبهٔ Volume Profile دارد. نسخهٔ Kotlin Canvas خود را دارد. شواهد throughput و مصرف حافظهٔ دو نسخه از سورس به دست نمی‌آید. اندازه‌گیری p95 زمان frame برای ۵ و ۵۰ هزار بار، هنگام Pan، Zoom، Crosshair و نمایش چند مسیر، باید روی Android و مرورگر ثبت شود. برای Overlay، مسیر واقعی و پیش‌بینی، باند، مرز origin، شکاف داده، زبان و جهت RTL/LTR جدا آزموده شوند. برای Multi-Chart، Workspace، مدیریت آبجکت، Replay و Pine، درخواست اجرایی جدید پس از ارزیابی P2 مطرح شود. TradingView مرجع تعامل با نمودار است و هویت تنها منبع تأییدشدهٔ محصول حفظ می‌شود.

JS و Kotlin سبک با هاست PHP/MariaDB سازگارند و هزینهٔ اجرای آفلاین از هاست جداست. Python/PyTorch روی همان cPanel با قیود اعلام‌شده مسیر تولید ندارد. ONNX/WASM/WebGPU فقط با export واقعی شامل tokenizer و حلقهٔ autoregressive، آزمون برابری عددی، اندازهٔ artifact، دستگاه رده‌پایین و fallback ارزیابی شود. درخواست صریح کاربر مبنای اجراست. cron جدید پیشنهاد نمی‌شود.

MIT/Apache امکان بررسی انتقال را می‌دهند مشروط به متن مجوز، notice و attribution و بررسی وابستگی‌های همان فایل. برای GPL Freqtrade/DegenView از انتقال مستقیم کد در این مرحله صرف‌نظر شود و الگوی فنی مستقل پیاده شود. برای AI-Kline انتقال کد تا احراز مجوز مسدود بماند. مجوز مدل، وزن، ورودی آموزشی و محدودیت تجاری جداگانه احراز شوند. هیچ ادغام مستقیم کد یا وزن در این ممیزی انجام نشد.

## ۱۰. نقشهٔ راه پیشنهادی

| شناسه | اقدام و فایل‌های محتمل | پذیرش و تست | هزینه، اثر و بازگشت |
|---|---|---|---|
| P0-01 | درج immutable و validation سمت سرور در forecast_ledger_sync.php و migration. lifecycle رخداد جدید append کند. idempotency نشست الگو باشد | ارسال تکراری یکسان موفق، محتوای متفاوت conflict، race دو درخواست هیچ نسخه‌ای را عوض نکند، خواندن legacy حفظ شود، payload canonical ثابت | متوسط، تغییر API و MariaDB. ابتدا مسیر خواندن دو نسخه و rollout نسخه‌دار. rollback با توقف مسیر نوشتن جدید و حفظ دادهٔ ثبت‌شده |
| P0-02 | اصلاح gap-through در signalBacktester.js؛ بررسی StrategySimulatorAlgorithm.kt و موتور موازی وب. مرجع Jesse و ASC | fixtures long/short، گپ ورود/خروج، SL+TP، گپ بدون liquidity و zero cost؛ fill از OHLC معتبر و منطبق با نوع سفارش | متوسط، اثر روی comparable بودن نتایج. نسخه‌گذاری policy و بازگرداندن نمایش نسخهٔ قبلی با برچسب |
| P1-01 | آزمون prefix و warm-up در web_parity.test.mjs و Kotlin Phase2؛ اتصال در forecast-validation.yml در مرحلهٔ اجرا | برابری pivot تأییدشده، هدف و ID سیگنال قبل از origin؛ ورودی یکسان forecast snapshot و score فقط پس از بلوغ actual؛ دادهٔ ناقص explicit | متوسط، CI مصرف بیشتر. rollback فقط بخش تست زمان‌بر |
| P1-02 | ثبت requestedModelIds پیش از اجرا، وضعیت هر مدل و نسخهٔ snapshot در forecastView.js، forecastEngine.js، forecastContract.js | all/single/skipped/failed و ذخیرهٔ retry، مدل ناموجود با دلیل مشخص، نمایش تعداد موفق و تعداد نمایان | کم تا متوسط. session schema نسخه‌دار و خواندن رکوردهای قدیمی |
| P1-03 | بررسی DTW سبک و embedding آفلاین روی empiricalAnalogEngine.js و walkForwardEvaluator.js | اطلاعات بعد از origin در ranking یا weighting نباشد؛ peerهای declustered؛ بهبود turn F1 و pinball تحت بودجهٔ latency پیش‌ثبت‌شده | متوسط، ابتدا shadow evaluation. fallback به فاصلهٔ فعلی؛ عدم تغییر نشست‌های تاریخی |
| P2-01 | Replay و Overlay در chartRenderer.js، forecastView.js و CandlestickCanvas.kt. مرجع OpenBar و OpenChart | pan/zoom/crosshair، RTL/LTR، seek و reset، sub-bar واقعی یا fallback مشخص، مقایسهٔ پیش‌بینی با actual بدون بازسازی OHLC | متوسط، مستقل از دادهٔ ثبت‌شده؛ حذف پنل با feature flag |
| P3-01 | Benchmark آفلاین Kronos و Chronos-2 تحت قرارداد موجود. گزارش latency، وزن و مجوز | بیش از baseline در چند سری، خروجی مسیر قابل‌بازتولید و بازه کالیبره؛ بدون مصرف دوره‌ای هاست | زیاد، آزمایش مستقل و حذف adapter پژوهشی در صورت ناکامی |

در پیاده‌سازی، P0-01 مستند FORECAST_SYSTEM_SPEC و ACCEPTANCE_TEST_PLAN را به‌روز کند. P0-02 قرارداد SIGNAL_GENERATOR_AND_RR_INTELLIGENCE و روش بک‌تست را نسخه‌گذاری کند. P1-01 تا P1-03 معیارهای FORECAST_MODEL_INTAKE و FORECAST_CONSISTENCY را به داده و fixtures قابل بازتولید وصل کنند. UX و نسخه‌بندی overlay در DESIGN_WORKSPACE_SPEC ثبت شود.

## ۱۱. محدودیت‌ها و نتیجهٔ معماری

ممیزی منبع بر فایل‌های اصلی و نمونه‌های منتخب هر ۱۳ مخزن متمرکز بود. شناسنامه و SHA از GitHub خوانده شد. تأیید کامل همهٔ شاخه‌های اندیکاتورها، همهٔ خانواده‌های strategy در مسیرهای وب و اندروید، سازگاری Pine، کارایی زیر بار، رفتار cPanel زنده، و مجوز هر وابستگی و وزن انجام نشده است. برای پرونده‌های مرجع، تست مشاهده‌شده با تست اجراشده فرق دارد. مقایسهٔ عملکرد روی برنت، طلا و فارکس، ادعای برتری یا امتیازدهی مدل‌ها به benchmark وابسته است.

معماری پیشنهادی سه موتور فعلی را نگه می‌دارد. دادهٔ بازار و تحلیل در هویت سری مستقل بماند. Forecast مسیر، عدم قطعیت و شواهد را با قرارداد نسخه‌دار ثبت کند. Strategy مسیر را تغییر ندهد و معامله را فقط با ابطال و هدف واقعی و هزینهٔ شفاف بپذیرد. اصلاح‌های P0 شرط پذیرش توصیه‌های مدل و UI هستند.

### وضعیت اجرای تست و استقرار

در Run شمارهٔ 47571293207 برای همان SHA، مرحلهٔ Web Parity & Chronos-2 Architecture Tests و مرحلهٔ Android Unit & Robolectric Tests هر دو success هستند. مرحلهٔ Deploy Web Package to cPanel نیز success ثبت کرده است. این شاهد اجرای CI و موفقیت مرحلهٔ deploy است. smoke test مستقل روی URL مستقر و تراکنش واقعی MariaDB انجام نشد. اجرای محلی Node 24.22.3 روی کپی ناقص، خطاهای ENOENT و ERR_MODULE_NOT_FOUND برای فایل‌های منتقل‌نشده ثبت کرد و برای رد یا تأیید سورس قابل استفاده نیست. هیچ مدل خارجی یا Benchmark مشترکی اجرا نشد.

[جزئیات Run](https://github.com/manidigit/CHART/actions/runs/47571293207) · [مقاله Kronos](https://arxiv.org/abs/2508.02739) · [متن Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)

### پیاده‌سازی P0-01

ارسال تکراری با همان محتوای اصلی پذیرفته می‌شود. محتوای متفاوت با همان شناسه پاسخ HTTP 409 می‌گیرد و کل دسته برگردانده می‌شود. تغییر ترتیب کلیدها و دو فیلد مشتق‌شدهٔ `syncedToCloud` و `evaluationDetails` تعارض محسوب نمی‌شوند. نسخهٔ ثبت‌شده حفظ می‌شود. خواندن آرشیو قدیمی فایل همچنان برقرار است. در صورت قطع MariaDB، درخواست نوشتن پاسخ 503 می‌گیرد تا ثبت موازی ایجاد نشود. محدودیت نمایش همچنان ۱۲۰ پیش‌بینی و ۲۴۰ رخداد آخر است.

### پیگیری اجرای وب

- آزمون CI با MariaDB جداگانه، ارسال هم‌زمان دو نسخه، تکرار نسخهٔ پذیرفته‌شده و بازگشت دستهٔ متعارض را پوشش می‌دهد.
- آرشیو برای نمایش کندل واقعی، هویت نماد، منبع، تایم‌فریم و مبنای قیمت را از پاسخ سرور بررسی می‌کند. رتبه‌بندی نشست‌های دارای مبنای قیمت ناسازگار را کنار می‌گذارد.
- نشست مدل‌های درخواست‌شده را پیش از اجرا تعیین می‌کند. مقایسه تعداد مدل‌های درخواست‌شده، موفق و نمایان را جدا نشان می‌دهد.
- پس از استقرار، CI فایل‌های عمومی سایت را با فایل‌های همان نسخه مقایسه می‌کند.

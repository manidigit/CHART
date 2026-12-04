-- ============================================================================
-- Migration 006: Expand US Equities Catalog (+15 Non-Duplicate Symbols, 79->94)
-- Active Provider: tvdatafeed (TradingView) | Idempotent INSERT IGNORE
-- ============================================================================

INSERT IGNORE INTO chart_series
(chart_id, symbol_code, display_name_en, display_name_fa, price_decimals, default_provider_id, default_timeframe)
VALUES
('chart_laes_stock', 'LAES', 'SEALSQ Corp',                'سهام سیل‌اس‌کیو (LAES)',          2, 'tvdatafeed', 'M15'),
('chart_arqq_stock', 'ARQQ', 'Arqit Quantum Inc.',         'سهام آرکیت کوانتوم (ARQQ)',       2, 'tvdatafeed', 'M15'),
('chart_btq_stock',  'BTQ',  'BTQ Technologies Corp.',     'سهام بی‌تی‌کیو تکنولوژیز (BTQ)',   2, 'tvdatafeed', 'M15'),
('chart_net_stock',  'NET',  'Cloudflare, Inc.',           'سهام کلادفلر (NET)',              2, 'tvdatafeed', 'M15'),
('chart_zs_stock',   'ZS',   'Zscaler, Inc.',              'سهام زی‌اسکیلر (ZS)',             2, 'tvdatafeed', 'M15'),
('chart_panw_stock', 'PANW', 'Palo Alto Networks, Inc.',   'سهام پالو آلتو نتورکس (PANW)',     2, 'tvdatafeed', 'M15'),
('chart_stx_stock',  'STX',  'Seagate Technology Holdings','سهام سی‌گیت (STX)',               2, 'tvdatafeed', 'M15'),
('chart_wdc_stock',  'WDC',  'Western Digital Corporation','سهام وسترن دیجیتال (WDC)',        2, 'tvdatafeed', 'M15'),
('chart_abnb_stock', 'ABNB', 'Airbnb, Inc.',               'سهام ایربی‌ان‌بی (ABNB)',         2, 'tvdatafeed', 'M15'),
('chart_dash_stock', 'DASH', 'DoorDash, Inc.',             'سهام دوردش (DASH)',               2, 'tvdatafeed', 'M15'),
('chart_hum_stock',  'HUM',  'Humana Inc.',                'سهام هیومانا (HUM)',              2, 'tvdatafeed', 'M15'),
('chart_veev_stock', 'VEEV', 'Veeva Systems Inc.',         'سهام ویوا سیستمز (VEEV)',         2, 'tvdatafeed', 'M15'),
('chart_cohr_stock', 'COHR', 'Coherent Corp.',             'سهام کوهرنت (COHR)',              2, 'tvdatafeed', 'M15'),
('chart_cien_stock', 'CIEN', 'Ciena Corporation',          'سهام سینا (CIEN)',                2, 'tvdatafeed', 'M15'),
('chart_ual_stock',  'UAL',  'United Airlines Holdings',   'سهام یونایتد ایرلاینز (UAL)',      2, 'tvdatafeed', 'M15');

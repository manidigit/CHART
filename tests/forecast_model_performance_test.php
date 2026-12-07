<?php
declare(strict_types=1);

require_once __DIR__ . '/../host_subdomain/api/v1/algorithms/ForecastModelPerformance.php';

require_once __DIR__ . '/../host_subdomain/api/v1/algorithms/LegacyForecastLedgerIdentity.php';

$legacyRecord = ['forecastHash' => str_repeat('a', 64), 'batchId' => 'original', 'path' => [['close' => 100]]];
ci_check_legacy_record($legacyRecord, ['syncedToCloud' => true] + array_reverse($legacyRecord, true), false);
$legacyEvent = ['eventHash' => str_repeat('b', 64), 'evaluationOutcome' => 'HIT'];
ci_check_legacy_record($legacyEvent, $legacyEvent + ['evaluationDetails' => ['score' => 1]], true);
foreach ([[$legacyRecord, ['batchId' => 'replacement'], false], [$legacyEvent, ['evaluationOutcome' => 'MISS'], true]] as [$record, $change, $isEvent]) {
    try {
        ci_check_legacy_record($record, $change + $record, $isEvent);
        throw new RuntimeException('Expected immutable ledger conflict');
    } catch (DomainException) {
        // The original record has a different identity.
    }
}

$points = [
    ['openTimeUtcMs' => 1000, 'q10' => 95, 'q50' => 104, 'q90' => 110],
    ['openTimeUtcMs' => 2000, 'q10' => 98, 'q50' => 102, 'q90' => 105],
];
$actual = [1000 => 102.0, 2000 => 106.0];
$expected = ['errorPct' => 3, 'directionPct' => 50, 'coveragePct' => 50, 'widthPct' => 11];
$score = ci_score_forecast_path($points, $actual, 100.0);
foreach ($expected as $metric => $value) {
    if ($score === null || abs($score[$metric] - $value) > 1e-10) {
        throw new RuntimeException("Unexpected forecast metric: $metric");
    }
}
if (ci_score_forecast_path($points, [1000 => 102.0], 100.0) !== null
    || ci_score_forecast_path(array_reverse($points), $actual, 100.0) !== null
    || ci_score_forecast_path($points, $actual, 0.0) !== null) {
    throw new RuntimeException('An invalid or incomplete path was scored');
}
echo "Forecast performance metrics passed\n";

if ($dsn = getenv('CI_FORECAST_TEST_DSN')) {
    $db = new PDO($dsn, 'root', 'forecast-test', [PDO::ATTR_EMULATE_PREPARES => false]);
    $db->exec("CREATE TEMPORARY TABLE prediction_forecast_sessions (
        username VARCHAR(64), session_id VARCHAR(40), session_json JSON, created_at_utc DATETIME
    )");
    $db->exec("CREATE TEMPORARY TABLE candles (
        chart_id VARCHAR(64), provider_id VARCHAR(32), timeframe VARCHAR(8), open_time_utc BIGINT,
        close_price DECIMAL(15,5), is_closed TINYINT
    )");
    $db->exec("INSERT INTO candles VALUES
        ('chart_spotbrent_main', 'tvdatafeed', 'M15', 1000, 102, 1),
        ('chart_spotbrent_main', 'tvdatafeed', 'M15', 2000, 106, 1),
        ('chart_spotbrent_main', 'legacy', 'M15', 2000, 900, 1)");
    $session = [
        'symbol' => 'SPOTBRENT', 'timeframe' => 'M15', 'provider' => 'tvdatafeed',
        'horizonBars' => 2, 'anchorOpenTimeUtcMs' => 500, 'anchorClose' => 100,
        'runs' => [
            ['modelId' => 'a', 'modelName' => 'A', 'version' => '1', 'status' => 'SUCCESS', 'points' => $points],
            ['modelId' => 'b', 'modelName' => 'B', 'version' => '1', 'status' => 'SUCCESS', 'points' => [
                ['openTimeUtcMs' => 1000, 'q10' => 100, 'q50' => 102, 'q90' => 105],
                ['openTimeUtcMs' => 2000, 'q10' => 104, 'q50' => 106, 'q90' => 108],
            ]],
        ],
    ];
    $insert = $db->prepare('INSERT INTO prediction_forecast_sessions VALUES (?, ?, ?, ?)');
    $insert->execute(['owner', '1', json_encode($session, JSON_THROW_ON_ERROR), '2026-01-01 01:00:00']);
    $insert->execute(['owner', '2', json_encode($session, JSON_THROW_ON_ERROR), '2026-01-01 02:00:00']);
    $insert->execute(['other', '3', json_encode($session, JSON_THROW_ON_ERROR), '2026-01-01 03:00:00']);
    $missing = $session;
    $missing['anchorOpenTimeUtcMs'] = 2500;
    foreach ($missing['runs'] as &$run) {
        foreach ($run['points'] as &$point) $point['openTimeUtcMs'] += 3000;
        unset($point);
    }
    unset($run);
    $insert->execute(['owner', '4', json_encode($missing, JSON_THROW_ON_ERROR), '2026-01-01 04:00:00']);
    $wrongBasis = $session + ['priceBasis' => 'WRONG_BASIS'];
    $insert->execute(['owner', '5', json_encode($wrongBasis, JSON_THROW_ON_ERROR), '2026-01-01 05:00:00']);
    $report = ci_forecast_model_performance($db, 'owner', 'SPOTBRENT', 'M15', 2, 50);
    if ($report['examined'] !== 3 || $report['compared'] !== 1 || $report['duplicates'] !== 1
        || $report['unavailable'] !== 1 || $report['models'][0]['name'] !== 'B'
        || $report['models'][0]['errorPct'] != 0 || $report['models'][1]['errorPct'] != 3) {
        throw new RuntimeException('Unexpected ranking or archive sample selection');
    }
    echo "Forecast performance MariaDB integration passed\n";
}

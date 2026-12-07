<?php
declare(strict_types=1);

use ChartIntelligence\Providers\ProviderCatalog;

require_once __DIR__ . '/../providers/ProviderCatalog.php';

function ci_score_forecast_path(array $points, array $actual, float $anchor): ?array
{
    if ($anchor <= 0 || !is_finite($anchor) || !$points) return null;

    $error = $width = $direction = $coverage = 0;
    $previousForecast = $previousActual = $anchor;
    $previousTime = 0;
    foreach ($points as $point) {
        $time = (int) ($point['openTimeUtcMs'] ?? 0);
        $median = (float) ($point['q50'] ?? 0);
        $low = (float) ($point['q10'] ?? 0);
        $high = (float) ($point['q90'] ?? 0);
        $close = $actual[$time] ?? 0;
        if ($time <= $previousTime || min($close, $low, $median, $high) <= 0
            || !is_finite($close + $low + $median + $high) || $low > $median || $median > $high) return null;

        $error += abs($median - $close);
        $width += $high - $low;
        $direction += ($median <=> $previousForecast) === ($close <=> $previousActual) ? 1 : 0;
        $coverage += $close >= $low && $close <= $high ? 1 : 0;
        $previousForecast = $median;
        $previousActual = $close;
        $previousTime = $time;
    }
    $count = count($points);
    return [
        'errorPct' => 100 * $error / ($count * $anchor),
        'directionPct' => 100 * $direction / $count,
        'coveragePct' => 100 * $coverage / $count,
        'widthPct' => 100 * $width / ($count * $anchor),
    ];
}

function ci_forecast_model_performance(PDO $pdo, string $username, string $symbol, string $timeframe, int $horizon, int $limit): array
{
    $provider = 'tvdatafeed';
    $chartId = ProviderCatalog::resolveChartId($symbol);
    $priceBasis = ProviderCatalog::resolvePriceBasis($symbol, $provider);
    $query = $pdo->prepare(
        "SELECT JSON_REMOVE(session_json, '$.snapshot') AS summary
         FROM prediction_forecast_sessions WHERE username = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.symbol')) = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.timeframe')) = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.provider')) = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.horizonBars')) = ?
          AND COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.priceBasis')), 'null'), 'MID_OHLC') IN ('MID_OHLC', ?)
          AND JSON_LENGTH(JSON_EXTRACT(session_json, '$.runs')) > 1
         ORDER BY created_at_utc DESC, session_id DESC LIMIT " . $limit
    );
    $query->execute([$username, $symbol, $timeframe, $provider, (string) $horizon, $priceBasis]);
    $candles = $pdo->prepare(
        "SELECT open_time_utc, close_price FROM candles
         WHERE chart_id = ? AND provider_id = ? AND timeframe = ? AND is_closed = 1
           AND open_time_utc IN (" . implode(',', array_fill(0, $horizon, '?')) . ")"
    );
    $models = $anchors = [];
    $examined = $compared = $unavailable = $different = $incomplete = $duplicates = 0;
    while (($json = $query->fetchColumn()) !== false) {
        $session = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        $examined++;
        $runs = [];
        foreach ($session['runs'] as $run) {
            $key = $run['modelId'] . '@' . ($run['version'] ?? '');
            $runs[$key] = $run;
        }
        if (!$models) {
            foreach ($runs as $key => $run) {
                $models[$key] = [
                    'name' => $run['modelName'] ?? $run['modelId'], 'version' => $run['version'] ?? '',
                    'executionCount' => 0, 'errorPct' => 0, 'directionPct' => 0, 'coveragePct' => 0, 'widthPct' => 0,
                ];
            }
        }
        if (array_diff_key($runs, $models) || array_diff_key($models, $runs)) {
            $different++;
            continue;
        }
        $anchorTime = (int) $session['anchorOpenTimeUtcMs'];
        if (isset($anchors[$anchorTime])) {
            $duplicates++;
            continue;
        }
        $anchors[$anchorTime] = true;
        $times = null;
        $valid = true;
        foreach ($runs as $key => $run) {
            if ($run['status'] !== 'SUCCESS' || count($run['points']) !== $horizon) {
                $valid = false;
                continue;
            }
            $models[$key]['executionCount']++;
            $runTimes = array_map(static fn(array $point): int => (int) ($point['openTimeUtcMs'] ?? 0), $run['points']);
            $times ??= $runTimes;
            if ($runTimes !== $times || min($runTimes) <= $anchorTime || count(array_unique($runTimes)) !== $horizon) {
                $valid = false;
            }
        }
        if (!$valid || $times === null) {
            $incomplete++;
            continue;
        }
        $candles->execute([$chartId, $provider, $timeframe, ...$times]);
        $actual = array_map('floatval', $candles->fetchAll(PDO::FETCH_KEY_PAIR));
        $candles->closeCursor();
        if (count($actual) !== $horizon) {
            $unavailable++;
            continue;
        }
        $scores = [];
        foreach ($runs as $key => $run) {
            $score = ci_score_forecast_path($run['points'], $actual, (float) $session['anchorClose']);
            if ($score === null) break;
            $scores[$key] = $score;
        }
        if (count($scores) !== count($models)) {
            $incomplete++;
            continue;
        }
        $compared++;
        foreach ($scores as $key => $score) {
            foreach ($score as $metric => $value) $models[$key][$metric] += $value;
        }
    }
    foreach ($models as &$model) {
        foreach (['errorPct', 'directionPct', 'coveragePct', 'widthPct'] as $metric) {
            $model[$metric] = $compared ? $model[$metric] / $compared : null;
        }
    }
    unset($model);
    if ($compared) {
        uasort($models, static fn(array $a, array $b): int => $a['errorPct'] <=> $b['errorPct']
            ?: $b['directionPct'] <=> $a['directionPct']);
    }
    return compact('symbol', 'provider', 'timeframe', 'horizon', 'limit', 'examined', 'compared',
        'unavailable', 'different', 'incomplete', 'duplicates') + ['models' => array_values($models)];
}

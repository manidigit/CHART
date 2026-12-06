<?php
declare(strict_types=1);

require_once __DIR__ . '/../host_subdomain/api/v1/algorithms/ForecastModelPerformance.php';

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

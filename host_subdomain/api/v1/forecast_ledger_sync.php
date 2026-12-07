<?php
declare(strict_types=1);

require_once __DIR__ . '/core/ApiEnvelope.php';
require_once __DIR__ . '/core/Database.php';
require_once __DIR__ . '/algorithms/LegacyForecastLedgerIdentity.php';

use ChartIntelligence\Core\ApiEnvelope;
use ChartIntelligence\Core\Database;

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    ApiEnvelope::sendCorsAndSecurityHeaders('GET, POST, OPTIONS');
    exit;
}

ApiEnvelope::sendCorsAndSecurityHeaders('GET, POST, OPTIONS');
header('Content-Type: application/json; charset=utf-8');

$pdo = Database::getPdo();
$sessionsFile = dirname(__DIR__, 2) . '/config/sessions.local.json';
$ledgerFile = dirname(__DIR__, 2) . '/config/forecast_ledger.local.json';

const MAX_CLOUD_LEDGER_ENTRIES = 120;
const MAX_CLOUD_LIFECYCLE_EVENTS = 240;

if ($pdo !== null) {
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS prediction_ledger_entries (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(64) NOT NULL DEFAULT 'owner',
            forecast_hash CHAR(64) NOT NULL,
            prev_forecast_hash CHAR(64) NOT NULL,
            seq INT UNSIGNED NOT NULL DEFAULT 1,
            batch_id VARCHAR(96) NOT NULL DEFAULT '',
            symbol_code VARCHAR(32) NOT NULL,
            timeframe VARCHAR(16) NOT NULL,
            horizon_bars INT NOT NULL DEFAULT 30,
            model_id VARCHAR(64) NOT NULL DEFAULT 'AUTO',
            anchor_open_time_utc_ms BIGINT NOT NULL DEFAULT 0,
            recorded_at_utc_ms BIGINT NOT NULL DEFAULT 0,
            entry_json MEDIUMTEXT NOT NULL,
            updated_at_utc DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_pred_ledger_user_hash (username, forecast_hash),
            INDEX idx_pred_ledger_user_rec (username, recorded_at_utc_ms),
            INDEX idx_pred_ledger_sym_tf (symbol_code, timeframe, anchor_open_time_utc_ms)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS prediction_ledger_lifecycle (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(64) NOT NULL DEFAULT 'owner',
            event_hash CHAR(64) NOT NULL,
            prev_event_hash CHAR(64) NOT NULL,
            forecast_hash CHAR(64) NOT NULL,
            seq INT UNSIGNED NOT NULL DEFAULT 1,
            symbol_code VARCHAR(32) NOT NULL,
            timeframe VARCHAR(16) NOT NULL,
            horizon_step INT NOT NULL DEFAULT 0,
            lifecycle_status VARCHAR(24) NOT NULL,
            evaluation_outcome VARCHAR(24) NOT NULL,
            recorded_at_utc_ms BIGINT NOT NULL DEFAULT 0,
            event_json MEDIUMTEXT NOT NULL,
            updated_at_utc DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_pred_lc_user_hash (username, event_hash),
            INDEX idx_pred_lc_user_rec (username, recorded_at_utc_ms),
            INDEX idx_pred_lc_fc_hash (username, forecast_hash, horizon_step)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS prediction_lifecycle_events (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            event_uuid VARCHAR(64) NOT NULL UNIQUE,
            run_uuid VARCHAR(64) NULL,
            forecast_hash CHAR(64) NOT NULL,
            symbol_code VARCHAR(32) NOT NULL,
            timeframe VARCHAR(16) NOT NULL,
            horizon_step INT NOT NULL DEFAULT 0,
            lifecycle_status VARCHAR(24) NOT NULL,
            evaluation_outcome VARCHAR(24) NOT NULL,
            reason VARCHAR(255) NOT NULL DEFAULT '',
            observed_close DECIMAL(18,8) NULL,
            prev_event_hash CHAR(64) NOT NULL,
            event_hash CHAR(64) NOT NULL,
            recorded_at_utc_ms BIGINT NOT NULL,
            INDEX idx_pred_lc_hash (forecast_hash, horizon_step),
            INDEX idx_pred_lc_sym (symbol_code, timeframe, recorded_at_utc_ms)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (\Throwable) {}
}

$sessionAction = (string) ($_GET['action'] ?? '');
$isSessionRequest = in_array($sessionAction, ['save_session', 'get_session', 'list_sessions', 'model_performance'], true);
$rawBody = $isSessionRequest
    ? file_get_contents('php://input', false, null, 0, 4 * 1024 * 1024 + 1)
    : file_get_contents('php://input');
if ($isSessionRequest && is_string($rawBody) && strlen($rawBody) > 4 * 1024 * 1024) {
    ApiEnvelope::sendError('SESSION_TOO_LARGE', 'error_invalid_parameters', 413);
}
$payload = is_string($rawBody) && $rawBody !== '' ? (json_decode($rawBody, true) ?? []) : [];

$token = $isSessionRequest ? '' : trim((string) ($payload['session_token'] ?? ($_GET['token'] ?? '')));
if ($token === '') {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+(\S+)/i', $authHeader, $matches)) {
        $token = $matches[1];
    }
}

$nowUtc = gmdate('Y-m-d H:i:s');
$username = null;

if ($token !== '') {
    if ($pdo !== null) {
        try {
            $stmt = $pdo->prepare("SELECT username FROM user_sessions WHERE token = :t AND expires_at_utc > :now LIMIT 1");
            $stmt->execute([':t' => $token, ':now' => $nowUtc]);
            $row = $stmt->fetch();
            if ($row && !empty($row['username'])) {
                $username = (string) $row['username'];
            }
        } catch (\Throwable) {}
    }

    if ($username === null && is_file($sessionsFile)) {
        $sData = json_decode((string) file_get_contents($sessionsFile), true);
        if (is_array($sData) && isset($sData[$token])) {
            $s = $sData[$token];
            if (isset($s['expires_ts']) && (int) $s['expires_ts'] > time()) {
                $username = (string) ($s['username'] ?? '');
            }
        }
    }
}

$ownerRegistered = false;
if ($pdo !== null) {
    try {
        $uStmt = $pdo->query("SELECT 1 FROM users WHERE role = 'owner' LIMIT 1");
        if ($uStmt && $uStmt->fetch()) {
            $ownerRegistered = true;
        }
    } catch (\Throwable) {}
}
$ownerFile = dirname(__DIR__, 2) . '/config/owner.local.json';
if (!$ownerRegistered && is_file($ownerFile)) {
    $ownerData = json_decode((string) @file_get_contents($ownerFile), true);
    if (is_array($ownerData) && !empty($ownerData['username'])) {
        $ownerRegistered = true;
    }
}

if ($username === null || $username === '') {
    if ($ownerRegistered || $isSessionRequest) {
        ApiEnvelope::sendError('UNAUTHORIZED', 'error_invalid_credentials', 401);
    }
    $username = 'owner';
}


if ($isSessionRequest) {
    $method = $_SERVER['REQUEST_METHOD'];
    $expectedMethod = $sessionAction === 'save_session' ? 'POST' : 'GET';
    if ($method !== $expectedMethod) {
        ApiEnvelope::sendError('METHOD_NOT_ALLOWED', 'error_invalid_parameters', 405);
    }
    if ($pdo === null) {
        ApiEnvelope::sendError('SESSION_STORAGE_UNAVAILABLE', 'error_server_error', 503);
    }
    $session = $payload['session'] ?? null;
    $sessionId = $method === 'POST' ? ($session['sessionId'] ?? null) : ($_GET['id'] ?? null);
    if (in_array($sessionAction, ['save_session', 'get_session'], true) && (!is_string($sessionId) || !preg_match('/\A[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\z/', $sessionId))) {
        ApiEnvelope::sendError('INVALID_SESSION_ID', 'error_invalid_parameters', 400);
    }
    if ($method === 'POST') {
        $runs = $session['runs'] ?? null;
        $horizon = $session['horizonBars'] ?? null;
        $inputHash = $session['inputHash'] ?? null;
        if (($session['schemaVersion'] ?? null) !== 1 || ($session['mode'] ?? null) !== 'LIVE' ||
            !is_int($horizon) || $horizon < 1 || $horizon > 120 ||
            !is_string($inputHash) || !preg_match('/\A[0-9a-f]{64}\z/', $inputHash) ||
            !is_array($session['snapshot']['candles'] ?? null) || !$session['snapshot']['candles'] ||
            !is_int($session['anchorOpenTimeUtcMs'] ?? null) || $session['anchorOpenTimeUtcMs'] <= 0 ||
            !is_array($runs) || count($runs) < 1 || count($runs) > 64 ||
            !is_string($session['note'] ?? null) || strlen($session['note']) > 2000) {
            ApiEnvelope::sendError('INVALID_FORECAST_SESSION', 'error_invalid_parameters', 400);
        }
        $ids = [];
        foreach ($runs as $run) {
            $id = $run['modelId'] ?? null;
            $status = $run['status'] ?? null;
            $points = $run['points'] ?? null;
            if (!is_string($id) || !preg_match('/\A[a-zA-Z0-9_-]{1,64}\z/', $id) ||
                in_array($id, $ids, true) || !in_array($status, ['SUCCESS', 'FAILED', 'SKIPPED'], true) ||
                ($run['inputHash'] ?? null) !== $inputHash || !is_array($points) ||
                count($points) !== ($status === 'SUCCESS' ? $horizon : 0)) {
                ApiEnvelope::sendError('INVALID_MODEL_RUN', 'error_invalid_parameters', 400);
            }
            $ids[] = $id;
        }
        if (($session['requestedModelIds'] ?? null) !== $ids) {
            ApiEnvelope::sendError('INVALID_MODEL_SET', 'error_invalid_parameters', 400);
        }
    }

    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS prediction_forecast_sessions (
            username VARCHAR(64) NOT NULL,
            session_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            payload_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            session_json MEDIUMTEXT NOT NULL,
            created_at_utc DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (username, session_id),
            INDEX idx_forecast_session_user_date (username, created_at_utc)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        if ($sessionAction === 'model_performance') {
            $symbol = strtoupper(trim((string) ($_GET['symbol'] ?? '')));
            $timeframe = strtoupper(trim((string) ($_GET['timeframe'] ?? '')));
            $horizon = (int) ($_GET['horizon'] ?? 0);
            $limit = (int) ($_GET['limit'] ?? 50);
            if (!preg_match('/\A[A-Z0-9._:-]{1,64}\z/', $symbol) ||
                !in_array($timeframe, ['M15', 'M30', 'H1', 'H4', 'D1', 'W1'], true) ||
                $horizon < 1 || $horizon > 120 || !in_array($limit, [50, 100], true)) {
                ApiEnvelope::sendError('INVALID_PERFORMANCE_FILTERS', 'error_invalid_parameters', 400);
            }
            require_once __DIR__ . '/algorithms/ForecastModelPerformance.php';
            ApiEnvelope::sendSuccess(
                ci_forecast_model_performance($pdo, $username, $symbol, $timeframe, $horizon, $limit),
                'status_forecast_ledger_synced'
            );
        }
        if ($sessionAction === 'list_sessions') {
            $page = max(0, min(100000, (int) ($_GET['page'] ?? 0)));
            $offset = $page * 20;
            $query = substr(trim((string) ($_GET['q'] ?? '')), 0, 400);
            $symbol = strtoupper(substr(trim((string) ($_GET['symbol'] ?? '')), 0, 64));
            $timeframe = strtoupper(substr(trim((string) ($_GET['timeframe'] ?? '')), 0, 16));
            $dimensions = $pdo->prepare(
                "SELECT DISTINCT JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.symbol')) AS symbol,
                    JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.timeframe')) AS timeframe
                 FROM prediction_forecast_sessions WHERE username = ?"
            );
            $dimensions->execute([$username]);
            $pairs = $dimensions->fetchAll(\PDO::FETCH_ASSOC);
            $symbols = array_values(array_unique(array_filter(array_column($pairs, 'symbol'))));
            $timeframes = array_values(array_unique(array_filter(array_column($pairs, 'timeframe'))));
            sort($symbols, SORT_NATURAL);
            sort($timeframes, SORT_NATURAL);
            $list = $pdo->prepare(
                "SELECT JSON_REMOVE(session_json, '$.snapshot', '$.runs') AS summary
                 FROM prediction_forecast_sessions WHERE username = ?
                 AND (? = '' OR UPPER(JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.symbol'))) = ?)
                 AND (? = '' OR UPPER(JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.timeframe'))) = ?)
                 AND LOCATE(LOWER(?), LOWER(CONCAT_WS(' ',
                     JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.symbol')),
                     JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.timeframe')),
                     JSON_UNQUOTE(JSON_EXTRACT(session_json, '$.note'))
                 ))) > 0
                 ORDER BY created_at_utc DESC, session_id DESC LIMIT 21 OFFSET " . $offset
            );
            $list->execute([$username, $symbol, $symbol, $timeframe, $timeframe, $query]);
            $rows = $list->fetchAll(\PDO::FETCH_COLUMN);
            ApiEnvelope::sendSuccess([
                'sessions' => array_map(static function ($row) {
                    return json_decode($row, true, 512, JSON_THROW_ON_ERROR);
                }, array_slice($rows, 0, 20)),
                'hasMore' => count($rows) > 20,
                'filters' => ['symbols' => $symbols, 'timeframes' => $timeframes],
            ], 'status_forecast_ledger_synced');
        }
        if ($method === 'POST') {
            $json = json_encode($session, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
            $hash = hash('sha256', $json);
            $insert = $pdo->prepare(
                'INSERT INTO prediction_forecast_sessions (username, session_id, payload_hash, session_json)
                 VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE session_id = session_id'
            );
            $insert->execute([$username, $sessionId, $hash, $json]);
        }
        $find = $pdo->prepare(
            'SELECT payload_hash, session_json FROM prediction_forecast_sessions WHERE username = ? AND session_id = ?'
        );
        $find->execute([$username, $sessionId]);
        $stored = $find->fetch();
        if (!$stored) {
            ApiEnvelope::sendError('SESSION_NOT_FOUND', 'error_invalid_parameters', 404);
        }
        if ($method === 'POST') {
            if (!hash_equals($stored['payload_hash'], $hash)) {
                ApiEnvelope::sendError('SESSION_ID_CONFLICT', 'error_invalid_parameters', 409);
            }
            ApiEnvelope::sendSuccess(['sessionId' => $sessionId], 'status_forecast_ledger_synced');
        }
        ApiEnvelope::sendSuccess(
            ['session' => json_decode($stored['session_json'], true, 512, JSON_THROW_ON_ERROR)],
            'status_forecast_ledger_synced'
        );
    } catch (\Throwable $error) {
        error_log('Forecast session storage error: ' . $error->getMessage());
        ApiEnvelope::sendError('SESSION_STORAGE_UNAVAILABLE', 'error_server_error', 503);
    }
    exit;
}

function ci_load_cloud_ledger(?\PDO $pdo, string $username, string $ledgerFile, bool $capResult = true): array
{
    $entriesByHash = [];
    $eventsByHash = [];

    if ($pdo !== null) {
        try {
            $eStmt = $pdo->prepare("SELECT entry_json FROM prediction_ledger_entries WHERE username = :u ORDER BY recorded_at_utc_ms DESC, seq DESC LIMIT " . (MAX_CLOUD_LEDGER_ENTRIES * 2));
            $eStmt->execute([':u' => $username]);
            while ($row = $eStmt->fetch()) {
                $item = json_decode((string) ($row['entry_json'] ?? ''), true);
                if (is_array($item) && !empty($item['forecastHash'])) {
                    $item['syncedToCloud'] = true;
                    $entriesByHash[(string) $item['forecastHash']] = $item;
                }
            }

            $lStmt = $pdo->prepare("SELECT event_json FROM prediction_ledger_lifecycle WHERE username = :u ORDER BY recorded_at_utc_ms DESC, seq DESC LIMIT " . (MAX_CLOUD_LIFECYCLE_EVENTS * 2));
            $lStmt->execute([':u' => $username]);
            while ($row = $lStmt->fetch()) {
                $ev = json_decode((string) ($row['event_json'] ?? ''), true);
                if (is_array($ev) && !empty($ev['eventHash'])) {
                    $eventsByHash[(string) $ev['eventHash']] = $ev;
                }
            }
        } catch (\Throwable) {}
    }

    if (is_file($ledgerFile)) {
        $fbAll = json_decode((string) @file_get_contents($ledgerFile), true);
        $userBlock = is_array($fbAll) ? ($fbAll[$username] ?? (isset($fbAll['entries']) && ($fbAll['username'] ?? 'owner') === $username ? $fbAll : null)) : null;
        if (is_array($userBlock)) {
            foreach (($userBlock['entries'] ?? []) as $item) {
                if (is_array($item) && !empty($item['forecastHash'])) {
                    $item['syncedToCloud'] = true;
                    $entriesByHash[(string) $item['forecastHash']] ??= $item;
                }
            }
            foreach (($userBlock['lifecycle_events'] ?? []) as $ev) {
                if (is_array($ev) && !empty($ev['eventHash'])) {
                    $eventsByHash[(string) $ev['eventHash']] ??= $ev;
                }
            }
        }
    }

    $entries = array_values($entriesByHash);
    usort($entries, static function (array $a, array $b): int {
        $tA = (int) ($a['recordedAtUtcMs'] ?? $a['generatedAtUtcMs'] ?? 0);
        $tB = (int) ($b['recordedAtUtcMs'] ?? $b['generatedAtUtcMs'] ?? 0);
        if ($tA !== $tB) {
            return $tA <=> $tB;
        }
        return ((int) ($a['seq'] ?? 0)) <=> ((int) ($b['seq'] ?? 0));
    });
    if ($capResult && count($entries) > MAX_CLOUD_LEDGER_ENTRIES) {
        $entries = array_slice($entries, -MAX_CLOUD_LEDGER_ENTRIES);
    }

    $events = array_values($eventsByHash);
    usort($events, static function (array $a, array $b): int {
        $tA = (int) ($a['recordedAtUtcMs'] ?? 0);
        $tB = (int) ($b['recordedAtUtcMs'] ?? 0);
        if ($tA !== $tB) {
            return $tA <=> $tB;
        }
        return ((int) ($a['seq'] ?? 0)) <=> ((int) ($b['seq'] ?? 0));
    });
    if ($capResult && count($events) > MAX_CLOUD_LIFECYCLE_EVENTS) {
        $events = array_slice($events, -MAX_CLOUD_LIFECYCLE_EVENTS);
    }

    return [
        'entries' => $entries,
        'lifecycle_events' => $events,
    ];
}

$method = strtoupper($_SERVER['REQUEST_METHOD']);

if ($method === 'GET') {
    $loaded = ci_load_cloud_ledger($pdo, $username, $ledgerFile);
    ApiEnvelope::sendSuccess([
        'username' => $username,
        'entries' => $loaded['entries'],
        'lifecycle_events' => $loaded['lifecycle_events'],
        'entry_count' => count($loaded['entries']),
        'lifecycle_count' => count($loaded['lifecycle_events']),
        'updated_at_utc' => gmdate('Y-m-d\TH:i:s\Z'),
    ], 'status_forecast_ledger_loaded');
}

if ($method === 'POST') {
    $incomingEntries = is_array($payload['entries'] ?? null) ? $payload['entries'] : [];
    $incomingEvents = is_array($payload['lifecycle_events'] ?? null) ? $payload['lifecycle_events'] : [];

    if ($pdo === null) {
        ApiEnvelope::sendError('LEGACY_LEDGER_STORAGE_UNAVAILABLE', 'error_server_error', 503);
    }

    try {
        $existing = ci_load_cloud_ledger($pdo, $username, $ledgerFile, false);
        $entriesByHash = [];
        foreach ($existing['entries'] as $e) {
            if (is_array($e) && !empty($e['forecastHash'])) {
                $entriesByHash[(string) $e['forecastHash']] = $e;
            }
        }
        $entriesToWrite = [];
        foreach ($incomingEntries as $e) {
            if (!is_array($e) || empty($e['forecastHash'])) {
                continue;
            }
            $hash = is_string($e['forecastHash']) ? trim($e['forecastHash']) : '';
            if ($hash === '' || strlen($hash) > 64) {
                throw new \InvalidArgumentException('Invalid forecast hash');
            }
            $e['forecastHash'] = $hash;
            $e['syncedToCloud'] = true;
            if (isset($entriesByHash[$hash])) {
                ci_check_legacy_record($entriesByHash[$hash], $e, false);
            } else {
                $entriesByHash[$hash] = $e;
            }
            $entriesToWrite[$hash] = $entriesByHash[$hash];
        }

        $eventsByHash = [];
        foreach ($existing['lifecycle_events'] as $ev) {
            if (is_array($ev) && !empty($ev['eventHash'])) {
                $eventsByHash[(string) $ev['eventHash']] = $ev;
            }
        }
        $eventsToWrite = [];
        foreach ($incomingEvents as $ev) {
            if (!is_array($ev) || empty($ev['eventHash'])) {
                continue;
            }
            $eHash = is_string($ev['eventHash']) ? trim($ev['eventHash']) : '';
            if ($eHash === '' || strlen($eHash) > 64) {
                throw new \InvalidArgumentException('Invalid lifecycle hash');
            }
            $ev['eventHash'] = $eHash;
            if (isset($eventsByHash[$eHash])) {
                ci_check_legacy_record($eventsByHash[$eHash], $ev, true);
            } else {
                $eventsByHash[$eHash] = $ev;
            }
            $eventsToWrite[$eHash] = $eventsByHash[$eHash];
        }

        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $pdo->beginTransaction();
        $eUpsert = $pdo->prepare("INSERT INTO prediction_ledger_entries
            (username, forecast_hash, prev_forecast_hash, seq, batch_id, symbol_code, timeframe, horizon_bars, model_id, anchor_open_time_utc_ms, recorded_at_utc_ms, entry_json, updated_at_utc)
            VALUES (:u, :fh, :pfh, :seq, :bid, :sym, :tf, :hb, :mid, :aot, :rec, :ej, :now)
            ON DUPLICATE KEY UPDATE id = id");

        $findEntry = $pdo->prepare('SELECT entry_json FROM prediction_ledger_entries WHERE username = ? AND forecast_hash = ? FOR UPDATE');
        ksort($entriesToWrite);
        foreach ($entriesToWrite as $hash => $item) {
            $eUpsert->execute([
                ':u' => $username,
                ':fh' => substr((string) ($item['forecastHash'] ?? ''), 0, 64),
                ':pfh' => substr((string) ($item['prevForecastHash'] ?? ''), 0, 64),
                ':seq' => (int) ($item['seq'] ?? 1),
                ':bid' => substr((string) ($item['batchId'] ?? ''), 0, 96),
                ':sym' => substr((string) ($item['symbolCode'] ?? 'XAUUSD'), 0, 32),
                ':tf' => substr((string) ($item['timeframe'] ?? 'M15'), 0, 16),
                ':hb' => (int) ($item['horizonBars'] ?? 30),
                ':mid' => substr((string) ($item['modelId'] ?? 'AUTO'), 0, 64),
                ':aot' => (int) ($item['anchorOpenTimeUtcMs'] ?? 0),
                ':rec' => (int) ($item['recordedAtUtcMs'] ?? $item['generatedAtUtcMs'] ?? 0),
                ':ej' => json_encode($item, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                ':now' => gmdate('Y-m-d H:i:s'),
            ]);
            $findEntry->execute([$username, $hash]);
            ci_check_legacy_record(json_decode($findEntry->fetchColumn(), true, 512, JSON_THROW_ON_ERROR), $item, false);
        }

        $lUpsert = $pdo->prepare("INSERT INTO prediction_ledger_lifecycle
            (username, event_hash, prev_event_hash, forecast_hash, seq, symbol_code, timeframe, horizon_step, lifecycle_status, evaluation_outcome, recorded_at_utc_ms, event_json, updated_at_utc)
            VALUES (:u, :eh, :peh, :fh, :seq, :sym, :tf, :hs, :ls, :eo, :rec, :evj, :now)
            ON DUPLICATE KEY UPDATE id = id");

        $auditLcUpsert = $pdo->prepare("INSERT IGNORE INTO prediction_lifecycle_events
            (event_uuid, run_uuid, forecast_hash, symbol_code, timeframe, horizon_step, lifecycle_status, evaluation_outcome, reason, observed_close, prev_event_hash, event_hash, recorded_at_utc_ms)
            VALUES (:eu, :ru, :fh, :sym, :tf, :hs, :ls, :eo, :rsn, :obs, :peh, :eh, :rec)");

        $findEvent = $pdo->prepare('SELECT event_json FROM prediction_ledger_lifecycle WHERE username = ? AND event_hash = ? FOR UPDATE');
        ksort($eventsToWrite);
        foreach ($eventsToWrite as $ev) {
            $eHash = substr((string) ($ev['eventHash'] ?? ''), 0, 64);
            $fHash = substr((string) ($ev['forecastHash'] ?? ''), 0, 64);
            $pHash = substr((string) ($ev['prevEventHash'] ?? ''), 0, 64);
            $sym = substr((string) ($ev['symbolCode'] ?? 'XAUUSD'), 0, 32);
            $tf = substr((string) ($ev['timeframe'] ?? 'M15'), 0, 16);
            $hs = (int) ($ev['horizonStep'] ?? 0);
            $ls = substr((string) ($ev['lifecycleStatus'] ?? 'ACTIVE'), 0, 24);
            $eo = substr((string) ($ev['evaluationOutcome'] ?? 'PENDING'), 0, 24);
            $rec = (int) ($ev['recordedAtUtcMs'] ?? 0);

            $lUpsert->execute([
                ':u' => $username,
                ':eh' => $eHash,
                ':peh' => $pHash,
                ':fh' => $fHash,
                ':seq' => (int) ($ev['seq'] ?? 1),
                ':sym' => $sym,
                ':tf' => $tf,
                ':hs' => $hs,
                ':ls' => $ls,
                ':eo' => $eo,
                ':rec' => $rec,
                ':evj' => json_encode($ev, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                ':now' => gmdate('Y-m-d H:i:s'),
            ]);

            $findEvent->execute([$username, $eHash]);
            ci_check_legacy_record(json_decode($findEvent->fetchColumn(), true, 512, JSON_THROW_ON_ERROR), $ev, true);

            $auditLcUpsert->execute([
                ':eu' => substr($username . ':' . $eHash, 0, 64),
                ':ru' => $fHash,
                ':fh' => $fHash,
                ':sym' => $sym,
                ':tf' => $tf,
                ':hs' => $hs,
                ':ls' => $ls,
                ':eo' => $eo,
                ':rsn' => substr((string) ($ev['reason'] ?? ''), 0, 255),
                ':obs' => isset($ev['observedClose']) && is_numeric($ev['observedClose']) ? (float) $ev['observedClose'] : null,
                ':peh' => $pHash,
                ':eh' => $eHash,
                ':rec' => $rec,
            ]);
        }

        $pdo->commit();
        $stored = ci_load_cloud_ledger($pdo, $username, $ledgerFile);
        $mergedEntries = $stored['entries'];
        $mergedEvents = $stored['lifecycle_events'];
    } catch (\InvalidArgumentException $error) {
        ApiEnvelope::sendError('INVALID_LEGACY_LEDGER_HASH', 'error_invalid_parameters', 400);
    } catch (\DomainException $error) {
        if ($pdo !== null && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        ApiEnvelope::sendError('LEGACY_LEDGER_CONFLICT', 'error_invalid_parameters', 409);
    } catch (\Throwable $error) {
        if ($pdo !== null && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('Legacy forecast ledger storage error: ' . $error->getMessage());
        ApiEnvelope::sendError('LEGACY_LEDGER_STORAGE_UNAVAILABLE', 'error_server_error', 503);
    }

    ApiEnvelope::sendSuccess([
        'synced' => true,
        'saved_in_database' => true,
        'username' => $username,
        'entries' => $mergedEntries,
        'lifecycle_events' => $mergedEvents,
        'entry_count' => count($mergedEntries),
        'lifecycle_count' => count($mergedEvents),
        'updated_at_utc' => $nowIso,
    ], 'status_forecast_ledger_synced');
}

ApiEnvelope::sendError('METHOD_NOT_ALLOWED', 'error_invalid_parameters', 405);

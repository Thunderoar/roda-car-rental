<?php
declare(strict_types=1);

const RODA_DATABASE_CONTENTION = [1040, 1203, 1205, 1213, 1226, 1969, 3024];
const RODA_DATABASE_DISCONNECTED = [1047, 1053, 1158, 1159, 1160, 1161, 1927, 2002, 2003, 2006, 2013, 2055];
const RODA_DATABASE_CONNECT_RETRY = [2002, 2003, 2006, 2013, 2055];
const RODA_LOCK_SENSITIVE_WRITES = [
    'create-booking', 'cancel-booking', 'pay-submit', 'verify-submit', 'booking-licence-update',
    'verify-evidence-submit', 'staff-verify-evidence-request', 'staff-verify', 'staff-booking',
    'staff-payment', 'staff-journey', 'staff-fleet-maintenance', 'staff-fleet-save',
];

function rodaDatabaseErrorCode(Throwable $error): int
{
    return $error instanceof PDOException ? (int) ($error->errorInfo[1] ?? 0) : 0;
}

function rodaDatabaseConnection(string $action = ''): PDO
{
    $started = hrtime(true);
    try {
        $connection = db();
    } catch (PDOException $error) {
        if (!in_array(rodaDatabaseErrorCode($error), RODA_DATABASE_CONNECT_RETRY, true)
            || hrtime(true) - $started > 500_000_000) {
            throw $error;
        }
        // The connection failed before any request statement could execute.
        usleep(random_int(90_000, 160_000));
        $connection = db();
    }
    if (in_array($action, RODA_LOCK_SENSITIVE_WRITES, true)) {
        // Limit this request's idle wait on a conflicting transaction.
        $connection->exec('SET SESSION innodb_lock_wait_timeout = 4');
    }
    return $connection;
}

function rodaDatabaseLogDirectory(): ?string
{
    $servedRoot = (string) ($_SERVER['DOCUMENT_ROOT'] ?? '');
    $documentRoot = $servedRoot !== '' ? realpath($servedRoot) : false;
    if (!$documentRoot || $documentRoot === DIRECTORY_SEPARATOR) return null;

    $configured = getenv('RODA_DB_LOG_DIR');
    if (is_string($configured) && $configured !== '') {
        $directory = realpath($configured);
    } elseif ($documentRoot === __DIR__) {
        $outside = dirname($documentRoot) . '/roda-runtime';
        if (!is_dir($outside)) @mkdir($outside, 0700);
        $directory = realpath($outside);
    } else {
        // Keep local Apache logs in their existing location for subdirectory installs.
        return null;
    }
    if (!$directory || !is_dir($directory) || $directory === $documentRoot
        || str_starts_with($directory, $documentRoot . DIRECTORY_SEPARATOR)) {
        return null;
    }
    return $directory;
}

function rodaWriteFailureLog(array $event): void
{
    $entry = json_encode($event, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($entry === false) return;
    $directory = rodaDatabaseLogDirectory();
    if (!$directory) {
        error_log('Roda ' . $entry);
        return;
    }

    $path = $directory . '/application-errors.log';
    $stream = is_link($path) ? false : @fopen($path, 'c+b');
    if ($stream === false) {
        error_log('Roda ' . $entry);
        return;
    }
    try {
        if (!@flock($stream, LOCK_EX | LOCK_NB)) return;
        @chmod($path, 0600);
        $stats = fstat($stream);
        if (($stats['size'] ?? 0) >= 65_536) {
            rewind($stream);
            // Keep recent records while bounding disk use.
            fseek($stream, -32_768, SEEK_END);
            fgets($stream);
            $recent = stream_get_contents($stream);
            if ($recent === false) $recent = '';
            if (!ftruncate($stream, 0)) return;
            rewind($stream);
            fwrite($stream, $recent);
        }
        fseek($stream, 0, SEEK_END);
        fwrite($stream, $entry . PHP_EOL);
    } finally {
        fclose($stream);
    }
}

function rodaReportApiFailure(Throwable $error, ?PDO $connection, string $action): array
{
    $driverCode = rodaDatabaseErrorCode($error);
    $busy = in_array($driverCode, RODA_DATABASE_CONTENTION, true);
    $unavailable = in_array($driverCode, RODA_DATABASE_DISCONNECTED, true);
    $rollbackOk = true;
    if ($connection) {
        try {
            if ($connection->inTransaction()) $rollbackOk = $connection->rollBack();
        } catch (Throwable) {
            $rollbackOk = false;
        }
    }
    $requestId = bin2hex(random_bytes(8));
    $sqlState = $error instanceof PDOException ? (string) ($error->errorInfo[0] ?? $error->getCode()) : '';
    $category = $busy ? 'database_busy' : ($unavailable ? 'database_unavailable' : 'request_failed');
    $status = $busy || $unavailable ? 503 : 500;
    rodaWriteFailureLog([
        'at' => gmdate('c'),
        'requestId' => $requestId,
        'action' => preg_match('/\A[a-z][a-z-]{0,39}\z/D', $action) ? $action : 'unknown',
        'status' => $status,
        'category' => $category,
        'sqlState' => preg_match('/\A[0-9A-Z]{5}\z/D', $sqlState) ? $sqlState : '',
        'driverCode' => $driverCode,
        'phase' => $connection ? 'operation' : 'before_connection',
        'rollbackOk' => $rollbackOk,
        'source' => basename($error->getFile()),
        'line' => $error->getLine(),
    ]);

    return [$status, [
        'error' => $busy
            ? 'Pangkalan data sedang sibuk. Cuba sebentar lagi.'
            : ($unavailable ? 'Pangkalan data tidak tersedia buat sementara waktu.' : 'Ralat pelayan. Sila cuba lagi.'),
        'code' => $category,
        'requestId' => $requestId,
    ]];
}

function rodaApiFailure(Throwable $error, ?PDO $connection, string $action): never
{
    [$status, $payload] = rodaReportApiFailure($error, $connection, $action);
    header('X-Request-ID: ' . $payload['requestId']);
    if ($status === 503) header('Retry-After: 3');
    respond($payload, $status);
}

<?php
session_start();
require_once __DIR__.'/../config.php';
require_once __DIR__.'/../db-runtime.php';
if (!isset($_SESSION['user'])) {
    header('Location: login.php');
    exit;
}
$userId = (int) $_SESSION['user']['id'];
session_write_close();
try {
    $connection = rodaDatabaseConnection();
    $statement = $connection->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
    $statement->execute([$userId, $userId]);
    if (!$statement->fetchColumn()) {
        header('Location: login.php');
        exit;
    }
} catch (Throwable $error) {
    [$status, $failure] = rodaReportApiFailure($error, $connection ?? null, 'staff-dashboard');
    header('Cache-Control: no-store');
    header('Content-Type: text/plain; charset=utf-8');
    header('X-Request-ID: ' . $failure['requestId']);
    if ($status === 503) header('Retry-After: 3');
    http_response_code($status);
    exit($failure['error'] . ' · ID ' . $failure['requestId']);
}

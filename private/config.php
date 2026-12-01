<?php
declare(strict_types=1);

function db(): PDO
{
    $localPath = __DIR__ . '/config.local.php';
    $local = is_file($localPath) ? require $localPath : [];
    $settings = [];
    foreach (['host', 'port', 'name', 'user', 'password'] as $key) {
        $value = getenv('RODA_DB_' . strtoupper($key));
        $settings[$key] = $value === false ? ($local[$key] ?? null) : $value;
    }

    $settings['port'] ??= '3306';
    if (!$settings['host'] || !$settings['name'] || !$settings['user'] || !is_string($settings['password'])) {
        throw new RuntimeException('Roda database configuration is incomplete.');
    }

    return new PDO(
        sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $settings['host'], $settings['port'], $settings['name']),
        $settings['user'],
        $settings['password'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
}

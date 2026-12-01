<?php
declare(strict_types=1);

ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_BODY_BYTES = 2001024;
const MAX_AVATAR_BYTES = 2000000;

function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function input(): array
{
    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($contentType !== 'application/json') {
        respond(['error' => 'Permintaan mesti menggunakan format JSON.'], 415);
    }
    $body = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
    if ($body === false || strlen($body) > MAX_BODY_BYTES) {
        respond(['error' => 'Permintaan terlalu besar.'], 413);
    }
    $payload = json_decode($body);
    if (!$payload instanceof stdClass) {
        respond(['error' => 'Permintaan JSON tidak sah.'], 400);
    }
    return (array)$payload;
}

function requiredString(array $data, string $key, int $max, int $min = 1): string
{
    $value = $data[$key] ?? null;
    if (!is_string($value)) {
        respond(['error' => 'Maklumat ' . $key . ' tidak sah.'], 422);
    }
    $value = trim($value);
    $length = mb_strlen($value, 'UTF-8');
    if ($length < $min || $length > $max || preg_match('/\p{Cc}/u', $value)) {
        respond(['error' => 'Maklumat ' . $key . ' tidak sah.'], 422);
    }
    return $value;
}

function emailAddress(array $data): string
{
    $email = strtolower(requiredString($data, 'email', 190));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond(['error' => 'Alamat e-mel tidak sah.'], 422);
    }
    return $email;
}

function validNewPassword(mixed $password): bool
{
    return is_string($password) && !str_contains($password, "\0")
        && mb_strlen($password, 'UTF-8') >= 8 && strlen($password) <= 72;
}

function bookingDate(string $value): DateTimeImmutable
{
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('Asia/Kuala_Lumpur'));
    if (!$date || $date->format('Y-m-d') !== $value) {
        respond(['error' => 'Tarikh tempahan tidak sah.'], 422);
    }
    return $date;
}

function validAvatar(mixed $avatar): bool
{
    if (!is_string($avatar) || strlen($avatar) > MAX_AVATAR_BYTES
        || !preg_match('/\Adata:(image\/(?:png|jpeg|webp));base64,/', $avatar, $match)) {
        return false;
    }
    $encoded = substr($avatar, strlen($match[0]));
    $bytes = base64_decode($encoded, true);
    if ($bytes === false || base64_encode($bytes) !== $encoded) {
        return false;
    }
    $image = @getimagesizefromstring($bytes);
    return $image && $image['mime'] === $match[1]
        && $image[0] > 0 && $image[0] <= 4096 && $image[1] > 0 && $image[1] <= 4096;
}

function loggedIn(array $account): never
{
    session_regenerate_id(true);
    $_SESSION['user'] = ['id' => (int)$account['id'], 'name' => $account['name'], 'email' => $account['email']];
    respond(['user' => $_SESSION['user']]);
}

function uuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr(ord($bytes[6]) & 0x0f | 0x40);
    $bytes[8] = chr(ord($bytes[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

try {
    $config = dirname(__DIR__) . '/private/config.php';
    if (!@is_file($config)) {
        if (!is_file(__DIR__ . '/private/.htaccess')) {
            throw new RuntimeException('Roda private configuration directory is missing.');
        }
        $config = __DIR__ . '/private/config.php';
    }
    require_once $config;

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        respond(['error' => 'Kaedah permintaan tidak dibenarkan.'], 405);
    }
    $data = input();
    $action = $_GET['action'] ?? '';
    $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_start([
        'use_strict_mode' => 1,
        'use_only_cookies' => 1,
        'cookie_httponly' => true,
        'cookie_path' => '/',
        'cookie_samesite' => 'Lax',
        'cookie_secure' => $secure,
    ]);

    if ($action === 'logout') {
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(), '', [
            'expires' => 1, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax',
        ]);
        respond(['ok' => true]);
    }

    $currentUser = $_SESSION['user'] ?? null;
    if ($action === 'me') {
        respond(['user' => $currentUser]);
    }

    if ($action === 'register') {
        $name = requiredString($data, 'name', 120, 2);
        $email = emailAddress($data);
        $password = $data['password'] ?? null;
        if (!validNewPassword($password)) {
            respond(['error' => 'Gunakan kata laluan sekurang-kurangnya 8 aksara dan sehingga 72 bait.'], 422);
        }

        $pdo = db();
        $statement = $pdo->prepare('INSERT INTO accounts (name, email, password_hash) VALUES (?, ?, ?)');
        try {
            $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
        } catch (PDOException $exception) {
            if (($exception->errorInfo[1] ?? null) === 1062) {
                respond(['error' => 'E-mel ini sudah mempunyai akaun.'], 409);
            }
            throw $exception;
        }
        loggedIn(['id' => $pdo->lastInsertId(), 'name' => $name, 'email' => $email]);
    }

    if ($action === 'login') {
        $email = emailAddress($data);
        $password = $data['password'] ?? null;
        if (!is_string($password) || strlen($password) > 72 || str_contains($password, "\0")) {
            respond(['error' => 'E-mel atau kata laluan tidak tepat.'], 401);
        }
        $statement = db()->prepare('SELECT id, name, email, password_hash FROM accounts WHERE email = ? LIMIT 1');
        $statement->execute([$email]);
        $account = $statement->fetch();
        if (!$account || !password_verify($password, $account['password_hash'])) {
            respond(['error' => 'E-mel atau kata laluan tidak tepat.'], 401);
        }
        loggedIn($account);
    }

    if (!$currentUser) {
        respond(['error' => 'Sesi telah tamat. Sila log masuk semula.'], 401);
    }
    session_write_close();
    $pdo = db();

    if ($action === 'profile') {
        $statement = $pdo->prepare('SELECT name, email, avatar FROM accounts WHERE id = ?');
        $statement->execute([$currentUser['id']]);
        $profile = $statement->fetch();
        if (!$profile) {
            respond(['error' => 'Akaun tidak ditemui.'], 404);
        }
        if (!validAvatar($profile['avatar'])) {
            $profile['avatar'] = null;
        }
        respond(['profile' => $profile]);
    }

    if ($action === 'avatar') {
        $avatar = $data['avatar'] ?? null;
        if ($avatar !== '' && !validAvatar($avatar)) {
            respond(['error' => 'Pilih gambar PNG, JPEG atau WebP yang sah dan tidak melebihi 1.5 MB.'], 422);
        }
        $statement = $pdo->prepare('UPDATE accounts SET avatar = ? WHERE id = ?');
        $statement->execute([$avatar ?: null, $currentUser['id']]);
        respond(['ok' => true]);
    }

    if ($action === 'change-password') {
        $currentPassword = $data['currentPassword'] ?? null;
        $newPassword = $data['newPassword'] ?? null;
        if (!validNewPassword($newPassword)) {
            respond(['error' => 'Gunakan kata laluan baharu sekurang-kurangnya 8 aksara dan sehingga 72 bait.'], 422);
        }
        $statement = $pdo->prepare('SELECT password_hash FROM accounts WHERE id = ?');
        $statement->execute([$currentUser['id']]);
        $hash = $statement->fetchColumn();
        if (!$hash || !is_string($currentPassword) || strlen($currentPassword) > 72
            || str_contains($currentPassword, "\0") || !password_verify($currentPassword, $hash)) {
            respond(['error' => 'Kata laluan semasa tidak tepat.'], 401);
        }
        $statement = $pdo->prepare('UPDATE accounts SET password_hash = ? WHERE id = ? AND password_hash = ?');
        $statement->execute([password_hash($newPassword, PASSWORD_DEFAULT), $currentUser['id'], $hash]);
        if ($statement->rowCount() !== 1) {
            respond(['error' => 'Kata laluan baru sahaja ditukar. Sila cuba lagi.'], 409);
        }
        respond(['ok' => true]);
    }

    if ($action === 'bookings') {
        $statement = $pdo->prepare('SELECT id, reference_code AS reference, car_id AS carId, name, phone, email, location, start_date AS start, end_date AS end, days, total, status, created_at AS createdAt FROM bookings WHERE user_id = ? ORDER BY created_at DESC, id DESC');
        $statement->execute([$currentUser['id']]);
        respond(['bookings' => $statement->fetchAll()]);
    }

    if ($action === 'availability' || $action === 'create-booking') {
        $start = requiredString($data, 'start', 10);
        $end = requiredString($data, 'end', 10);
        $startDate = bookingDate($start);
        $endDate = bookingDate($end);
        $catalog = json_decode(file_get_contents(__DIR__ . '/catalog.json'), true, 512, JSON_THROW_ON_ERROR);
        $days = (int)$startDate->diff($endDate)->format('%r%a');
        if ($startDate < new DateTimeImmutable('today', $startDate->getTimezone())
            || $days < 1 || $days > $catalog['maxDays']) {
            respond(['error' => 'Pilih tarikh sah untuk sewaan 1 hingga ' . $catalog['maxDays'] . ' hari.'], 422);
        }
    }

    if ($action === 'availability') {
        $statement = $pdo->prepare("SELECT DISTINCT car_id FROM bookings WHERE status <> 'Dibatalkan' AND start_date < ? AND end_date > ?");
        $statement->execute([$end, $start]);
        respond(['unavailable' => $statement->fetchAll(PDO::FETCH_COLUMN)]);
    }

    if ($action === 'create-booking') {
        $carId = requiredString($data, 'carId', 40);
        $rate = $catalog['rates'][$carId] ?? null;
        $name = requiredString($data, 'name', 120, 2);
        $phone = requiredString($data, 'phone', 18);
        $email = emailAddress($data);
        $location = requiredString($data, 'location', 80);
        if (!$rate || !in_array($location, $catalog['locations'], true)
            || !preg_match('/\A[0-9+() -]{8,18}\z/', $phone)
            || strlen(preg_replace('/[^0-9]/', '', $phone)) < 8) {
            respond(['error' => 'Kereta, lokasi atau nombor telefon tidak sah.'], 422);
        }

        $pdo->beginTransaction();
        // Acquire the per-car row before reading bookings so concurrent accounts cannot reserve the same dates.
        $lock = $pdo->prepare('INSERT INTO booking_car_locks (car_id) VALUES (?) ON DUPLICATE KEY UPDATE car_id = VALUES(car_id)');
        $lock->execute([$carId]);
        $conflict = $pdo->prepare("SELECT 1 FROM bookings WHERE car_id = ? AND status <> 'Dibatalkan' AND start_date < ? AND end_date > ? LIMIT 1");
        $conflict->execute([$carId, $end, $start]);
        if ($conflict->fetchColumn()) {
            $pdo->rollBack();
            respond(['error' => 'Kereta ini telah ditempah untuk tarikh tersebut.'], 409);
        }

        $statement = $pdo->prepare('INSERT INTO bookings (id, user_id, reference_code, car_id, name, phone, email, location, start_date, end_date, days, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        for ($attempt = 0; ; $attempt++) {
            $reference = 'RD-' . strtoupper(bin2hex(random_bytes(12)));
            try {
                $statement->execute([uuid(), $currentUser['id'], $reference, $carId, $name, $phone, $email, $location, $start, $end, $days, $rate * $days]);
                break;
            } catch (PDOException $exception) {
                if (($exception->errorInfo[1] ?? null) !== 1062 || $attempt >= 2) {
                    throw $exception;
                }
            }
        }
        $pdo->commit();
        respond(['reference' => $reference], 201);
    }

    if ($action === 'cancel-booking') {
        $id = requiredString($data, 'id', 36);
        $statement = $pdo->prepare("UPDATE bookings SET status = 'Dibatalkan' WHERE id = ? AND user_id = ?");
        $statement->execute([$id, $currentUser['id']]);
        respond(['ok' => true]);
    }

    if ($action === 'delete-bookings') {
        $statement = $pdo->prepare('DELETE FROM bookings WHERE user_id = ?');
        $statement->execute([$currentUser['id']]);
        respond(['ok' => true]);
    }

    respond(['error' => 'Tindakan API tidak dikenali.'], 404);
} catch (Throwable $exception) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Roda API: ' . $exception->getMessage());
    respond(['error' => 'Ralat pelayan. Sila cuba lagi.'], 500);
}

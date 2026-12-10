<?php
declare(strict_types=1);
ob_start();
ini_set("display_errors", "0");
session_start();
date_default_timezone_set('Asia/Kuala_Lumpur');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
const PICKUP_CAMPUS = [
    'name' => 'UniSZA Besut Campus',
    'address' => 'Universiti Sultan Zainal Abidin, Besut Campus, 22200 Besut, Terengganu, Malaysia',
    'coordinates' => '5.7536964,102.6265097',
    'overviewCenter' => [5.7594, 102.6329],
    'points' => [
        'main-entrance' => [
            'name' => 'Main Entrance', 'nameMs' => 'Pintu Utama',
            'landmark' => 'Campus entrance', 'landmarkMs' => 'Pintu masuk kampus',
            'query' => 'Pintu Utama UniSZA Kampus Besut, Terengganu, Malaysia',
            'center' => [5.7536, 102.6263],
        ],
        'mens-hostel' => [
            'name' => "Men’s Hostel", 'nameMs' => 'Asrama Lelaki',
            'landmark' => 'Taman Ilmu bus waiting area', 'landmarkMs' => 'Tempat menunggu bas Taman Ilmu',
            'query' => 'Kolej Kediaman Taman Ilmu, UniSZA Kampus Besut, Terengganu, Malaysia',
            'center' => [5.7558, 102.6395],
        ],
        'womens-hostel' => [
            'name' => "Women’s Hostel", 'nameMs' => 'Asrama Perempuan',
            'landmark' => 'Near Surau Ar-Raudhah', 'landmarkMs' => 'Berhampiran Surau Ar-Raudhah',
            'query' => 'Surau Ar-Raudhah, UniSZA Kampus Besut, Terengganu, Malaysia',
            'center' => [5.7652, 102.6272],
        ],
        'library' => [
            'name' => 'Al-Wathiqu Billah Library', 'nameMs' => 'Perpustakaan Al-Wathiqu Billah',
            'landmark' => 'Besut campus library', 'landmarkMs' => 'Perpustakaan Kampus Besut',
            'query' => 'Perpustakaan Al-Wathiqu Billah Besut, UniSZA Kampus Besut, Terengganu, Malaysia',
            'center' => [5.7573, 102.6317],
        ],
    ],
];
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db-runtime.php';
require_once __DIR__ . '/licence-verification.php';
function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    if (ob_get_level()) ob_clean();
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    exit;
}
function bookingPickupLocation(array $data, string $handover): string
{
    $pointId = $data['pickupPoint'] ?? '';
    if (!is_string($pointId) || ($pointId !== '' && !isset(PICKUP_CAMPUS['points'][$pointId]))) {
        respond(['error' => 'Pilih lokasi ambil yang sah di Kampus Besut UniSZA.'], 422);
    }
    $point = PICKUP_CAMPUS['points'][$pointId] ?? null;
    return $handover === 'Pickup' && $point ? PICKUP_CAMPUS['name'] . ' · ' . $point['name'] : PICKUP_CAMPUS['name'];
}
function input(): array
{
    $payload = json_decode(file_get_contents('php://input'), true);
    return is_array($payload) ? $payload : $_POST;
}
function requiredString(array $data, string $key): string
{
    $value = trim((string)($data[$key] ?? ''));
    if ($value === '') {
        respond(['error' => 'Maklumat ' . $key . ' diperlukan.'], 422);
    }
    return $value;
}
function user(): ?array
{
    return $_SESSION['user'] ?? null;
}
function requireUser(): array
{
    $currentUser = user();
    if (!$currentUser) {
        respond(['error' => 'Sesi telah tamat. Sila log masuk semula.'], 401);
    }
    return $currentUser;
}
function uuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr(ord($bytes[6]) & 0x0f | 0x40);
    $bytes[8] = chr(ord($bytes[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}
try {
    $action = $_GET['action'] ?? '';
    if (!is_string($action) || str_starts_with($action, 'admin-')) respond(['error' => 'Tindakan API tidak dikenali.'], 404);
    guardLicenceRequest($action);
    $currentUser = user();
    $expectedAccount = $_SERVER['HTTP_X_RODA_ACCOUNT'] ?? null;
    if ($expectedAccount !== null && $expectedAccount !== (string) ($currentUser['id'] ?? '')) {
        respond(['error' => 'Akaun aktif sudah berubah. Semak halaman sebelum mencuba lagi.', 'code' => 'session.account_changed'],
            $currentUser ? 409 : 401);
    }
    if ($action === 'logout' || $action === 'staff-logout') {
        $_SESSION = [];
        if (session_status() !== PHP_SESSION_ACTIVE || !session_destroy()) {
            respond(['error' => 'Log keluar tidak berjaya. Sila cuba lagi.'], 500);
        }
        if (ini_get('session.use_cookies')) {
            $cookie = session_get_cookie_params();
            unset($cookie['lifetime']);
            $cookie['expires'] = 1;
            setcookie(session_name(), '', $cookie);
        }
        respond(['ok' => true]);
    }
    if ($action === 'me' && !$currentUser) {
        respond(['user' => null, 'staff' => false]);
    }
    if (!in_array($action, ['fleet', 'vehicle-locations', 'register', 'login', 'staff-login', 'me'], true)) {
        if (str_starts_with($action, 'staff-') && !$currentUser) {
            respond(['error' => 'Staff login required'], 401);
        }
        $currentUser = requireUser();
    }
    if (!in_array($action, ['register', 'login', 'staff-login'], true)) {
        session_write_close();
    }
    $data = input();
    if ($action === 'staff-fleet-save' && empty($data) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0)>0) respond(['error'=>'Empty request. Check PHP post_max_size.'],422);
    $pdo = rodaDatabaseConnection($action);
    if ($action === 'fleet' || $action === 'vehicle-locations') {
        $vehicles = $pdo->query("SELECT v.id, v.name, v.category, v.price, v.seats, v.transmission, v.fuel, v.location, v.image, v.status, v.archived, (SELECT COUNT(*) FROM bookings b WHERE b.car_id=v.id AND b.status='Selesai') AS trips FROM vehicles v WHERE v.status='Available' AND v.archived=0")->fetchAll();
        $vehicles = array_map(static fn(array $car): array => array_replace($car, ['location' => PICKUP_CAMPUS['name']]), $vehicles);
        $locations = array_map(static fn(array $car): array => [
            'car_id' => $car['id'], 'address' => PICKUP_CAMPUS['address'],
        ], $vehicles);
        if ($action === 'vehicle-locations') {
            respond(['locations' => $locations, 'pickup' => PICKUP_CAMPUS]);
        }
        $availability = licenceFleetAvailability($pdo);
        respond(['availability' => $availability, 'vehicles' => $vehicles, 'locations' => $locations, 'pickup' => PICKUP_CAMPUS]);
    }
    if ($action === 'register') {
        $name = requiredString($data, 'name');
        $email = strtolower(requiredString($data, 'email'));
        $password = (string)($data['password'] ?? '');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
            respond(['error' => 'E-mel atau kata laluan tidak sah.'], 422);
        }
        $statement = $pdo->prepare('INSERT INTO accounts (name, email, password_hash) VALUES (?, ?, ?)');
        try {
            $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
        } catch (PDOException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                respond(['error' => 'E-mel ini sudah mempunyai akaun.'], 409);
            }
            throw $exception;
        }
        $id = (int)$pdo->lastInsertId();
        session_regenerate_id(true);
        $_SESSION['user'] = ['id' => $id, 'name' => $name, 'email' => $email];
        respond(['user' => $_SESSION['user']]);
    }
    if ($action === 'login' || $action === 'staff-login') {
        $email = strtolower(requiredString($data, 'email'));
        $password = (string)($data['password'] ?? '');
        $statement = $pdo->prepare('SELECT id, name, email, password_hash FROM accounts WHERE email = ? LIMIT 1');
        $statement->execute([$email]);
        $account = $statement->fetch();
        if (!$account || !password_verify($password, $account['password_hash'])) {
            respond(['error' => 'E-mel atau kata laluan tidak tepat.'], 401);
        }
        if ($action === 'staff-login') {
            $check=$pdo->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
            $check->execute([$account['id'],$account['id']]);
            if (!$check->fetchColumn()) respond(['error'=>'Staff access required'],403);
            session_regenerate_id(true);
            $_SESSION['user'] = ['id' => (int) $account['id'], 'name' => $account['name'], 'email' => $account['email']];
            respond(['ok'=>true]);
        }
        session_regenerate_id(true);
        $_SESSION['user'] = ['id' => (int)$account['id'], 'name' => $account['name'], 'email' => $account['email']];
        $check=$pdo->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
        $check->execute([$account['id'],$account['id']]);
        respond(['user' => $_SESSION['user'], 'staff' => (bool)$check->fetchColumn()]);
    }
    if ($action === 'me') {
        $q = $pdo->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
        $q->execute([$currentUser['id'], $currentUser['id']]);
        respond(['user' => $currentUser, 'staff' => (bool) $q->fetchColumn()]);
    }
    if ($action === 'licence-profile') {
        respond([
            'verification' => licenceSummary(currentLicence($pdo, (int) $currentUser['id'])),
            'licencePolicy' => licencePolicy($pdo),
        ]);
    }
    require_once __DIR__ . '/modules.php';
    if ($action === 'profile') {
        $statement = $pdo->prepare('SELECT name, email, avatar FROM accounts WHERE id = ?');
        $statement->execute([$currentUser['id']]);
        respond(['profile' => $statement->fetch()]);
    }
    if ($action === 'avatar') {
        $avatar = (string)($data['avatar'] ?? '');
        if ($avatar !== '' && (!str_starts_with($avatar, 'data:image/') || strlen($avatar) > 2000000)) {
            respond(['error' => 'Gambar tidak sah atau terlalu besar.'], 422);
        }
        $statement = $pdo->prepare('UPDATE accounts SET avatar = ? WHERE id = ?');
        $statement->execute([$avatar ?: null, $currentUser['id']]);
        respond(['ok' => true]);
    }
    if ($action === 'change-password') {
        $currentPassword = (string)($data['currentPassword'] ?? '');
        $newPassword = (string)($data['newPassword'] ?? '');
        if (strlen($newPassword) < 8) {
            respond(['error' => 'Kata laluan baharu mestilah sekurang-kurangnya 8 aksara.'], 422);
        }
        $statement = $pdo->prepare('SELECT password_hash FROM accounts WHERE id = ?');
        $statement->execute([$currentUser['id']]);
        $account = $statement->fetch();
        if (!$account || !password_verify($currentPassword, $account['password_hash'])) {
            respond(['error' => 'Kata laluan semasa tidak tepat.'], 401);
        }
        $statement = $pdo->prepare('UPDATE accounts SET password_hash = ? WHERE id = ?');
        $statement->execute([password_hash($newPassword, PASSWORD_DEFAULT), $currentUser['id']]);
        respond(['ok' => true]);
    }
    if ($action === 'bookings') {
        $statement = $pdo->prepare("SELECT b.id, b.reference_code AS reference, b.car_id AS carId, v.name AS carName,
            b.name, b.phone, b.email, b.location, b.start_date AS start, b.end_date AS end, b.days, b.total,
            b.status, b.end_date, v.transmission, j.stage, j.handover, j.pickup_time, j.return_time,
            b.created_at AS createdAt, NOT EXISTS (
                SELECT 1 FROM payments p WHERE p.booking_id=b.id AND p.status IN ('Pending','Approved')
            ) AS canCancel,
            EXISTS (SELECT 1 FROM payments p WHERE p.booking_id=b.id AND p.status IN ('Pending','Approved')) AS has_payment,
            (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.booking_id=b.id AND p.status='Approved') AS paid_amount,
            (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.booking_id=b.id AND p.status='Pending') AS pending_amount,
            (SELECT COALESCE(SUM(p.amount),0) FROM payments p JOIN payment_details d ON d.payment_id=p.id
                WHERE p.booking_id=b.id AND p.status='Pending' AND d.method='Cash') AS pending_cash_amount,
            (SELECT p.status FROM payments p WHERE p.booking_id=b.id ORDER BY p.id DESC LIMIT 1) AS latest_payment_status
            FROM bookings b LEFT JOIN vehicles v ON v.id=b.car_id
            LEFT JOIN rental_journey j ON j.booking_id=b.id WHERE b.user_id = ? ORDER BY b.created_at DESC");
        $statement->execute([$currentUser['id']]);
        $bookings = attachLicenceBookingSummaries($pdo, $statement->fetchAll(), licencePolicy($pdo));
        $updates = $pdo->prepare('SELECT e.id, e.booking_id, e.stage, e.note, e.created_at
            FROM rental_events e JOIN bookings b ON b.id=e.booking_id
            WHERE b.user_id=? ORDER BY e.id DESC LIMIT 30');
        $updates->execute([$currentUser['id']]);
        respond(['bookings' => $bookings, 'updates' => $updates->fetchAll()]);
    }
    if ($action === 'create-booking') {
        $carId = requiredString($data, 'carId');
        $name = requiredString($data, 'name');
        $phone = requiredString($data, 'phone');
        $email = strtolower(requiredString($data, 'email'));
        $start = requiredString($data, 'start');
        $end = requiredString($data, 'end');
        if (!preg_match('/^.{1,120}$/usD', $name) || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email)>190
            || !preg_match('/^[0-9+() -]{8,30}$/D', $phone) || !preg_match('/^\d{8,15}$/D', preg_replace('/\D/', '', $phone))) {
            respond(['error' => 'Check the booking contact details.', 'code' => 'booking.contact'], 422);
        }
        $pdo->beginTransaction();
        $v=$pdo->prepare('SELECT price,status,archived,location,transmission FROM vehicles WHERE id=? FOR UPDATE');
        $v->execute([$carId]);
        $vehicle=$v->fetch();
        if (!$vehicle || $vehicle['status'] !== 'Available' || $vehicle['archived']) {
            respond(['error' => 'This car is no longer available.', 'code' => 'booking.vehicle'], 409);
        }
        $a=DateTimeImmutable::createFromFormat('!Y-m-d',$start);
        $z=DateTimeImmutable::createFromFormat('!Y-m-d',$end);
        if (!$a || !$z || $a->format('Y-m-d') !== $start || $z->format('Y-m-d') !== $end || $start < date('Y-m-d') || $start > $end) {
            respond(['error' => 'Choose valid rental dates.', 'code' => 'booking.dates'], 422);
        }
        $days=max(1, (int)$a->diff($z)->format('%r%a'));
        $total=$days*$vehicle['price'];
        if($days>255)respond(['error'=>'Rental too long', 'code' => 'booking.dates'],422);
        if ($total < 0) {
            respond(['error' => 'Maklumat tempahan tidak sah.'], 422);
        }
        if (fleetBookingConflicts($pdo, $carId, $start, $end)) {
            respond(['error' => 'Kereta ini telah ditempah untuk tarikh tersebut.', 'code' => 'booking.dates'], 409);
        }
        if (array_key_exists('quotedCents', $data) && $data['quotedCents'] !== (int) round($total * 100)) {
            respond(['error' => 'The rental rate changed. Review the new total.', 'code' => 'booking.price',
                'dailyRate' => (float) $vehicle['price']], 409);
        }
        $reference = 'RD-' . strtoupper(bin2hex(random_bytes(6)));
        $statement = $pdo->prepare('INSERT INTO bookings (id, user_id, reference_code, car_id, name, phone, email, location, start_date, end_date, days, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $pickup=$data['pickupTime']??'10:00'; $return=$data['returnTime']??'10:00';
        foreach([$pickup,$return] as $time) if(!is_string($time)||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$time))respond(['error'=>'Invalid time'],422);
        if ($start === $end && $return <= $pickup) {
            $pdo->rollBack();
            respond(['error' => 'Return time must be later than pickup for a same-day rental.'], 422);
        }
        $pickupAt = $start . ' ' . $pickup . ':00';
        if ($pickupAt <= date('Y-m-d H:i:s')) {
            respond(['error' => 'Choose a future pickup time.', 'code' => 'booking.pickup_time'], 422);
        }
        $handover=$data['handover']??'Pickup'; $address=trim((string)($data['deliveryAddress']??''));
        if(!in_array($handover,['Pickup','Delivery'],true)||($handover==='Delivery'&&!preg_match('/^.{1,255}$/usD', $address))) {
            respond(['error'=>'Invalid delivery address', 'code' => 'booking.delivery'],422);
        }
        $location = bookingPickupLocation($data, $handover);
        $userId = (int) $currentUser['id'];
        licenceQuery($pdo, 'SELECT id FROM accounts WHERE id=? FOR UPDATE', [$userId]);
        $primary = currentLicence($pdo, $userId, true);
        $legacy = !array_key_exists('licenceRevision', $data);
        if (!$legacy) {
            if (licenceRevisionId($data['licenceRevision']) !== (int) ($primary['id'] ?? 0)) {
                respond(['error' => 'Your licence submission changed. Refresh and try again.', 'code' => 'licence.revision_changed'], 409);
            }
        } else {
            $primary = saveCurrentLicence($pdo, $userId, $primary, licenceSubmission($data, $name));
        }
        $additional = licenceAdditionalSubmissions($data, $primary);
        $policy = licencePolicy($pdo);
        $verificationPending = licenceCheckoutAssessment($primary,$additional,$end,$vehicle['transmission'],$policy,$legacy);
        $payAfterApproval = ($data['payAfterApproval'] ?? false) === true;

        $bookingId=uuid();
        $statement->execute([$bookingId, $userId, $reference, $carId, $name, $phone, $email, $location, $start, $end, $days, $total]);
        licenceQuery($pdo, 'INSERT INTO rental_journey(booking_id,pickup_time,return_time,handover,delivery_address) VALUES(?,?,?,?,?)',
            [$bookingId,$pickup,$return,$handover,$handover==='Delivery'?$address:'']);
        licenceQuery($pdo, 'INSERT INTO booking_licence_checks(booking_id,allow_pending_payment,release_pending_hold_after) VALUES(?,?,?)',
            [$bookingId, (int) (!$verificationPending && !$payAfterApproval), $verificationPending ? $pickupAt : null]);
        setBookingDriver($pdo, $bookingId, 0, null, $primary);
        foreach ($additional as $slot => $submission) {
            setBookingDriver($pdo, $bookingId, $slot, null, writeLicenceRevision($pdo, $userId, false, $submission));
        }

        $method = $data['method'] ?? '';
        $paymentSubmitted = !$payAfterApproval && !$verificationPending && $method !== '';
        if ($paymentSubmitted) {
            $receipt = $data['receipt'] ?? '';
            if (!in_array($method,['QR','Cash','Bank'],true)) respond(['error'=>'Invalid method'],422);
            if ($method==='QR' && (!validImage($receipt) || !$pdo->query("SELECT setting_value FROM rental_settings WHERE setting_key='qr'")->fetchColumn())) respond(['error'=>'QR not configured or receipt missing'],422);
            if ($method==='Bank' && (!validImage($receipt) || !$pdo->query("SELECT setting_value FROM rental_settings WHERE setting_key='bank'")->fetchColumn())) respond(['error'=>'Bank not configured or receipt missing'],422);
            $payRef = $method==='Cash' ? 'CASH-'.bin2hex(random_bytes(10)) : requiredString($data,'reference');
            if(strlen($payRef)>100) respond(['error'=>'Invalid payment reference'],422);
            $amount=($method!=='Cash'&&($data['paymentPlan']??'full')==='deposit')?round($total*.2,2):$total;
            licenceQuery($pdo, 'INSERT INTO payments(booking_id,amount,reference) VALUES(?,?,?)', [$bookingId,$amount,$payRef]);
            licenceQuery($pdo, 'INSERT INTO payment_details(payment_id,method,receipt) VALUES(?,?,?)', [$pdo->lastInsertId(),$method,$method!=='Cash'?$receipt:null]);
        }
        $booking = ['id' => $bookingId, 'status' => 'Menunggu pengesahan', 'end_date' => $end, 'total' => $total, 'transmission' => $vehicle['transmission']];
        $licence = licenceBookingState($pdo, $booking, $policy, true);
        $pdo->commit();
        respond(['id' => $bookingId, 'reference' => $reference, 'verificationPending' => $verificationPending,
            'paymentSubmitted' => $paymentSubmitted, 'licence' => $licence]);
    }
    if ($action === 'cancel-booking') {
        $id = requiredString($data, 'id');
        $statement = $pdo->prepare("UPDATE bookings SET status = 'Dibatalkan' WHERE id = ? AND user_id = ? AND status = 'Menunggu pengesahan' AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_id=bookings.id AND p.status IN ('Pending','Approved'))");
        $statement->execute([$id, $currentUser['id']]);
        if(!$statement->rowCount()) respond(['error'=>'Contact staff to cancel a booking with payment'],409);
        respond(['ok' => true]);
    }
    if ($action === 'delete-bookings') {
        $statement = $pdo->prepare("DELETE FROM bookings WHERE user_id = ? AND status IN ('Dibatalkan','Ditolak')");
        $statement->execute([$currentUser['id']]);
        respond(['ok' => true]);
    }
    modules($pdo, $currentUser, $action, $data);
    respond(['error' => 'Tindakan API tidak dikenali.'], 404);
} catch (Throwable $exception) {
    rodaApiFailure($exception, $pdo ?? null, is_string($action ?? null) ? $action : '');
}

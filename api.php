<?php
declare(strict_types=1);
ob_start();
ini_set("display_errors", "0");
session_start();
date_default_timezone_set('Asia/Kuala_Lumpur');
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/config.php';
function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    if (ob_get_level()) ob_clean();
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    exit;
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
    if ($action === 'logout' || $action === 'admin-logout') {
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
    $data = input();
    if ($action === 'admin-fleet-save' && empty($data) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0)>0) respond(['error'=>'Empty request. Check PHP post_max_size.'],422);
    $pdo = db();
    if ($action === 'fleet' || $action === 'vehicle-locations') {
        $locations = $pdo->query("SELECT l.car_id, l.address, l.updated_at FROM vehicle_locations l JOIN vehicles v ON v.id=l.car_id COLLATE utf8mb4_unicode_ci WHERE v.status='Available' AND v.archived=0")->fetchAll();
        if ($action === 'vehicle-locations') {
            respond(['locations' => $locations]);
        }
        $vehicles = $pdo->query("SELECT v.id, v.name, v.category, v.price, v.seats, v.transmission, v.fuel, v.location, v.image, v.status, v.archived, (SELECT COUNT(*) FROM bookings b WHERE b.car_id=v.id COLLATE utf8mb4_unicode_ci AND b.status='Selesai') AS trips FROM vehicles v WHERE v.status='Available' AND v.archived=0")->fetchAll();
        $availability = $pdo->query("SELECT car_id AS carId,start_date AS start,end_date AS end,status FROM bookings WHERE status NOT IN ('Dibatalkan','Ditolak','Selesai') AND end_date>=CURRENT_DATE")->fetchAll();
        respond(['availability' => $availability, 'vehicles' => $vehicles, 'locations' => $locations]);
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
            if ($exception->errorInfo[1] === 1062) {
                respond(['error' => 'E-mel ini sudah mempunyai akaun.'], 409);
            }
            throw $exception;
        }
        $id = (int)$pdo->lastInsertId();
        session_regenerate_id(true);
        unset($_SESSION['admin_user']);
        $_SESSION['user'] = ['id' => $id, 'name' => $name, 'email' => $email];
        respond(['user' => $_SESSION['user']]);
    }
    if ($action === 'login' || $action === 'admin-login') {
        $email = strtolower(requiredString($data, 'email'));
        $password = (string)($data['password'] ?? '');
        $statement = $pdo->prepare('SELECT id, name, email, password_hash FROM accounts WHERE email = ? LIMIT 1');
        $statement->execute([$email]);
        $account = $statement->fetch();
        if (!$account || !password_verify($password, $account['password_hash'])) {
            respond(['error' => 'E-mel atau kata laluan tidak tepat.'], 401);
        }
        if ($action === 'admin-login') {
            $check=$pdo->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
            $check->execute([$account['id'],$account['id']]);
            if (!$check->fetchColumn()) respond(['error'=>'Admin access required'],403);
            session_regenerate_id(true);
            $_SESSION['admin_user']=['id'=>(int)$account['id'],'name'=>$account['name'],'email'=>$account['email']];
            $_SESSION['user']=$_SESSION['admin_user'];
            respond(['ok'=>true]);
        }
        session_regenerate_id(true);
        unset($_SESSION['admin_user']);
        $_SESSION['user'] = ['id' => (int)$account['id'], 'name' => $account['name'], 'email' => $account['email']];
        $check=$pdo->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
        $check->execute([$account['id'],$account['id']]);
        respond(['user' => $_SESSION['user'], 'admin' => (bool)$check->fetchColumn()]);
    }
    if ($action === 'me') {
        $u=user();
        $admin=false;
        if ($u) {
            $q=$pdo->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
            $q->execute([$u['id'],$u['id']]);
            $admin=(bool)$q->fetchColumn();
        }
        respond(['user'=>$u,'admin'=>$admin]);
    }
    if (str_starts_with($action,'admin-')) {
        $currentUser=user();
        if (!$currentUser) respond(['error'=>'Admin login required'],401);
    } else {
        $currentUser = requireUser();
    }
    require_once __DIR__ . '/modules.php';
    modules($pdo, $currentUser, $action, $data);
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
            b.status, b.created_at AS createdAt, NOT EXISTS (
                SELECT 1 FROM payments p WHERE p.booking_id=b.id AND p.status IN ('Pending','Approved')
            ) AS canCancel
            FROM bookings b LEFT JOIN vehicles v ON v.id=b.car_id COLLATE utf8mb4_unicode_ci WHERE b.user_id = ? ORDER BY b.created_at DESC");
        $statement->execute([$currentUser['id']]);
        respond(['bookings' => $statement->fetchAll()]);
    }
    if ($action === 'create-booking') {
        $carId = requiredString($data, 'carId');
        $name = requiredString($data, 'name');
        $phone = requiredString($data, 'phone');
        $email = strtolower(requiredString($data, 'email'));
        $location = requiredString($data, 'location');
        $start = requiredString($data, 'start');
        $end = requiredString($data, 'end');
        $days = (int)($data['days'] ?? 0);
        $pdo->beginTransaction();
        $v=$pdo->prepare('SELECT price,status,archived,location FROM vehicles WHERE id=? FOR UPDATE');
        $v->execute([$carId]);
        $vehicle=$v->fetch();
        $rates=$vehicle&&$vehicle['status']==='Available'&&!$vehicle['archived']?[$carId=>$vehicle['price']]:[];
        if($vehicle) $location=$vehicle['location'];
        $a=DateTimeImmutable::createFromFormat('!Y-m-d',$start);
        $z=DateTimeImmutable::createFromFormat('!Y-m-d',$end);
        if(!$a||!$z||$a->format('Y-m-d')!==$start||$z->format('Y-m-d')!==$end||$start<date('Y-m-d')||!isset($rates[$carId]))respond(['error'=>'Invalid dates or vehicle'],422);
        $days=(int)$a->diff($z)->format('%r%a');
        $total=$days*$rates[$carId];
        if($days>255)respond(['error'=>'Rental too long'],422);
        if ($days < 1 || $total < 0 || $start >= $end) {
            respond(['error' => 'Maklumat tempahan tidak sah.'], 422);
        }
        $conflict = $pdo->prepare("SELECT COUNT(*) FROM bookings WHERE car_id = ? AND status NOT IN ('Dibatalkan','Ditolak','Selesai') AND start_date < ? AND end_date > ?");
        $conflict->execute([$carId, $end, $start]);
        if ((int)$conflict->fetchColumn() > 0) {
            respond(['error' => 'Kereta ini telah ditempah untuk tarikh tersebut.'], 409);
        }
        $reference = 'RD-' . strtoupper(bin2hex(random_bytes(6)));
        $statement = $pdo->prepare('INSERT INTO bookings (id, user_id, reference_code, car_id, name, phone, email, location, start_date, end_date, days, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $licence = requiredString($data, 'licence');
        $expiry = requiredString($data, 'expiry');
        $expiryDate = DateTimeImmutable::createFromFormat('!Y-m-d', $expiry);
        if (strlen($licence)>80 || !$expiryDate || $expiryDate->format('Y-m-d')!==$expiry || $expiry<$end) respond(['error'=>'Invalid licence or expiry'],422);
        $method = $data['method'] ?? '';
        $receipt = $data['receipt'] ?? '';
        if (!in_array($method,['QR','Cash','Bank'],true)) respond(['error'=>'Invalid method'],422);
        if ($method==='QR' && (!validImage($receipt) || !$pdo->query("SELECT setting_value FROM rental_settings WHERE setting_key='qr'")->fetchColumn())) respond(['error'=>'QR not configured or receipt missing'],422);
        if ($method==='Bank' && (!validImage($receipt) || !$pdo->query("SELECT setting_value FROM rental_settings WHERE setting_key='bank'")->fetchColumn())) respond(['error'=>'Bank not configured or receipt missing'],422);
        $payRef = $method==='Cash' ? 'CASH-'.bin2hex(random_bytes(10)) : requiredString($data,'reference');
        if(strlen($payRef)>100) respond(['error'=>'Invalid payment reference'],422);
        $pickup=$data['pickupTime']??'10:00'; $return=$data['returnTime']??'10:00';
        foreach([$pickup,$return] as $time) if(!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$time))respond(['error'=>'Invalid time'],422);
        $handover=$data['handover']??'Pickup'; $address=trim((string)($data['deliveryAddress']??''));
        if(!in_array($handover,['Pickup','Delivery'],true)||($handover==='Delivery'&&($address===''||strlen($address)>255)))respond(['error'=>'Invalid delivery address'],422);
        $bookingId=uuid();
        $statement->execute([$bookingId, $currentUser['id'], $reference, $carId, $name, $phone, $email, $location, $start, $end, $days, $total]);
         $pdo->prepare('INSERT INTO rental_journey(booking_id,pickup_time,return_time,handover,delivery_address) VALUES(?,?,?,?,?)')->execute([$bookingId,$pickup,$return,$handover,$handover==='Delivery'?$address:'']);
        $v=$pdo->prepare("INSERT INTO verification(user_id,licence,expiry) VALUES(?,?,?) ON DUPLICATE KEY UPDATE status=IF(licence=VALUES(licence) AND expiry=VALUES(expiry) AND status='Approved','Approved','Pending'),licence=VALUES(licence),expiry=VALUES(expiry)");
        $v->execute([$currentUser['id'],$licence,$expiry]);
        $amount=($method!=='Cash'&&($data['paymentPlan']??'full')==='deposit')?round($total*.2,2):$total;
        $pdo->prepare('INSERT INTO payments(booking_id,amount,reference) VALUES(?,?,?)')->execute([$bookingId,$amount,$payRef]);
        $pdo->prepare('INSERT INTO payment_details(payment_id,method,receipt) VALUES(?,?,?)')->execute([$pdo->lastInsertId(),$method,$method!=='Cash'?$receipt:null]);
        $pdo->commit();
        respond(['reference' => $reference]);
    }
    if ($action === 'cancel-booking') {
        $id = requiredString($data, 'id');
        $statement = $pdo->prepare("UPDATE bookings SET status = 'Dibatalkan' WHERE id = ? AND user_id = ? AND status = 'Menunggu pengesahan' AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_id=bookings.id AND p.status IN ('Pending','Approved'))");
        $statement->execute([$id, $currentUser['id']]);
        if(!$statement->rowCount()) respond(['error'=>'Contact admin to cancel a booking with payment'],409);
        respond(['ok' => true]);
    }
    if ($action === 'delete-bookings') {
        $statement = $pdo->prepare("DELETE FROM bookings WHERE user_id = ? AND status IN ('Dibatalkan','Ditolak')");
        $statement->execute([$currentUser['id']]);
        respond(['ok' => true]);
    }
    respond(['error' => 'Tindakan API tidak dikenali.'], 404);
} catch (Throwable $exception) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log($exception->getMessage());
    if (isset($action) && str_starts_with($action, 'admin-fleet-')) {
        respond(['error' => 'Vehicle operation failed. SQL/PHP error code: '.$exception->getCode().'. Check Apache error.log for details.'], 500);
    }
    respond(['error' => 'Ralat pelayan. Pastikan database telah diimport dan konfigurasi betul.'], 500);
}

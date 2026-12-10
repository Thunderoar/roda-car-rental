<?php
function bookingPaymentQuote(PDO $pdo, array $booking): array
{
    $amounts = licenceQuery($pdo, "SELECT
        COALESCE(SUM(CASE WHEN status='Approved' THEN amount END),0) AS paid,
        COALESCE(SUM(CASE WHEN status='Pending' THEN amount END),0) AS pending
        FROM payments WHERE booking_id=?", [$booking['id']])->fetch();
    $total = (int) round((float) $booking['total'] * 100);
    $paid = (int) round((float) $amounts['paid'] * 100);
    $pending = (int) round((float) $amounts['pending'] * 100);
    $deposit = (int) round($total * .2);
    return [
        'balanceCents' => max(0, $total - $paid),
        'pendingCents' => $pending,
        'depositCents' => $paid === 0 && $deposit > 0 && $deposit < $total ? $deposit : 0,
    ];
}

function recordBookingDecision(PDO $pdo, string $bookingId, string $status, string $staffName): void
{
    licenceQuery($pdo, 'UPDATE bookings SET status=? WHERE id=?', [$status, $bookingId]);
    licenceQuery($pdo, 'INSERT INTO rental_events(booking_id,stage,staff_name,note) VALUES(?,?,?,?)',
        [$bookingId, $status, $staffName, '']);
}

function confirmPaidBooking(PDO $pdo, array $booking, array $policy, string $staffName): void
{
    // Callers hold the booking row lock until both the decision and its event are committed.
    if ($booking['status'] === 'Diluluskan' && bookingPaymentQuote($pdo, $booking)['balanceCents'] === 0
        && licenceBookingState($pdo, $booking, $policy, true)['status'] === 'Approved') {
        recordBookingDecision($pdo, $booking['id'], 'Disahkan', $staffName);
    }
}

function submitBookingPayment(PDO $pdo, int $userId, array $policy, array $data): void
{
    $id = requiredString($data, 'id');
    $rawAmount = $data['amount'] ?? null;
    if ((!is_string($rawAmount) && !is_int($rawAmount) && !is_float($rawAmount))
        || !preg_match('/\A[0-9]{1,8}(?:\.[0-9]{1,2})?\z/', (string) $rawAmount)) {
        respond(['error' => 'Invalid amount'], 422);
    }
    $cents = (int) round((float) $rawAmount * 100);
    $method = $data['method'] ?? 'QR';
    $plan = $data['plan'] ?? null;
    if (!in_array($method, ['QR', 'Cash', 'Bank'], true)
        || ($plan !== null && !in_array($plan, ['deposit', 'balance'], true))) {
        respond(['error' => 'Invalid payment method or plan'], 422);
    }
    $receipt = $method === 'Cash' ? null : ($data['receipt'] ?? '');
    $reference = $method === 'Cash' ? 'CASH-' . bin2hex(random_bytes(10)) : requiredString($data, 'reference');
    if (strlen($reference) > 100 || ($receipt !== null && !validImage($receipt))) {
        respond(['error' => 'Enter a valid reference and receipt'], 422);
    }

    $pdo->beginTransaction();
    $booking = licenceQuery($pdo, 'SELECT * FROM bookings WHERE id=? AND user_id=? FOR UPDATE', [$id, $userId])->fetch();
    if (!$booking) {
        $pdo->rollBack();
        respond(['error' => 'Booking unavailable'], 404);
    }
    $licence = licenceBookingState($pdo, $booking, $policy, true);
    if (!$licence['canPay']) {
        $pdo->rollBack();
        respond(['error' => $licence['reason'] ?: 'Payment is unavailable for this booking.', 'code' => 'licence.payment_locked'], 409);
    }
    $quote = bookingPaymentQuote($pdo, $booking);
    $expected = $plan === 'deposit' && $method !== 'Cash' ? $quote['depositCents'] : $quote['balanceCents'];
    if ($quote['pendingCents'] > 0 || $cents > $quote['balanceCents'] ||
        ($plan !== null && ($cents !== $expected || ($plan === 'deposit' && $method === 'Cash')))) {
        $pdo->rollBack();
        respond(['error' => 'The amount due or payment status changed. Check your booking.', 'code' => 'payment.changed'], 409);
    }
    if ($cents <= 0) {
        $pdo->rollBack();
        respond(['error' => 'Invalid amount'], 422);
    }
    if ($method !== 'Cash') {
        $setting = licenceQuery($pdo, 'SELECT setting_value FROM rental_settings WHERE setting_key=?',
            [strtolower($method)])->fetchColumn();
        $configured = $method === 'QR' ? validImage($setting) : is_string($setting) && trim($setting) !== '';
        if (!$configured) {
            $pdo->rollBack();
            respond(['error' => 'Payment method unavailable', 'code' => 'payment.changed'], 409);
        }
    }

    // An existing transfer can be corrected only on its original booking, amount and method.
    $previous = $method === 'Cash' ? null : licenceQuery($pdo, "SELECT p.id FROM payments p
        JOIN payment_details d ON d.payment_id=p.id
        WHERE p.booking_id=? AND p.reference=? AND p.status='Rejected' AND p.amount=? AND d.method=?",
        [$id, $reference, $cents / 100, $method])->fetchColumn();
    try {
        if ($previous) {
            licenceQuery($pdo, "UPDATE payments SET status='Pending' WHERE id=?", [$previous]);
            licenceQuery($pdo, 'UPDATE payment_details SET receipt=? WHERE payment_id=?', [$receipt, $previous]);
        } else {
            licenceQuery($pdo, 'INSERT INTO payments (booking_id,amount,reference) VALUES (?,?,?)', [$id, $cents / 100, $reference]);
            licenceQuery($pdo, 'INSERT INTO payment_details (payment_id,method,receipt) VALUES (?,?,?)',
                [$pdo->lastInsertId(), $method, $receipt]);
        }
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1062) throw $error;
        $pdo->rollBack();
        respond(['error' => 'Payment reference already submitted', 'code' => 'payment.reference_used'], 409);
    }
    $pdo->commit();
    respond(['ok' => true]);
}

function modules(PDO $pdo, array $u, string $action, array $d): void {
    $id=$u['id'];
    $q=function($sql,$args=[])use($pdo){
        $s=$pdo->prepare($sql);
        $s->execute($args);
        return $s;
    };
    $owner = $staff = false;
    if (str_starts_with($action, 'staff-') || $action === 'module-data') {
        $roles = $q('SELECT EXISTS (SELECT 1 FROM staff WHERE user_id=?) AS owner,
            EXISTS (SELECT 1 FROM employees WHERE user_id=? AND active=1) AS employee', [$id, $id])->fetch();
        $owner = (bool) $roles['owner'];
        $staff = $owner || (bool) $roles['employee'];
    }
    if (str_starts_with($action, 'staff-') && !$staff) {
        respond(['error' => 'Staff access required', 'code' => 'session.staff_required'], 403);
    }
    require_once __DIR__.'/fleet.php';
    fleetActions($pdo,$u,$action,$d,$staff,$owner);
    require_once __DIR__.'/licence-evidence.php';
    $licencePolicy = in_array($action, [
        'module-data', 'staff-data', 'payment-options', 'pay-submit', 'booking-licence-update',
        'staff-verify', 'staff-licence-policy', 'staff-booking', 'staff-payment', 'staff-journey', ...LICENCE_EVIDENCE_ACTIONS,
    ], true) ? licencePolicy($pdo) : [];
    licenceEvidenceActions($pdo,$u,$action,$d,$staff,$licencePolicy);
    licenceActions($pdo,$u,$action,$d,$staff,$owner,$licencePolicy);
    if ($action === 'staff-qr') {
        if (!$owner) respond(['error' => 'Owner access required'], 403);
        $qr = $d['qr'] ?? '';
        if ($qr !== '' && !validImage($qr)) respond(['error' => 'Invalid QR image'], 422);
        $q("INSERT INTO rental_settings VALUES('qr',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)", [$qr]);
        respond(['ok' => true]);
    }
    if($action==='staff-bank'){
        if(!$owner)respond(['error'=>'Owner access required'],403);
        $bank=trim((string)($d['bank']??''));
        if(strlen($bank)>500)respond(['error'=>'Bank details too long'],422);
        $q("INSERT INTO rental_settings VALUES('bank',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[$bank]);
        respond(['ok'=>true]);
    }
    if($action==='staff-location'){
        if(!$staff)respond(['error'=>'Access denied'],403);
        $car=requiredString($d,'car');
        $address=requiredString($d,'address');
        if(!$q('SELECT 1 FROM vehicles WHERE id=?',[$car])->fetchColumn()||strlen($address)>255)respond(['error'=>'Invalid location'],422);
        $q('INSERT INTO vehicle_locations(car_id,address) VALUES(?,?) ON DUPLICATE KEY UPDATE address=VALUES(address)',[$car,$address]);
        respond(['ok'=>true]);
    }
    if($action==='module-data'||$action==='staff-data'){
        $bookingId = $action === 'module-data' && isset($d['bookingId']) ? requiredString($d, 'bookingId') : null;
        $scope = $bookingId === null ? ' WHERE b.user_id=?' : ' WHERE b.user_id=? AND b.id=?';
        $params = $bookingId === null ? [$id] : [$id, $bookingId];
        $verification=licenceSummary(currentLicence($pdo,(int)$id));
        $bookingColumns="SELECT b.*,v.name AS carName,v.transmission,j.pickup_time,j.return_time,j.handover,j.delivery_address,j.stage,j.note,
            EXISTS (SELECT 1 FROM payments hp WHERE hp.booking_id=b.id AND hp.status IN ('Pending','Approved')) AS has_payment,
            (SELECT COALESCE(SUM(ap.amount),0) FROM payments ap WHERE ap.booking_id=b.id AND ap.status='Approved') AS paid_amount
            FROM bookings b LEFT JOIN vehicles v ON v.id=b.car_id
            LEFT JOIN rental_journey j ON j.booking_id=b.id";
        $b=attachLicenceBookingSummaries($pdo,$q($bookingColumns.$scope.' ORDER BY b.created_at DESC',$params)->fetchAll(),$licencePolicy);
        if ($bookingId !== null && !$b) respond(['error' => 'Booking unavailable'], 404);
        $paymentQuery = 'SELECT p.id,p.booking_id,p.amount,p.reference,p.status,b.reference_code,d.method,
                (d.receipt IS NOT NULL) AS has_receipt
            FROM payments p JOIN bookings b ON b.id=p.booking_id LEFT JOIN payment_details d ON d.payment_id=p.id';
        $p = $q($paymentQuery . $scope, $params)->fetchAll();
        $r=['staff'=>$staff,'owner'=>$owner,'qr'=>'','bank'=>'',
            'locations'=>$bookingId === null ? $q('SELECT * FROM vehicle_locations')->fetchAll() : [],
            'verification'=>$verification,'licencePolicy'=>$licencePolicy,'bookings'=>$b,'payments'=>$p];
        if($staff&&$action==='staff-data'){
            $r['qr']=$q("SELECT setting_value FROM rental_settings WHERE setting_key='qr'")->fetchColumn()?:'';
            $r['bank']=$q("SELECT setting_value FROM rental_settings WHERE setting_key='bank'")->fetchColumn()?:'';
            $r['licenceReviews']=[];
            $profileReviews=[];
            foreach(licenceStaffRecords($pdo) as $record){
                $summary=licenceSummary($record);
                $r['licenceReviews'][]=$summary+licenceStaffExtra($record);
                if($record['is_profile'])$profileReviews[$record['user_id']]=$summary;
            }
            $r['customers']=$q('SELECT id,name,email FROM accounts')->fetchAll();
            foreach($r['customers'] as &$customer){
                $summary=$profileReviews[$customer['id']]??null;
                $customer+=['verification'=>$summary,'status'=>$summary['status']??null,'expiry'=>$summary['expiry']??null,
                    'licenceMasked'=>$summary['licenceMasked']??null];
            }
            unset($customer);
            $r['allBookings']=attachLicenceBookingSummaries($pdo,$q($bookingColumns.' ORDER BY b.created_at DESC')->fetchAll(),$licencePolicy);
            $r['vehiclePhotos']=(object)$q("SELECT v.id,v.image FROM vehicles v
                WHERE v.image IS NOT NULL AND EXISTS (SELECT 1 FROM bookings b WHERE b.car_id=v.id)")->fetchAll(PDO::FETCH_KEY_PAIR);
            $r['allPayments']=$q($paymentQuery)->fetchAll();
            $r['events']=$q('SELECT * FROM rental_events ORDER BY id')->fetchAll();
            $r['count']=$q('SELECT COUNT(*) FROM accounts')->fetchColumn();
        } else {
            $r['events'] = $q('SELECT e.* FROM rental_events e JOIN bookings b ON b.id=e.booking_id' . $scope . ' ORDER BY e.id', $params)->fetchAll();
        }respond($r);
    }
    if ($action === 'staff-receipt' || $action === 'payment-receipt') {
        if ($action === 'staff-receipt' && !$staff) respond(['error' => 'Staff access required'], 403);
        $paymentId = filter_var($d['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (!$paymentId) respond(['error' => 'Invalid payment ID'], 422);
        $receipt = $action === 'staff-receipt'
            ? $q('SELECT receipt FROM payment_details WHERE payment_id=?', [$paymentId])->fetchColumn()
            : $q('SELECT d.receipt FROM payment_details d JOIN payments p ON p.id=d.payment_id
                JOIN bookings b ON b.id=p.booking_id WHERE d.payment_id=? AND b.user_id=?', [$paymentId, $id])->fetchColumn();
        if (!validImage($receipt)) respond(['error' => 'Receipt unavailable'], 404);
        respond(['receipt' => $receipt]);
    }
    if ($action === 'pay-submit') {
        submitBookingPayment($pdo, $id, $licencePolicy, $d);
    }
    if(!str_starts_with($action,'staff-'))return;
    if ($action === 'staff-payment') {
        $status = $d['status'] ?? '';
        $paymentId = filter_var($d['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (!in_array($status, ['Approved', 'Rejected'], true) || !$paymentId) {
            respond(['error' => 'Invalid payment ID or status'], 422);
        }
        $bookingId = $q('SELECT booking_id FROM payments WHERE id=?', [$paymentId])->fetchColumn();
        if (!$bookingId) respond(['error' => 'Payment not found'], 404);
        $pdo->beginTransaction();
        $booking = $q('SELECT * FROM bookings WHERE id=? FOR UPDATE', [$bookingId])->fetch();
        if (!$booking) {
            $pdo->rollBack();
            respond(['error' => 'Payment not found'], 404);
        }
        $payment = $q('SELECT p.status,d.method FROM payments p LEFT JOIN payment_details d ON d.payment_id=p.id
            WHERE p.id=? AND p.booking_id=? FOR UPDATE', [$paymentId, $bookingId])->fetch();
        if (!$payment) respond(['error' => 'Payment not found'], 404);
        if ($payment['status'] === $status) {
            $pdo->commit();
            respond(['ok' => true]);
        }
        if ($payment['status'] !== 'Pending') {
            respond(['error' => 'This payment was already reviewed.', 'code' => 'payment.already-reviewed'], 409);
        }
        if ($status === 'Approved' && $payment['method'] === 'Cash') {
            $licence = licenceBookingState($pdo, $booking, $licencePolicy, true);
            $stage = $q('SELECT stage FROM rental_journey WHERE booking_id=?', [$bookingId])->fetchColumn();
            if (!in_array($booking['status'], ['Diluluskan', 'Disahkan'], true)
                || !in_array($stage, ['Ready', 'Delivery'], true) || $licence['status'] !== 'Approved') {
                respond(['error' => 'Prepare the vehicle and clear the driver licences before collecting cash at handover.',
                    'code' => 'payment.cash_handover'], 409);
            }
        }
        $q('UPDATE payments SET status=? WHERE id=?', [$status, $paymentId]);
        $q('INSERT INTO rental_events(booking_id,stage,staff_name,note) VALUES(?,?,?,?)',
            [$bookingId, $status === 'Approved' ? 'Payment verified' : 'Payment declined', $u['name'], '']);
        if ($status === 'Approved') {
            confirmPaidBooking($pdo, $booking, $licencePolicy, $u['name']);
        }
        $pdo->commit();
        respond(['ok' => true]);
    }
    if($action==='staff-journey'){
        $pdo->beginTransaction();
        $b=$q('SELECT * FROM bookings WHERE id=? FOR UPDATE',[$d['id']??''])->fetch();
        if(!$b)respond(['error'=>'Booking not found'],404);
        $j=$q('SELECT * FROM rental_journey WHERE booking_id=?',[$b['id']])->fetch();
        $stage=($j['stage']??'')?:($b['status']==='Sedang disewa'?'Active':''); $next=$d['stage']??'';
        $allowed=[''=>['Preparing'],'Preparing'=>['Ready','Delivery'],'Ready'=>['Key handed over'],'Delivery'=>['Key handed over'],'Key handed over'=>['Active'],'Active'=>['Returned'],'Returned'=>['Inspection'],'Inspection'=>['Completed']];
        if(!in_array($next,$allowed[$stage]??[],true)||!in_array($b['status'],['Diluluskan','Disahkan','Sedang disewa'],true))respond(['error'=>'Invalid rental transition'],409);
        if (in_array($next, ['Ready', 'Delivery'], true) && ($next === 'Delivery') !== (($j['handover'] ?? 'Pickup') === 'Delivery')) {
            respond(['error' => 'Use the scheduled handover method.', 'code' => 'journey.handover_method'], 409);
        }
        if($next==='Key handed over'){
            $licence=licenceBookingState($pdo,$b,$licencePolicy,true);
            if($licence['status']!=='Approved')respond(['error'=>$licence['reason']?:'Clear the booking’s driver licences before handover.','code'=>'licence.handover_blocked'],409);
            $method=$d['licenceMethod']??'';
            if(($d['identityMatched']??null)!==true||!in_array($method,LICENCE_HANDOVER_METHODS,true)){
                respond(['error'=>'Confirm the booked driver’s identity and check the original physical licence or live MyJPJ before handing over the key.','code'=>'licence.handover_check_required'],422);
            }
            if($method==='MyJPJ'&&array_filter($licence['drivers'],static fn(array $driver):bool=>$driver['country']!=='MY')){
                respond(['error'=>'Check the original physical licence for bookings with a foreign licence.'],422);
            }
            $paid=(float)$q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE booking_id=? AND status='Approved'",[$b['id']])->fetchColumn();
            if($paid<(float)$b['total'])respond(['error'=>'Verify full payment before handing over key'],409);
            $q('UPDATE booking_licence_checks SET handover_checked_at=UTC_TIMESTAMP(),handover_checked_by=?,handover_checker_name=?,handover_method=? WHERE booking_id=?',
                [$id,$u['name'],$method,$b['id']]);
        }
        $note=trim((string)($d['note']??'')); if(strlen($note)>500)respond(['error'=>'Note too long'],422);
        $q('INSERT INTO rental_journey(booking_id,stage,note) VALUES(?,?,?) ON DUPLICATE KEY UPDATE stage=VALUES(stage),note=VALUES(note)',[$b['id'],$next,$note]);
        $q('INSERT INTO rental_events(booking_id,stage,staff_name,note) VALUES(?,?,?,?)',[$b['id'],$next,$u['name'],$note]);
        if(in_array($next,['Key handed over','Active'],true))$q("UPDATE bookings SET status='Sedang disewa' WHERE id=?",[$b['id']]);
        if($next==='Completed')$q("UPDATE bookings SET status='Selesai' WHERE id=?",[$b['id']]);
        $pdo->commit();respond(['ok'=>true]);
    }
    if($action==='staff-booking'){
        $pdo->beginTransaction();
        $b=$q('SELECT * FROM bookings WHERE id=? FOR UPDATE',[$d['id']])->fetch();
        $next=$d['status']??'';
        $allowed=['Menunggu pengesahan'=>['Diluluskan','Ditolak'],'Diluluskan'=>['Disahkan','Ditolak'],'Disahkan'=>[],'Sedang disewa'=>[]];
        if (!$b || !in_array($next, $allowed[$b['status']] ?? [], true)) {
            $pdo->rollBack();
            respond(['error' => 'This booking changed. Review its latest status.', 'code' => 'booking.changed'], 409);
        }
        if(in_array($next,['Diluluskan','Disahkan'],true)){
            $licence=licenceBookingState($pdo,$b,$licencePolicy,true);
            if($licence['status']!=='Approved')respond(['error'=>$licence['reason']?:'Clear the booking’s driver licences first.','code'=>'licence.booking_blocked'],409);
        }
        $paid=(float)$q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE booking_id=? AND status='Approved'",[$b['id']])->fetchColumn();
        if($next==='Disahkan'&&$paid<(float)$b['total'])respond(['error'=>'Full payment required'],409);
        if($next==='Ditolak'&&$q("SELECT 1 FROM payments WHERE booking_id=? AND status IN ('Approved','Pending')",[$b['id']])->fetchColumn())respond(['error'=>'Resolve payment before rejection'],409);
        recordBookingDecision($pdo, $b['id'], $next, $u['name']);
        if ($next === 'Diluluskan') {
            $b['status'] = $next;
            confirmPaidBooking($pdo, $b, $licencePolicy, $u['name']);
        }
        $pdo->commit();
        respond(['ok'=>true]);
    }
}
function validImage($s): bool {
    if(!is_string($s)||strlen($s)>2800000||!preg_match('~^data:image/(png|jpeg);base64,([A-Za-z0-9+/=]+)$~D',$s,$m))return false;
    $raw=base64_decode($m[2],true);
    if($raw===false)return false;
    $info=@getimagesizefromstring($raw);
    return $info&&in_array($info[2],[IMAGETYPE_PNG,IMAGETYPE_JPEG],true);
}

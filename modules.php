<?php
function modules(PDO $pdo, array $u, string $action, array $d): void {
    $id=$u['id'];
    $q=function($sql,$args=[])use($pdo){
        $s=$pdo->prepare($sql);
        $s->execute($args);
        return $s;
    };
    $admin=(bool)$q('SELECT 1 FROM staff WHERE user_id=?',[$id])->fetchColumn();
    $owner=$admin;
    $admin=$owner||(bool)$q('SELECT 1 FROM employees WHERE user_id=? AND active=1',[$id])->fetchColumn();
    require_once __DIR__.'/fleet.php';
    fleetActions($pdo,$u,$action,$d,$admin,$owner);
    if($action==='admin-staff-create'||$action==='admin-staff-toggle'||$action==='admin-qr'){
        if(!$owner)respond(['error'=>'Owner access required'],403);
        if($action==='admin-staff-create'){
            $email=strtolower(requiredString($d,'email'));
            $pass=requiredString($d,'password');
            $name=requiredString($d,'name');
            if(!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($pass)<8)respond(['error'=>'Invalid email or password'],422);
            $pdo->beginTransaction();
            $q('INSERT INTO accounts(name,email,password_hash) VALUES(?,?,?)',[$name,$email,password_hash($pass,PASSWORD_DEFAULT)]);
            $q('INSERT INTO employees(user_id) VALUES(?)',[$pdo->lastInsertId()]);
            $pdo->commit();
        }
        if($action==='admin-staff-toggle')$q('UPDATE employees SET active=? WHERE user_id=?',[(int)!empty($d['active']),$d['id']]);
        if($action==='admin-qr'){
            $qr=$d['qr']??'';
            if($qr!==''&&!validImage($qr))respond(['error'=>'Invalid QR image'],422);
            $q("INSERT INTO rental_settings VALUES('qr',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[$qr]);
        }respond(['ok'=>true]);
    }
    if($action==='admin-bank'){
        if(!$owner)respond(['error'=>'Owner access required'],403);
        $bank=trim((string)($d['bank']??''));
        if(strlen($bank)>500)respond(['error'=>'Bank details too long'],422);
        $q("INSERT INTO rental_settings VALUES('bank',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[$bank]);
        respond(['ok'=>true]);
    }
    if($action==='admin-location'){
        if(!$admin)respond(['error'=>'Access denied'],403);
        $car=requiredString($d,'car');
        $address=requiredString($d,'address');
        if(!$q('SELECT 1 FROM vehicles WHERE id=?',[$car])->fetchColumn()||strlen($address)>255)respond(['error'=>'Invalid location'],422);
        $q('INSERT INTO vehicle_locations(car_id,address) VALUES(?,?) ON DUPLICATE KEY UPDATE address=VALUES(address)',[$car,$address]);
        respond(['ok'=>true]);
    }
    if($action==='admin-data' &&!$admin)respond(['error'=>'Admin access required'],403);
    if($action==='module-data'||$action==='admin-data'){
        $v=$q('SELECT licence,expiry,status FROM verification WHERE user_id=?',[$id])->fetch();
        $b=$q('SELECT b.*,v.name AS carName,j.pickup_time,j.return_time,j.handover,j.delivery_address,j.stage,j.note FROM bookings b LEFT JOIN vehicles v ON v.id=b.car_id COLLATE utf8mb4_unicode_ci LEFT JOIN rental_journey j ON j.booking_id=b.id WHERE b.user_id=? ORDER BY b.created_at DESC',[$id])->fetchAll();
        $p=$q('SELECT p.*,b.reference_code,d.method,d.receipt FROM payments p JOIN bookings b ON b.id=p.booking_id LEFT JOIN payment_details d ON d.payment_id=p.id WHERE b.user_id=?',[$id])->fetchAll();
        $r=['admin'=>$admin,'owner'=>$owner,'qr'=>$q("SELECT setting_value FROM rental_settings WHERE setting_key='qr'")->fetchColumn()?:'', 'bank'=>$q("SELECT setting_value FROM rental_settings WHERE setting_key='bank'")->fetchColumn()?:'', 'locations'=>$q('SELECT * FROM vehicle_locations')->fetchAll(),'verification'=>$v,'bookings'=>$b,'payments'=>$p,'events'=>$q('SELECT e.* FROM rental_events e JOIN bookings b ON b.id=e.booking_id WHERE b.user_id=? ORDER BY e.id',[$id])->fetchAll()];
        if($admin&&$action==='admin-data'){
            $r['employees']=$owner?$q('SELECT a.id,a.name,a.email,e.active FROM employees e JOIN accounts a ON a.id=e.user_id')->fetchAll():[];
            $r['customers']=$q('SELECT a.id,a.name,a.email,v.licence,v.expiry,v.status FROM accounts a LEFT JOIN verification v ON a.id=v.user_id')->fetchAll();
            $r['allBookings']=$q('SELECT b.*,j.pickup_time,j.return_time,j.handover,j.delivery_address,j.stage,j.note FROM bookings b LEFT JOIN rental_journey j ON j.booking_id=b.id ORDER BY b.created_at DESC')->fetchAll();
            $r['allPayments']=$q('SELECT p.*,b.reference_code,d.method,d.receipt FROM payments p JOIN bookings b ON b.id=p.booking_id LEFT JOIN payment_details d ON d.payment_id=p.id')->fetchAll();
            $r['events']=$q('SELECT * FROM rental_events ORDER BY id')->fetchAll();
            $r['count']=$q('SELECT COUNT(*) FROM accounts')->fetchColumn();
        }respond($r);
    }
    if($action==='verify-submit'){
        $l=requiredString($d,'licence');
        $e=requiredString($d,'expiry');
        if(strlen($l)>80 || !preg_match('/^\d{4}-\d{2}-\d{2}$/',$e)||$e<date('Y-m-d'))respond(['error'=>'Invalid licence or expiry'],422);
        $q("INSERT INTO verification(user_id,licence,expiry) VALUES(?,?,?) ON DUPLICATE KEY UPDATE licence=VALUES(licence),expiry=VALUES(expiry),status='Pending'",[$id,$l,$e]);
        respond(['ok'=>true]);
    }
    if($action==='pay-submit'){
        $pdo->beginTransaction();
        $b=$q('SELECT * FROM bookings WHERE id=? AND user_id=? FOR UPDATE',[$d['id']??'', $id])->fetch();
        if(!$b||!in_array($b['status'],['Menunggu pengesahan','Diluluskan','Disahkan'],true))respond(['error'=>'Booking not approved'],409);
        $paid=(float)$q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE booking_id=? AND status IN ('Pending','Approved')",[$b['id']])->fetchColumn();
        $amount=round((float)($d['amount']??0),2);
        if($amount<=0||$amount>round((float)$b['total']-$paid,2))respond(['error'=>'Invalid amount or pending payment'],422);
        $method=$d['method']??'QR';
        $receipt=$d['receipt']??'';
        if(!in_array($method,['QR','Cash','Bank'],true))respond(['error'=>'Invalid method'],422);
        if($method==='QR'&&(!validImage($receipt)||!$q("SELECT setting_value FROM rental_settings WHERE setting_key='qr'")->fetchColumn()))respond(['error'=>'QR not configured or receipt missing'],422);
        if($method==='Bank'&&(!validImage($receipt)||!$q("SELECT setting_value FROM rental_settings WHERE setting_key='bank'")->fetchColumn()))respond(['error'=>'Bank not configured or receipt missing'],422);
        $ref=$method==='Cash'?'CASH-'.bin2hex(random_bytes(10)):requiredString($d,'reference');
        $q('INSERT INTO payments(booking_id,amount,reference) VALUES(?,?,?)',[$b['id'],$amount,$ref]);
        $q('INSERT INTO payment_details VALUES(?,?,?)',[$pdo->lastInsertId(),$method,$method!=='Cash'?$receipt:null]);
        $pdo->commit();
        respond(['ok'=>true]);
    }
    if(!str_starts_with($action,'admin-'))return;
    if(!$admin)respond(['error'=>'Admin access required'],403);
    if($action==='admin-verify'){
        $s=$d['status']??'';
        if(!in_array($s,['Approved','Rejected'],true))respond(['error'=>'Invalid status'],422);
        $q("UPDATE verification SET status=? WHERE user_id=? AND status='Pending'",[$s,$d['id']]);
        respond(['ok'=>true]);
    }
    if($action==='admin-payment'){
        $s=$d['status']??'';
        if(!in_array($s,['Approved','Rejected'],true))respond(['error'=>'Invalid status'],422);
        $q("UPDATE payments SET status=? WHERE id=? AND status='Pending'",[$s,$d['id']]);
        respond(['ok'=>true]);
    }
    if($action==='admin-journey'){
        $pdo->beginTransaction();
        $b=$q('SELECT * FROM bookings WHERE id=? FOR UPDATE',[$d['id']??''])->fetch();
        if(!$b)respond(['error'=>'Booking not found'],404);
        $j=$q('SELECT * FROM rental_journey WHERE booking_id=?',[$b['id']])->fetch();
        $stage=($j['stage']??'')?:($b['status']==='Sedang disewa'?'Active':''); $next=$d['stage']??'';
        $allowed=[''=>['Preparing'],'Preparing'=>['Ready','Delivery'],'Ready'=>['Key handed over'],'Delivery'=>['Key handed over'],'Key handed over'=>['Active'],'Active'=>['Returned'],'Returned'=>['Inspection'],'Inspection'=>['Completed']];
        if(!in_array($next,$allowed[$stage]??[],true)||!in_array($b['status'],['Diluluskan','Disahkan','Sedang disewa'],true))respond(['error'=>'Invalid rental transition'],409);
        if($next==='Delivery'&&($j['handover']??'Pickup')!=='Delivery')respond(['error'=>'Not a delivery booking'],409);
        if($next==='Key handed over'){
            $paid=(float)$q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE booking_id=? AND status='Approved'",[$b['id']])->fetchColumn();
            if($paid<(float)$b['total'])respond(['error'=>'Verify full payment before handing over key'],409);
        }
        $note=trim((string)($d['note']??'')); if(strlen($note)>500)respond(['error'=>'Note too long'],422);
        $q('INSERT INTO rental_journey(booking_id,stage,note) VALUES(?,?,?) ON DUPLICATE KEY UPDATE stage=VALUES(stage),note=VALUES(note)',[$b['id'],$next,$note]);
        $q('INSERT INTO rental_events(booking_id,stage,staff_name,note) VALUES(?,?,?,?)',[$b['id'],$next,$u['name'],$note]);
        if(in_array($next,['Key handed over','Active'],true))$q("UPDATE bookings SET status='Sedang disewa' WHERE id=?",[$b['id']]);
        if($next==='Completed')$q("UPDATE bookings SET status='Selesai' WHERE id=?",[$b['id']]);
        $pdo->commit();respond(['ok'=>true]);
    }
    if($action==='admin-booking'){
        $pdo->beginTransaction();
        $b=$q('SELECT * FROM bookings WHERE id=? FOR UPDATE',[$d['id']])->fetch();
        $next=$d['status']??'';
        $allowed=['Menunggu pengesahan'=>['Diluluskan','Ditolak'],'Diluluskan'=>['Disahkan','Ditolak'],'Disahkan'=>[],'Sedang disewa'=>[]];
        if(!$b||!in_array($next,$allowed[$b['status']]??[],true))respond(['error'=>'Invalid transition'],409);
        if($next==='Diluluskan'&&!$q("SELECT 1 FROM verification WHERE user_id=? AND status='Approved' AND expiry>=CURRENT_DATE",[$b['user_id']])->fetchColumn())respond(['error'=>'Verify customer first'],409);
        $paid=(float)$q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE booking_id=? AND status='Approved'",[$b['id']])->fetchColumn();
        if($next==='Disahkan'&&$paid<(float)$b['total'])respond(['error'=>'Full payment required'],409);
        if($next==='Ditolak'&&$q("SELECT 1 FROM payments WHERE booking_id=? AND status IN ('Approved','Pending')",[$b['id']])->fetchColumn())respond(['error'=>'Resolve payment before rejection'],409);
        $q('UPDATE bookings SET status=? WHERE id=?',[$next,$b['id']]);
        $q('INSERT INTO rental_events(booking_id,stage,staff_name,note) VALUES(?,?,?,?)',[$b['id'],$next,$u['name'],'']);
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

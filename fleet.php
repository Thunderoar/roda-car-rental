<?php
function fleetActions($pdo,$u,$action,$d,$staff,$owner){
    if(!str_starts_with($action,'staff-fleet-'))return;
    if(!$staff)respond(['error'=>'Access denied'],403);
    $q=function($sql,$args=[])use($pdo){
        $s=$pdo->prepare($sql);
        $s->execute($args);
        return $s;
    };
    $maintenance = 'SELECT m.id,m.car_id,m.notes,m.actor_id,m.service_type,m.service_date,m.odometer_km,m.maintenance_hold,m.created_at,a.name AS actor
        FROM vehicle_maintenance m LEFT JOIN accounts a ON a.id=m.actor_id';
    if($action==='staff-fleet-list')respond(['vehicles'=>$q("SELECT v.*, (SELECT COUNT(*) FROM bookings b WHERE b.car_id=v.id AND b.status='Sedang disewa') AS rented FROM vehicles v ORDER BY archived,name")->fetchAll(),'logs'=>$q('SELECT l.*,a.name AS actor FROM vehicle_activity_logs l LEFT JOIN accounts a ON a.id=l.actor_id ORDER BY l.id DESC LIMIT 100')->fetchAll(),'maintenance'=>$q($maintenance.' ORDER BY m.id DESC LIMIT 100')->fetchAll()]);
    if ($action === 'staff-fleet-maintenance-history') {
        $vehicleId = $d['id'] ?? null;
        if (!is_string($vehicleId) || $vehicleId === '' || strlen($vehicleId) > 40) respond(['error' => 'Invalid vehicle'], 422);
        respond(['maintenance' => $q($maintenance.' WHERE m.car_id=? ORDER BY m.id DESC LIMIT 20', [$vehicleId])->fetchAll()]);
    }
    if($_SERVER['REQUEST_METHOD']!=='POST')respond(['error'=>'POST required'],405);
    $id=$d['id']??'';
    if (!is_string($id) || strlen($id) > 40) respond(['error' => 'Invalid vehicle'], 422);
    $pdo->beginTransaction();
    $old=$id?$q('SELECT * FROM vehicles WHERE id=? FOR UPDATE',[$id])->fetch():null;
    if($id&&!$old)respond(['error'=>'Vehicle not found'],404);
    if($action==='staff-fleet-save'){
        if($old&&$old['archived'])respond(['error'=>'Archived vehicle'],409);
        $partial = $old && in_array($d['partial'] ?? null, [true, '1'], true);
        if ($partial) $d = array_replace($old, $d);
        foreach (['name','plate','colour','location','description','category','transmission','fuel','status'] as $key) {
            if (isset($d[$key]) && !is_string($d[$key])) respond(['error' => 'Invalid vehicle details'], 422);
        }
        foreach (['year','seats','mileage'] as $key) {
            $value = $d[$key] ?? '';
            if ($value !== '' && (!(is_string($value) || is_int($value)) || !ctype_digit((string) $value))) {
                respond(['error' => 'Enter whole numbers for year, seats and odometer.'], 422);
            }
        }
        $name=requiredString($d,'name');
        $location=requiredString($d,'location');
        $category=$d['category']??'';
        $transmission=$d['transmission']??'';
        $fuel=$d['fuel']??'';
        $status=$d['status']??'';
        $rate = $owner ? ($d['price'] ?? 0) : ($old['price'] ?? 0);
        if ($rate !== '' && !is_numeric($rate)) respond(['error' => 'Invalid daily rate'], 422);
        $price = (float) $rate;
        $plate=strtoupper(trim($d['plate']??''));
        $year=(int)($d['year']??0);
        $seats=(int)($d['seats']??0);
        $mileage=(int)($d['mileage']??0);
        $colour=trim($d['colour']??'');
        $description=trim($d['description']??'');
        $image=$old['image']??null;
        if(!$owner&&!$old){
            $status='Unavailable';
            $price=0;
        }
        if(!$owner&&$price<=0&&$status==='Available')$status='Unavailable';
        if(mb_strlen($name)>120||mb_strlen($location)>255||mb_strlen($plate)>30||mb_strlen($colour)>40||mb_strlen($description)>500||!is_finite($price)||$price<0||$price>99999999||round($price,2)!==$price||($status==='Available'&&$price<=0)||$seats<1||$seats>20||$mileage>2147483647||($year&&($year<1900||$year>(int)date('Y')+1))||!in_array($category,['Kompak','Sedan','SUV','Premium','MPV'],true)||!in_array($transmission,['Auto','Manual'],true)||!in_array($fuel,['Petrol','Diesel','Hybrid','Electric'],true)||!in_array($status,['Available','Maintenance','Unavailable'],true))respond(['error'=>'Invalid vehicle details'],422);
        if ($plate !== '' && $q('SELECT 1 FROM vehicles WHERE plate=? AND id<>?', [$plate,$id])->fetchColumn()) {
            respond(['error' => 'This plate number is already assigned to another vehicle.'], 409);
        }
        if (!empty($_FILES['vehicle_image']) && $_FILES['vehicle_image']['error'] !== UPLOAD_ERR_NO_FILE) {
            require_once __DIR__.'/vehicle-upload.php';
            $image=saveVehicleImage($_FILES['vehicle_image']);
        }
        $values=[$name,$category,$price,$seats,$transmission,$fuel,$location,$plate?:null,$year?:null,$colour,$mileage,$description,$image?:null,$status];
        if($old){
            $q('UPDATE vehicles SET name=?,category=?,price=?,seats=?,transmission=?,fuel=?,location=?,plate=?,year=?,colour=?,mileage=?,description=?,image=?,status=? WHERE id=?',array_merge($values,[$id]));
        }else{
            $id=uuid();
            $q('INSERT INTO vehicles(name,category,price,seats,transmission,fuel,location,plate,year,colour,mileage,description,image,status,id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',array_merge($values,[$id]));
        }
        if (!$partial || $location !== $old['location']) {
            $q('INSERT INTO vehicle_locations(car_id,address) VALUES(?,?) ON DUPLICATE KEY UPDATE address=VALUES(address)',[$id,$location]);
        }
        $event=$old?'Updated':'Created';
    }elseif($action==='staff-fleet-archive'&&$owner&&$old){
        if (array_key_exists('archived', $d) && !is_bool($d['archived'])) {
            respond(['error' => 'Invalid archive status'], 422);
        }
        $archived = $d['archived'] ?? !(bool) $old['archived'];
        if ($archived === (bool) $old['archived']) {
            $pdo->commit();
            respond(['ok' => true]);
        }
        if($archived&&$q("SELECT 1 FROM bookings WHERE car_id=? AND status NOT IN ('Selesai','Ditolak','Dibatalkan')",[$id])->fetchColumn())respond(['error'=>'Resolve active bookings first'],409);
        $q('UPDATE vehicles SET archived=? WHERE id=?',[(int) $archived,$id]);
        $event=$archived?'Archived':'Restored';
    } elseif ($action === 'staff-fleet-maintenance' && $old) {
        $notes = is_string($d['notes'] ?? null) ? str_replace(["\r\n", "\r"], "\n", trim($d['notes'])) : '';
        if ($notes === '' || mb_strlen($notes, 'UTF-8') > 500) respond(['error' => 'Enter maintenance notes (1–500 characters).'], 422);
        $type = $d['serviceType'] ?? null;
        $date = $d['serviceDate'] ?? null;
        $odometer = $d['odometer'] ?? null;
        $hold = $d['hold'] ?? true;
        $token = $d['requestToken'] ?? null;
        if (array_intersect(['serviceType', 'serviceDate', 'odometer', 'hold', 'requestToken'], array_keys($d))) {
            if (!in_array($type, ['routine', 'inspection', 'repair', 'tyres', 'other'], true)) respond(['error' => 'Choose a valid service type.'], 422);
            $serviceDay = is_string($date) ? DateTimeImmutable::createFromFormat('!Y-m-d', $date) : false;
            if (!$serviceDay || $serviceDay->format('Y-m-d') !== $date || $date < '1900-01-01' || $date > date('Y-m-d')) {
                respond(['error' => 'Choose a valid service date up to today.'], 422);
            }
            if ($odometer !== null && (!is_int($odometer) || $odometer < 0 || $odometer > 9999999)) {
                respond(['error' => 'Enter an odometer reading from 0 to 9,999,999 km.'], 422);
            }
            if (!is_bool($d['hold'] ?? null)) respond(['error' => 'Choose what happens to vehicle availability.'], 422);
            if (!is_string($token) || !preg_match('/\A[a-f0-9]{32}\z/', $token)) respond(['error' => 'Invalid maintenance request.'], 422);

            $previous = $q('SELECT notes,service_type,service_date,odometer_km,maintenance_hold FROM vehicle_maintenance
                WHERE car_id=? AND actor_id=? AND request_token=?', [$id, $u['id'], $token])->fetch();
            if ($previous) {
                $previousOdometer = $previous['odometer_km'] === null ? null : (int) $previous['odometer_km'];
                if ([$notes, $type, $date, $odometer, $hold] !== [$previous['notes'], $previous['service_type'],
                    $previous['service_date'], $previousOdometer, (bool) $previous['maintenance_hold']]) {
                    respond(['error' => 'This request already saved different details. Reopen the form to record another service.'], 409);
                }
                $pdo->commit();
                respond(['ok' => true]);
            }
        }
        if ($old['archived']) respond(['error' => 'Archived vehicle'], 409);
        $q('INSERT INTO vehicle_maintenance(car_id,notes,actor_id,service_type,service_date,odometer_km,maintenance_hold,request_token)
            VALUES(?,?,?,?,?,?,?,?)', [$id, $notes, $u['id'], $type, $date, $odometer, (int) $hold, $token]);
        if ($hold) $q("UPDATE vehicles SET status='Maintenance' WHERE id=?", [$id]);
        $event = 'Maintenance';
    }else respond(['error'=>'Access denied or invalid action'],403);
    $q('INSERT INTO vehicle_activity_logs(car_id,actor_id,action) VALUES(?,?,?)',[$id,$u['id'],$event]);
    $pdo->commit();
    respond(['ok'=>true]);
}

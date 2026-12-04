<?php
function fleetActions($pdo,$u,$action,$d,$admin,$owner){
    if(!str_starts_with($action,'admin-fleet-'))return;
    if(!$admin)respond(['error'=>'Access denied'],403);
    $q=function($sql,$args=[])use($pdo){
        $s=$pdo->prepare($sql);
        $s->execute($args);
        return $s;
    };
    if($action==='admin-fleet-list')respond(['vehicles'=>$q("SELECT v.*, (SELECT COUNT(*) FROM bookings b WHERE b.car_id=v.id AND b.status='Sedang disewa') AS rented FROM vehicles v ORDER BY archived,name")->fetchAll(),'logs'=>$q('SELECT l.*,a.name AS actor FROM vehicle_activity_logs l LEFT JOIN accounts a ON a.id=l.actor_id ORDER BY l.id DESC LIMIT 100')->fetchAll(),'maintenance'=>$q('SELECT * FROM vehicle_maintenance ORDER BY id DESC LIMIT 100')->fetchAll()]);
    if($_SERVER['REQUEST_METHOD']!=='POST')respond(['error'=>'POST required'],405);
    $id=$d['id']??'';
    $pdo->beginTransaction();
    $old=$id?$q('SELECT * FROM vehicles WHERE id=? FOR UPDATE',[$id])->fetch():null;
    if($id&&!$old)respond(['error'=>'Vehicle not found'],404);
    if($action==='admin-fleet-save'){
        $name=requiredString($d,'name');
        $location=requiredString($d,'location');
        $category=$d['category']??'';
        $transmission=$d['transmission']??'';
        $fuel=$d['fuel']??'';
        $status=$d['status']??'';
        $price=$owner?(float)($d['price']??0):($old['price']??0);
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
        if(!$owner&&$price<=0)$status='Unavailable';
        if(strlen($name)>120||strlen($location)>255||strlen($plate)>30||strlen($colour)>40||strlen($description)>500||$price<0||$price>99999999||($status==='Available'&&$price<=0)||$seats<1||$seats>20||$mileage<0||($year&&($year<1900||$year>(int)date('Y')+1))||!in_array($category,['Kompak','Sedan','SUV','Premium','MPV'],true)||!in_array($transmission,['Auto','Manual'],true)||!in_array($fuel,['Petrol','Diesel','Hybrid','Electric'],true)||!in_array($status,['Available','Maintenance','Unavailable'],true))respond(['error'=>'Invalid vehicle details'],422);
        if($old&&$old['archived'])respond(['error'=>'Archived vehicle'],409);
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
        $q('INSERT INTO vehicle_locations(car_id,address) VALUES(?,?) ON DUPLICATE KEY UPDATE address=VALUES(address)',[$id,$location]);
        $event=$old?'Updated':'Created';
    }elseif($action==='admin-fleet-archive'&&$owner&&$old){
        if(!$old['archived']&&$q("SELECT 1 FROM bookings WHERE car_id=? AND status NOT IN ('Selesai','Ditolak','Dibatalkan')",[$id])->fetchColumn())respond(['error'=>'Resolve active bookings first'],409);
        $q('UPDATE vehicles SET archived=? WHERE id=?',[$old['archived']?0:1,$id]);
        $event=$old['archived']?'Restored':'Archived';
    }elseif($action==='admin-fleet-maintenance'&&$old&&!$old['archived']){
        $notes=requiredString($d,'notes');
        if(strlen($notes)>500)respond(['error'=>'Notes too long'],422);
        $q('INSERT INTO vehicle_maintenance(car_id,notes,actor_id) VALUES(?,?,?)',[$id,$notes,$u['id']]);
        $q("UPDATE vehicles SET status='Maintenance' WHERE id=?",[$id]);
        $event='Maintenance';
    }else respond(['error'=>'Access denied or invalid action'],403);
    $q('INSERT INTO vehicle_activity_logs(car_id,actor_id,action) VALUES(?,?,?)',[$id,$u['id'],$event]);
    $pdo->commit();
    respond(['ok'=>true]);
}
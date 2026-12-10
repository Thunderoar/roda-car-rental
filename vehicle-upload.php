<?php
const VEHICLE_UPLOAD_MAX_MB = 20;

function saveVehicleImage(array $file): string {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) respond(['error'=>'Upload failed. Please choose an image up to '.VEHICLE_UPLOAD_MAX_MB.' MB.'],422);
    if ($file['size'] > VEHICLE_UPLOAD_MAX_MB*1024*1024 || !is_uploaded_file($file['tmp_name'])) respond(['error'=>'Invalid upload or image exceeds '.VEHICLE_UPLOAD_MAX_MB.' MB'],422);
    $info = @getimagesize($file['tmp_name']);
    $types = [IMAGETYPE_JPEG=>'jpg',IMAGETYPE_PNG=>'png',IMAGETYPE_WEBP=>'webp',IMAGETYPE_GIF=>'gif',IMAGETYPE_BMP=>'bmp'];
    if (!$info || !isset($types[$info[2]]) || $info[0]*$info[1]>40000000) respond(['error'=>'Unsupported image. Use JPG, PNG, WEBP, GIF or BMP (max 40 megapixels).'],422);
    $dir=__DIR__.'/uploads/vehicles';
    if (!is_dir($dir) && !mkdir($dir,0755,true)) respond(['error'=>'Cannot create image folder'],500);
    $name=bin2hex(random_bytes(16)).'.'.$types[$info[2]];
    if (!move_uploaded_file($file['tmp_name'],$dir.'/'.$name)) respond(['error'=>'Cannot save image to uploads/vehicles'],500);
    return 'uploads/vehicles/'.$name;
}

<?php
declare(strict_types=1);

$homepage = is_file(__DIR__ . '/index.html') ? 'index.html' : 'SistemSewaanKereta.html';
header('Location: ' . $homepage . '#bookings', true, 302);
exit;

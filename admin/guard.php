<?php
session_start();
require_once __DIR__.'/../config.php';
if (!isset($_SESSION['user'])) {
    header('Location: login.php');
    exit;
}
$s=db()->prepare('SELECT 1 FROM staff WHERE user_id=? UNION SELECT 1 FROM employees WHERE user_id=? AND active=1');
$s->execute([$_SESSION['user']['id'],$_SESSION['user']['id']]);
if (!$s->fetchColumn()) {
    header('Location: login.php');
    exit;
}
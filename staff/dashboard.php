<?php
require __DIR__ . '/guard.php';
require_once __DIR__ . '/../vehicle-upload.php';

$account = $_SESSION['user'];
$homepage = is_file(__DIR__ . '/../index.html') ? '../index.html' : '../SistemSewaanKereta.html';
$escape = static fn($value) => htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$initial = $escape(mb_strtoupper(mb_substr($account['name'], 0, 1)));
?>
<!doctype html>
<html lang="ms" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Roda · Ruang kerja staf</title>
<script>
try {
    if (localStorage.getItem('roda-theme') === 'light') document.documentElement.dataset.theme = 'light';
    document.documentElement.lang = localStorage.getItem('roda-language') === 'en' ? 'en' : 'ms';
} catch {}
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../workspace.css?v=1">
<link rel="stylesheet" href="../premium.css?v=77">
<link rel="stylesheet" href="workspace.css?v=48">
</head>
<body class="management" data-staff-account="<?= (int) $account['id'] ?>" data-vehicle-upload-mb="<?= VEHICLE_UPLOAD_MAX_MB ?>">
<div class="app-shell">
    <aside class="sidebar">
        <a class="brand" href="#overview" aria-label="Roda">
            <span class="brand-mark" aria-hidden="true">R</span>
            <span><span class="brand-name">roda</span><span class="brand-caption" data-label="role">Staf Roda</span></span>
        </a>
        <nav id="nav" aria-label="Navigasi staf">
            <div id="primary-nav" class="nav-list"></div>
            <div id="management-nav" class="nav-list" hidden></div>
        </nav>
        <div class="sidebar-spacer"></div>
        <a class="nav-link staff-site-link" href="<?= $escape($homepage) ?>" data-label="site">Laman pelanggan</a>
    </aside>
    <div class="main-area">
        <header class="topbar">
            <div class="mobile-brand"><a class="brand-mark" href="#overview" aria-label="Roda">R</a></div>
            <div class="breadcrumb"><a href="#overview" data-label="workspace">Ruang kerja staf</a><span aria-hidden="true"> / </span><strong id="breadcrumb-title">Ringkasan</strong></div>
            <div class="topbar-actions">
                <button class="user-area profile-trigger" type="button" id="account-toggle" popovertarget="account-menu" aria-expanded="false" aria-controls="account-menu">
                    <span class="avatar" aria-hidden="true"><?= $initial ?></span>
                    <span class="user-copy"><strong><?= $escape($account['name']) ?></strong><span data-label="role">Staf Roda</span></span>
                    <span class="account-caret" data-account-icon="chevron"></span>
                </button>
                <section class="staff-account" id="account-menu" popover="auto" aria-label="Akaun staf">
                    <div class="account-identity">
                        <span class="avatar" aria-hidden="true"><?= $initial ?></span>
                        <div class="account-person">
                            <span class="account-role" data-label="role">Staf Roda</span>
                            <strong><?= $escape($account['name']) ?></strong>
                            <span class="account-email"><?= $escape($account['email']) ?></span>
                        </div>
                        <button id="account-close" class="account-close" type="button" popovertarget="account-menu" popovertargetaction="hide" aria-label="Tutup akaun staf">
                            <span data-account-icon="close"></span>
                        </button>
                    </div>
                    <div class="account-shortcuts">
                        <a class="account-link" href="<?= $escape($homepage) ?>#profile">
                            <span class="account-link-icon" data-account-icon="driver"></span><span data-label="profile">Profil saya</span><span class="account-link-arrow" data-account-icon="chevron"></span>
                        </a>
                        <a class="account-link" href="<?= $escape($homepage) ?>">
                            <span class="account-link-icon" data-account-icon="external"></span><span data-label="site">Laman pelanggan</span><span class="account-link-arrow" data-account-icon="chevron"></span>
                        </a>
                    </div>
                    <nav id="account-nav" class="account-section" aria-label="Tetapan ruang kerja" hidden></nav>
                    <div id="account-preferences" class="account-section">
                        <fieldset>
                            <legend data-label="language">Bahasa</legend>
                            <div class="account-options">
                                <label lang="ms"><input type="radio" name="account-language" value="ms" checked><span>Bahasa Melayu</span></label>
                                <label lang="en"><input type="radio" name="account-language" value="en"><span>English</span></label>
                            </div>
                        </fieldset>
                        <fieldset>
                            <legend data-label="appearance">Paparan</legend>
                            <div class="account-options">
                                <label><input type="radio" name="account-theme" value="light"><span data-label="light">Cerah</span></label>
                                <label><input type="radio" name="account-theme" value="dark" checked><span data-label="dark">Gelap</span></label>
                            </div>
                        </fieldset>
                    </div>
                    <footer class="account-section">
                        <button class="account-link" id="logout" type="button">
                            <span class="account-link-icon" data-account-icon="signout"></span><span data-label="logout">Log keluar</span>
                        </button>
                    </footer>
                </section>
            </div>
        </header>
        <main class="content" id="content">
            <header class="page-heading">
                <div><h1 id="page-title" tabindex="-1">Ringkasan</h1><p id="page-description"></p></div>
                <button class="secondary-button" id="refresh-overview" type="button" hidden>Muat semula</button>
            </header>
            <p id="message" class="staff-message" role="status" tabindex="-1" hidden></p>
            <div id="view"></div>
        </main>
    </div>
</div>
<script src="../session.js?v=2"></script>
<script src="dashboard.js?v=10"></script>
<script src="fleet-ui.js?v=13"></script>
<script src="licence-ui.js?v=19"></script>
<script src="licence-review.js?v=12"></script>
<script src="booking-register.js?v=12"></script>
<script src="booking-details.js?v=6"></script>
<script src="payment-register.js?v=3"></script>
<script src="overview.js?v=13"></script>
<script>
render();
load();
</script>
</body>
</html>

<!doctype html>
<html lang="ms" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Log masuk staf · Roda</title>
<script>
try {
    if (localStorage.getItem('roda-theme') === 'light') document.documentElement.dataset.theme = 'light';
} catch {}
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../workspace.css?v=1">
<link rel="stylesheet" href="../premium.css?v=77">
<link rel="stylesheet" href="workspace.css?v=1">
</head>
<body class="management management-login">
<div class="app-shell">
<main class="auth-panel staff-login" aria-labelledby="title">
    <div class="auth-heading">
        <span class="auth-brand-mark" aria-hidden="true">R</span>
        <div class="staff-account-links">
            <button class="secondary-button" id="theme" type="button">Mod cerah</button>
            <button class="secondary-button" id="lang" type="button" lang="en">English</button>
        </div>
    </div>
    <h1 id="title">Log masuk staf</h1>
    <p class="auth-subtitle" id="description">Gunakan akaun staf Roda untuk mengurus sewaan.</p>
    <p class="auth-subtitle" id="customer-session" role="status" hidden></p>
    <form class="auth-form" id="form" method="post" autocomplete="on">
        <p class="auth-message" id="message" role="alert" hidden></p>
        <div class="auth-field">
            <label id="email-label" for="email">Alamat e-mel staf</label>
            <input id="email" name="email" type="email" required autocomplete="username" placeholder="nama@email.com">
        </div>
        <div class="auth-field">
            <label id="password-label" for="password">Kata laluan</label>
            <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="Masukkan kata laluan">
        </div>
        <button class="primary-button auth-submit" id="submit" type="submit">Log masuk</button>
    </form>
    <div class="auth-staff-entry">
        <a class="auth-staff-link" id="customer-link" href="<?= is_file(__DIR__ . '/../index.html') ? '../index.html' : '../SistemSewaanKereta.html' ?>">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 9-7 9 7M5.5 9v11h13V9M10 20v-6h4v6"/></svg>
            <span id="back">Kembali ke laman pelanggan</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
        </a>
    </div>
</main>
</div>
<script src="../session.js?v=2"></script>
<script>
(() => {
    'use strict';

    let theme = document.documentElement.dataset.theme;
    let lang = 'ms';
    try {
        if (localStorage.getItem('roda-language') === 'en') lang = 'en';
    } catch {}
    let failure = null;
    let customerSignedIn = false;
    let sessionCheck = 0;
    const $ = id => document.getElementById(id);
    const submit = $('submit');
    const customerLink = $('customer-link');
    const home = customerLink.getAttribute('href');
    const t = (ms, en) => lang === 'en' ? en : ms;

    function render() {
        const dark = theme === 'dark';
        document.documentElement.dataset.theme = theme;
        document.documentElement.lang = lang;
        $('title').textContent = t('Log masuk staf', 'Staff sign in');
        document.title = $('title').textContent + ' · Roda';
        $('description').textContent = t('Gunakan akaun staf Roda untuk mengurus sewaan.', 'Use your Roda staff account to manage rentals.');
        $('email-label').textContent = t('Alamat e-mel staf', 'Staff email address');
        $('password').placeholder = t('Masukkan kata laluan', 'Enter your password');
        $('password-label').textContent = t('Kata laluan', 'Password');
        submit.textContent = submit.disabled ? t('Sedang log masuk…', 'Signing in…') : t('Log masuk', 'Sign in');
        $('customer-session').hidden = !customerSignedIn;
        $('customer-session').textContent = t('Akaun pelanggan sedang digunakan. Teruskan ke akaun anda atau log masuk dengan akaun staf.',
            'A customer account is signed in. Continue to your account or sign in with a staff account.');
        customerLink.href = home + (customerSignedIn ? '#profile' : '');
        $('back').textContent = customerSignedIn ? t('Teruskan ke akaun pelanggan', 'Continue to customer account')
            : t('Kembali ke laman pelanggan', 'Back to car rentals');
        $('theme').textContent = dark ? t('Mod cerah', 'Light mode') : t('Mod gelap', 'Dark mode');
        $('lang').textContent = t('English', 'Bahasa Melayu');
        $('lang').lang = t('en', 'ms');

        const message = $('message');
        message.hidden = !failure;
        if (!failure) {
            message.textContent = '';
            return;
        }
        const messages = {
            401: t('E-mel atau kata laluan tidak tepat.', 'The email or password is incorrect.'),
            403: t('Akses staf diperlukan untuk log masuk di sini.', 'This sign-in requires staff access.')
        };
        const text = messages[failure.status] || t('Log masuk tidak tersedia buat sementara waktu. Cuba lagi.', 'Sign-in is temporarily unavailable. Try again.');
        message.textContent = failure.reference ? text + ' · ' + t('Rujukan', 'Reference') + ' ' + failure.reference : text;
    }

    $('theme').addEventListener('click', () => {
        theme = theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('roda-theme', theme); } catch {}
        render();
    });
    $('lang').addEventListener('click', () => {
        lang = t('en', 'ms');
        try { localStorage.setItem('roda-language', lang); } catch {}
        render();
    });
    function openWorkspace() {
        location.replace('dashboard.php' + location.hash);
    }
    window.rodaSession.watch(async () => {
        if (submit.disabled) return;
        const check = ++sessionCheck;
        const session = await window.rodaSession.read().catch(() => null);
        if (!session || submit.disabled || check !== sessionCheck) return;
        if (session.staff) {
            openWorkspace();
            return;
        }
        customerSignedIn = Boolean(session.user);
        render();
    });
    $('form').addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled) return;
        submit.disabled = true;
        ++sessionCheck;
        const email = $('email').value.trim().toLowerCase();
        const password = $('password').value;
        failure = null;
        render();
        try {
            const response = await fetch('../api.php?action=staff-login', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({email, password}),
                signal: AbortSignal.timeout(15000)
            });
            const data = await response.json().catch(() => null);
            if (response.ok && data?.ok === true) {
                window.rodaSession.changed();
                openWorkspace();
                return;
            }
            failure = {status: response.status, reference: data?.requestId || response.headers.get('X-Request-ID')};
            if (response.ok || response.status >= 500 || response.status === 408) throw new Error('Sign-in uncertain');
        } catch {
            const session = await window.rodaSession.read().catch(() => null);
            if (session?.staff && session.user?.email.toLowerCase() === email) {
                window.rodaSession.changed();
                openWorkspace();
                return;
            }
            failure ||= {};
        }
        submit.disabled = false;
        render();
    });
    render();
})();
</script>
</body>
</html>

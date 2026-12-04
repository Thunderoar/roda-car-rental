<!doctype html>
<html lang="ms">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RODA Admin Login</title>
<style>
:root {
    --bg: #f5f2eb;
    --card: #fff;
    --text: #2c2a25;
    --line: #dfd8c5;
}
html[data-theme=dark] {
    --bg: #191714;
    --card: #26231f;
    --text: #f5f0e3;
    --line: #5f502e;
}
* {
    box-sizing: border-box;
}
body {
    background: var(--bg);
    color: var(--text);
    font: 16px system-ui;
    min-height: 100vh;
    margin: 0;
    display: grid;
    place-items: center;
}
main {
    width: min(440px,94vw);
    background: var(--card);
    padding: 32px;
    border-radius: 24px;
    border: 1px solid var(--line);
}
input,button {
    font: inherit;
    padding: 12px;
    border-radius: 10px;
}
input {
    width: 100%;
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--line);
    margin: 8px 0 16px;
}
button {
    background: #7f601c;
    color: white;
    border: 0;
    cursor: pointer;
}
form button {
    width: 100%;
}
a {
    color: var(--text);
}
header {
    display: flex;
    justify-content: space-between;
    align-items: center;
}
h1 {
    font-size: 30px;
}
body {
    background: radial-gradient(ellipse at top left,#87641733,transparent 55%),var(--bg);
}
main {
    box-shadow: 0 24px 70px #2b282320;
}
button {
    font-weight: 650;
    transition: filter .2s;
}
button:hover {
    filter: brightness(1.12);
}
h1 {
    letter-spacing: -1px;
}
input:focus {
    outline: 2px solid #a77d21;
    outline-offset: 2px;
}
</style>
<link rel="stylesheet" href="../premium.css?v=4">
<main>
<header><strong>RODA / TEAM</strong>
<div><button id="theme" type="button">☀ / ☾</button> <button id="lang" type="button">BM / EN</button>
</div>
</header><h1 id="title"></h1>
<form id="form"><label id="emailLabel" for="email"></label><input id="email" type="email" required autocomplete="username"><label id="passLabel" for="password"></label><input id="password" type="password" required autocomplete="current-password"><button id="submit"></button>
</form><p id="msg" role="alert"></p><a id="back" href="../SistemSewaanKereta.html"></a>
</main>
<script>
let theme = localStorage.getItem('roda-theme') || 'light', lang = localStorage.getItem('roda-language') || 'ms';
const $ = id => document.getElementById(id);
function render() { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; let en = lang === 'en'; $('title').textContent = en ? 'Admin / staff sign in' : 'Log masuk admin / staf'; $('emailLabel').textContent = en ? 'Email' : 'E-mel'; $('passLabel').textContent = en ? 'Password' : 'Kata laluan'; $('submit').textContent = en ? 'Sign in' : 'Log masuk'; $('back').textContent = en ? 'Back to customer website' : 'Kembali ke laman pelanggan'; }
$('theme').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('roda-theme', theme); render(); };
$('lang').onclick = () => { lang = lang === 'en' ? 'ms' : 'en'; localStorage.setItem('roda-language', lang); render(); };
$('form').onsubmit = async (e) => { e.preventDefault(); try {
    let r = await fetch('../api.php?action=admin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('email').value, password: $('password').value }) });
    let d = await r.json();
    if (!r.ok)
        throw Error(d.error);
    location.href = 'dashboard.php';
}
catch (e) {
    $('msg').textContent = e.message;
} };
render();
</script>
</html>

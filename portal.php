<!doctype html>
<html lang="ms">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RODA | Management</title>
<style>
:root {
    --bg: #f7f4ed;
    --paper: #fff;
    --ink: #2c2a25;
    --line: #e9e4d8;
    --green: #7f601c;
}
html[data-theme=dark] {
    --bg: #191714;
    --paper: #26231f;
    --ink: #f5f0e3;
    --line: #5f502e;
    --green: #7f601c;
}
* {
    box-sizing: border-box;
}
body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font: 15px system-ui;
}
header,section {
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 20px;
    margin: 16px auto;
    max-width: 1100px;
}
header {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
}
header strong {
    font-size: 25px;
    margin-right: auto;
}
button,a,input,select {
    font: inherit;
}
button,a {
    background: var(--green);
    color: white;
    border: 0;
    border-radius: 9px;
    padding: 10px 14px;
    text-decoration: none;
    cursor: pointer;
}
input,select {
    background: var(--bg);
    color: var(--ink);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 10px;
    max-width: 100%;
}
form,.actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
}
article {
    border-top: 1px solid var(--line);
    padding: 14px 0;
    overflow-wrap: anywhere;
}
h2 {
    margin-top: 0;
}
.stats {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
}
.stats article {
    flex: 1;
    min-width: 130px;
    background: var(--bg);
    border-radius: 12px;
    padding: 16px;
}
.stats strong {
    display: block;
    font-size: 24px;
}
#message {
    max-width: 1100px;
    margin: auto;
    padding: 10px;
}
label {
    display: grid;
    gap: 4px;
}
small {
    opacity: .85;
}
@media(max-width:600px) {
    header,section {
        margin: 10px;
        padding: 14px;
    }
    form {
        display: grid;
        grid-template-columns: 1fr;
    }
    input,select,button {
        min-height: 44px;
        width: 100%;
    }
    header button,header a {
        width: auto;
    }
    article {
        overflow-wrap: anywhere;
    }
}
</style>
<link rel="stylesheet" href="premium.css?v=4">
<body>
<header><strong>RODA</strong><a href="SistemSewaanKereta.html" id="back"></a><button id="theme"></button><button id="language">BM / EN</button>
</header>
<div id="message" role="status">
</div>
<main id="content">
</main>
<script>
let lang = localStorage.getItem('roda-language') || 'ms', theme = localStorage.getItem('roda-theme') || 'light', data;
const t = (m, e) => lang === 'en' ? e : m;
const el = (tag, txt, parent) => { let n = document.createElement(tag); if (txt !== undefined)
    n.textContent = txt; if (parent)
    parent.append(n); return n; };
const root = document.getElementById('content'), msg = document.getElementById('message');
async function api(action, p = {}) { let r = await fetch('api.php?action=' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }); let d = await r.json(); if (!r.ok)
    throw Error(d.error); return d; }
async function run(action, p) { try {
    await api(action, p);
    await load();
    msg.textContent = t('Berjaya disimpan', 'Saved successfully');
}
catch (e) {
    msg.textContent = e.message;
} }
function button(parent, label, fn) { let b = el('button', label, parent); b.type = 'button'; b.onclick = fn; return b; }
function section(title) { let s = el('section', undefined, root); el('h2', title, s); return s; }
function field(form, label, type, value = '') { let l = el('label', label, form), i = el('input', undefined, l); i.type = type; i.value = value; i.required = true; return i; }
function row(s, txt) { let a = el('article', undefined, s); el('p', txt, a); return a; }
function status(s) { return lang === 'ms' ? ({ Pending: 'Menunggu', Approved: 'Diluluskan', Rejected: 'Ditolak' }[s] || s) : ({ 'Menunggu pengesahan': 'Pending', 'Diluluskan': 'Approved', 'Ditolak': 'Rejected', 'Disahkan': 'Confirmed', 'Sedang disewa': 'Ongoing', 'Selesai': 'Completed', 'Dibatalkan': 'Cancelled' }[s] || s); }
function render() { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; document.getElementById('back').textContent = t('Kembali ke RODA', 'Back to RODA'); document.getElementById('theme').textContent = theme === 'dark' ? t('Mod cerah', 'Light mode') : t('Mod gelap', 'Dark mode'); root.replaceChildren(); if (!data)
    return; let s = section(t('Pengesahan pelanggan', 'Customer verification')), v = data.verification || {}; el('p', status(v.status || t('Belum dihantar', 'Not submitted')), s); let f = el('form', undefined, s), l = field(f, t('Nombor lesen', 'Licence number'), 'text', v.licence), e = field(f, t('Tarikh tamat', 'Expiry date'), 'date', v.expiry); el('button', t('Hantar pengesahan', 'Submit verification'), f); f.onsubmit = x => { x.preventDefault(); run('verify-submit', { licence: l.value, expiry: e.value }); }; s = section(t('Pembayaran & tempahan', 'Payments & bookings')); el('p', t('Masukkan rujukan pindahan bank sebenar selepas membuat bayaran kepada pengendali. Deposit 20% ialah bayaran pendahuluan, bukan caj tambahan.', 'Enter the actual bank transfer reference after paying the operator. The 20% deposit is an advance payment, not an extra charge.'), s); for (let b of data.bookings) {
    let a = row(s, `${b.reference_code} | ${b.car_id} | RM ${b.total} | ${status(b.status)}`);
    let loc = data.locations.find(x => x.car_id === b.car_id);
    if (loc) {
        let link = el('a', t('Lokasi pengambilan', 'Pickup location') + ' · ' + loc.address, a);
        link.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(loc.address);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
    }
    let ps = data.payments.filter(p => p.booking_id === b.id);
    for (let p of ps)
        el('p', `RM ${p.amount} · ${p.method || "Bank"} · ${p.reference} · ${status(p.status)}`, a);
    if (b.status === 'Diluluskan') {
        let remaining = Number(b.total) - ps.filter(p => p.status !== 'Rejected').reduce((n, p) => n + Number(p.amount), 0);
        if (remaining > 0) {
            let f = el('form', undefined, a), method = el('select', undefined, f);
            for (let m of ['QR', 'Cash']) {
                let o = el('option', m, method);
                o.value = m;
            }
            let qr = el('img', undefined, f);
            qr.style.maxWidth = '180px';
            if (data.qr)
                qr.src = data.qr;
            let receipt = el('input', undefined, f);
            receipt.type = 'file';
            receipt.accept = 'image/png,image/jpeg';
            let amt = field(f, t('Amaun (RM)', 'Amount (RM)'), 'number', Math.min(remaining, Math.round(Number(b.total) * .2 * 100) / 100)), ref = field(f, t('Rujukan bank', 'Bank reference'), 'text');
            method.onchange = () => { let cash = method.value === 'Cash'; ref.required = !cash; ref.parentElement.hidden = cash; receipt.hidden = cash; qr.hidden = cash || !data.qr; };
            method.onchange();
            amt.min = .01;
            amt.max = remaining;
            amt.step = .01;
            el('button', t('Hantar bayaran', 'Submit payment'), f);
            f.onsubmit = async (x) => { x.preventDefault(); try {
                let proof = '';
                if (method.value === 'QR') {
                    if (!data.qr || !receipt.files[0])
                        throw Error(t('QR belum tersedia atau resit tiada', 'QR unavailable or receipt missing'));
                    proof = await readImage(receipt.files[0]);
                }
                await run('pay-submit', { id: b.id, amount: amt.value, reference: ref.value, method: method.value, receipt: proof });
            }
            catch (e) {
                msg.textContent = e.message;
            } };
        }
    }
} }
function readImage(f) { return new Promise((resolve, reject) => { if (f.size > 2000000)
    return reject(Error('Max 2 MB')); let r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(f); }); }
async function load() { try {
    data = await api('module-data');
    render();
}
catch (e) {
    msg.textContent = e.message;
} }
document.getElementById('theme').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('roda-theme', theme); render(); };
document.getElementById('language').onclick = () => { lang = lang === 'ms' ? 'en' : 'ms'; localStorage.setItem('roda-language', lang); render(); };
render();
load();
</script>
</body>
</html>

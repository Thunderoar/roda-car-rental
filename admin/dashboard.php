<?php require __DIR__."/guard.php"; ?><!doctype html>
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
aside {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    width: 220px;
    background: var(--paper);
    padding: 24px 14px;
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 10px;
}
aside button {
    text-align: left;
}
body {
    padding-left: 236px;
}
header,section {
    margin: 16px;
}
@media(max-width:700px) {
    body {
        padding-left: 0;
    }
    aside {
        position: static;
        width: auto;
        flex-direction: row;
        flex-wrap: wrap;
    }
    header,section {
        margin: 10px;
    }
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
:root {
    --bg: #f7f5ef;
    --paper: #fff;
    --ink: #25221e;
    --line: #eae5d8;
    --green: #876417;
    --muted: #86754f;
}
html[data-theme=dark] {
    --bg: #161513;
    --paper: #2b2823;
    --ink: #f5f0e3;
    --line: #444039;
    --muted: #c9bb9d;
    color-scheme: dark;
}
body {
    font: 14px 'Inter',system-ui,sans-serif;
    padding-left: 248px;
}
aside {
    width: 232px;
    background: #2b2823;
    color: #fff;
    border: 0;
    padding: 26px 16px;
}
aside h2 {
    font-size: 24px;
    letter-spacing: -1px;
    margin: 0 0 20px;
}
aside button {
    background: transparent;
    color: #e4dabf;
    padding: 13px 14px;
}
aside button:hover,aside button.active {
    background: #ffffff20;
    color: white;
}
aside button:last-child {
    margin-top: auto;
}
header,section {
    max-width: none;
    margin: 24px 28px;
    border-radius: 16px;
    padding: 24px;
    box-shadow: 0 4px 18px #201e1b10;
}
header {
    padding: 16px 24px;
}
header strong {
    font-size: 20px;
}
button,a {
    font-weight: 600;
    transition: filter .15s,transform .15s;
}
button:hover,a:hover {
    filter: brightness(1.12);
}
button:focus-visible,a:focus-visible,input:focus-visible {
    outline: 3px solid #caa95f;
    outline-offset: 2px;
}
h2 {
    font-size: 25px;
    letter-spacing: -.7px;
}
h3 {
    font-size: 16px;
    margin: 0 0 14px;
}
.stats {
    display: grid;
    grid-template-columns: repeat(auto-fit,minmax(155px,1fr));
    gap: 14px;
}
.stats article {
    border: 1px solid var(--line);
    margin: 0;
    padding: 18px;
    color: var(--muted);
}
.stats strong {
    color: var(--ink);
    font-size: 27px;
    margin-top: 10px;
}
.overview-grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 16px;
    margin-top: 20px;
}
.panel {
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 18px;
    min-width: 0;
}
.barrow {
    display: grid;
    grid-template-columns: 65px 1fr 95px;
    gap: 8px;
    align-items: center;
    margin: 13px 0;
    font-size: 12px;
}
.track {
    height: 12px;
    background: var(--bg);
    border-radius: 8px;
    overflow: hidden;
}
.fill {
    height: 100%;
    background: #a77d21;
    border-radius: 8px;
}
.attention {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--line);
    padding: 10px 0;
}
.attention button {
    padding: 6px 12px;
}
.muted {
    color: var(--muted);
}
.records {
    overflow: auto;
    margin-top: 14px;
}
table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13px;
}
th,td {
    padding: 13px 10px;
    border-bottom: 1px solid var(--line);
    vertical-align: middle;
}
th {
    color: var(--muted);
    background: var(--bg);
    white-space: nowrap;
}
td button {
    font-size: 12px;
    margin: 3px;
    padding: 7px 10px;
}
.reject {
    background: #a63e42;
}
.pill {
    display: inline-block;
    padding: 5px 9px;
    border-radius: 20px;
    background: var(--bg);
    border: 1px solid var(--line);
    white-space: nowrap;
}
.toolbar {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}
.toolbar input {
    flex: 1;
    min-width: 180px;
}
.empty {
    padding: 22px;
    color: var(--muted);
}
#message:empty {
    display: none;
}
#message {
    margin: 12px 28px;
    background: var(--paper);
    border-radius: 10px;
}
@media(max-width:850px) {
    body {
        padding-left: 0;
    }
    aside {
        position: static;
        width: auto;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 5px;
        padding: 12px;
    }
    aside h2 {
        width: 100%;
        margin: 0;
    }
    aside button:last-child {
        margin-top: 0;
    }
    header,section {
        margin: 12px;
        padding: 16px;
    }
    .overview-grid {
        grid-template-columns: 1fr;
    }
}
@media(max-width:600px) {
    header {
        gap: 8px;
    }
    header a,header button {
        font-size: 12px;
    }
    aside {
        position: sticky;
        top: 0;
        z-index: 5;
        max-height: 42vh;
        overflow: auto;
    }
    aside button {
        min-height: 44px;
    }
    section {
        margin: 10px;
        padding: 14px;
    }
    .stats {
        grid-template-columns: repeat(2,minmax(0,1fr));
    }
    .stats strong {
        font-size: 20px;
    }
    .records table,.records tbody,.records tr,.records td {
        display: block;
        width: 100%;
    }
    .records thead {
        display: none;
    }
    .records tr {
        border: 1px solid var(--line);
        border-radius: 12px;
        margin-bottom: 12px;
        padding: 8px;
    }
    .records td {
        display: flex;
        gap: 8px;
        justify-content: space-between;
        flex-wrap: wrap;
        overflow-wrap: anywhere;
    }
    .records td:before {
        content: attr(data-label);
        color: var(--muted);
    }
    .toolbar input {
        min-width: 0;
    }
    input {
        max-width: 100%;
    }
}
.fleet-form {
    display: grid;
    grid-template-columns: repeat(auto-fit,minmax(150px,1fr));
    gap: 12px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 12px;
    margin: 12px 0;
}
.fleet-card {
    display: flex;
    gap: 16px;
    align-items: center;
}
.fleet-card img {
    width: 140px;
    max-width: 35%;
    border-radius: 12px;
    object-fit: cover;
}
.fleet-card button {
    margin: 5px;
}
.fleet-card p {
    color: var(--muted);
}
@media(max-width:600px) {
    .fleet-card {
        align-items: flex-start;
    }
    .fleet-card img {
        width: 90px;
    }
}
.fleet-modal {
    box-sizing: border-box;
    width: min(760px,calc(100% - 32px));
    max-height: 90dvh;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 20px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 0 24px 80px #0004;
    overflow: auto;
}
.fleet-modal::backdrop {
    background: #1d1b18b0;
    backdrop-filter: blur(3px);
}
.fleet-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 24px 28px;
    border-bottom: 1px solid var(--line);
}
.fleet-head h2,.fleet-head p {
    margin: 0;
}
.fleet-head p {
    margin-top: 6px;
    color: var(--muted);
}
.fleet-head .fleet-close {
    background: transparent;
    color: var(--ink);
    font-size: 24px;
    padding: 4px 12px;
}
.fleet-modal .fleet-form {
    display: block!important;
    margin: 0;
    padding: 0 28px;
    border: 0;
}
.fleet-modal .fleet-group {
    padding: 22px 0;
    border-bottom: 1px solid var(--line);
}
.fleet-modal .fleet-group h3 {
    margin: 0 0 16px;
    font-size: 17px;
    color: var(--ink);
}
.fleet-modal .fleet-fields {
    display: grid!important;
    grid-template-columns: repeat(2,minmax(0,1fr))!important;
    gap: 16px 20px;
}
.fleet-modal label {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    font-size: 14px;
    font-weight: 500;
}
.fleet-modal input,.fleet-modal select,.fleet-modal textarea {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    margin: 0;
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--bg);
    color: var(--ink);
    font: inherit;
}
.fleet-modal .fleet-wide {
    grid-column: 1/-1;
}
.fleet-modal .fleet-upload {
    border: 1px dashed var(--muted);
    border-radius: 12px;
    padding: 20px;
    align-items: center;
    text-align: center;
}
.fleet-upload img {
    max-width: 100%;
    max-height: 180px;
    object-fit: contain;
    border-radius: 8px;
}
.fleet-modal .fleet-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    padding: 20px 0;
    position: sticky;
    bottom: 0;
    background: var(--paper);
}
.fleet-modal .fleet-actions button {
    width: auto;
    min-width: 110px;
}
.fleet-modal .fleet-cancel {
    background: transparent;
    color: var(--ink);
    border: 1px solid var(--line);
}
@media(max-width:600px) {
    .fleet-modal .fleet-fields {
        grid-template-columns: minmax(0,1fr)!important;
    }
    .fleet-modal .fleet-form {
        padding: 0 16px;
    }
    .fleet-head {
        padding: 18px 16px;
    }
    .fleet-modal .fleet-actions button {
        flex: 1;
        min-width: 0;
    }
}
.fleet-remove {
    background: transparent!important;
    color: #d14343!important;
    border: 1px solid #d14343!important;
}
.fleet-remove:hover {
    background: #d1434315!important;
}
</style>
<link rel="stylesheet" href="../premium.css?v=4">
<body>
<header><strong>RODA</strong><a href="../SistemSewaanKereta.html" id="back"></a><button id="theme"></button><button id="language">BM / EN</button>
</header>
<div id="message" role="status">
</div>
<aside id="nav">
</aside>
<main id="content">
</main>
<script>
let lang = localStorage.getItem('roda-language') || 'ms', theme = localStorage.getItem('roda-theme') || 'light', data;
const t = (m, e) => lang === 'en' ? e : m;
const el = (tag, txt, parent) => { let n = document.createElement(tag); if (txt !== undefined)
    n.textContent = txt; if (parent)
    parent.append(n); return n; };
const root = document.getElementById('content'), msg = document.getElementById('message');
async function api(action, p = {}) { let r = await fetch('../api.php?action=' + action, { method: 'POST', ...(p instanceof FormData ? { body: p } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }) }); let raw = await r.text(), d; try {
    d = JSON.parse(raw);
}
catch (e) {
    throw Error("API returned invalid JSON (HTTP " + r.status + "). Check Apache/PHP error log.");
} if (!r.ok || d.error)
    throw Error(d.error || ("HTTP " + r.status)); return d; }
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
let active = 0;
let search = '';
let filter = '';
const money = n => 'RM ' + Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tabs = () => [t('Ringkasan', 'Overview'), t('Tempahan', 'Bookings'), t('Pelanggan & lesen', 'Customers & licences'), t('Transaksi', 'Transactions'), t('Pengurusan fleet', 'Fleet Management'), ...(data?.owner ? [t('Staf', 'Staff'), t('Tetapan', 'Settings')] : [])];
function go(i) { active = i; search = ''; filter = ''; render(); }
function table(s, heads, rows, actions) { let wrap = el('div', undefined, s); wrap.className = 'records'; let tb = el('table', undefined, wrap), head = el('thead', undefined, tb), tr = el('tr', undefined, head); heads.forEach(h => el('th', h, tr)); if (actions)
    el('th', t('Tindakan', 'Actions'), tr); let body = el('tbody', undefined, tb); for (let r of rows) {
    let tr = el('tr', undefined, body);
    r.cells.forEach((v, i) => { let td = el('td', undefined, tr); td.dataset.label = heads[i]; if (i === r.cells.length - 1) {
        let p = el('span', v, td);
        p.className = 'pill';
    }
    else
        td.textContent = v ?? '—'; });
    if (actions) {
        let td = el('td', undefined, tr);
        actions(td, r.raw);
    }
} if (!rows.length) {
    let tr = el('tr', undefined, body), td = el('td', t('Tiada rekod untuk dipaparkan.', 'No records to display.'), tr);
    td.colSpan = heads.length + (actions ? 1 : 0);
    td.className = 'empty';
} }
function render() { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; document.getElementById('back').textContent = 'View Website ↗'; document.getElementById('theme').textContent = theme === 'dark' ? '☀' : '☾'; root.replaceChildren(); let nav = document.getElementById('nav'); nav.replaceChildren(); el('h2', data?.owner ? 'RODA. / ADMIN' : 'RODA. / STAFF', nav); tabs().forEach((v, i) => { let b = button(nav, ['▦  ', '▤  ', '◎  ', '▣  ', '⌖  ', '♙  ', '⚙  '][i] + v, () => go(i)); if (active === i)
    b.className = 'active'; }); button(nav, t('Log keluar', 'Logout'), async () => { await api('admin-logout'); location.href = 'login.php'; }); if (!data)
    return; if (!data.admin) {
    location.href = 'login.php';
    return;
} let B = data.allBookings, C = data.customers, P = data.allPayments, approved = P.filter(p => p.status === 'Approved'), pending = B.filter(b => b.status === 'Menunggu pengesahan'), today = new Date().toLocaleDateString('en-CA'), running = B.filter(b => b.status === 'Sedang disewa'); let s = section(tabs()[active]); let sub = el('p', t('Urus operasi sewaan RODA daripada satu tempat.', 'Manage RODA rental operations in one place.'), s); sub.className = 'muted'; const br = b => ({ raw: b, cells: [b.reference_code, b.name, b.car_id, b.start_date + ' – ' + b.end_date, money(b.total), status(b.status)] }); const bh = [t('Rujukan', 'Reference'), t('Pelanggan', 'Customer'), t('Kereta', 'Vehicle'), t('Tarikh', 'Dates'), t('Jumlah', 'Total'), 'Status']; if (active >= 4) {
    extra(s);
    return;
} if (active === 0) {
    let stats = el('div', undefined, s);
    stats.className = 'stats';
    for (let [label, val] of [[t('Bayaran disahkan', 'Verified revenue'), money(approved.reduce((n, p) => n + Number(p.amount), 0))], [t('Jumlah tempahan', 'Total bookings'), B.length], [t('Sewaan aktif', 'Active rentals'), running.length], [t('Pelanggan', 'Customers'), data.count], [t('Menunggu kelulusan', 'Pending bookings'), pending.length], [t('Sewaan selesai', 'Completed rentals'), B.filter(b => b.status === 'Selesai').length]]) {
        let a = el('article', label, stats);
        el('strong', val, a);
    }
    let grid = el('div', undefined, s);
    grid.className = 'overview-grid';
    let chart = el('div', undefined, grid);
    chart.className = 'panel';
    el('h3', t('Status tempahan', 'Booking breakdown'), chart);
    for (let st of ['Menunggu pengesahan', 'Diluluskan', 'Disahkan', 'Sedang disewa', 'Selesai', 'Ditolak', 'Dibatalkan']) {
        let n = B.filter(b => b.status === st).length, r = el('div', undefined, chart);
        r.className = 'barrow';
        el('span', status(st), r);
        let track = el('div', undefined, r);
        track.className = 'track';
        let fill = el('div', undefined, track);
        fill.className = 'fill';
        fill.style.width = (B.length ? 100 * n / B.length : 0) + '%';
        el('span', n + ' / ' + B.length, r);
    }
    let att = el('div', undefined, grid);
    att.className = 'panel';
    el('h3', t('Perlu perhatian', 'Requires attention'), att);
    for (let [label, n, i] of [[t('Tempahan baharu', 'Pending bookings'), pending.length, 1], [t('Lesen menunggu', 'Pending licences'), C.filter(c => c.status === 'Pending').length, 2], [t('Bayaran menunggu', 'Pending payments'), P.filter(p => p.status === 'Pending').length, 3], [t('Kereta lewat pulang', 'Overdue returns'), running.filter(b => b.end_date < new Date().toISOString().slice(0, 10)).length, 1]]) {
        let r = el('div', undefined, att);
        r.className = 'attention';
        el('span', label, r);
        button(r, String(n) + ' →', () => go(i));
    }
    let recent = section(t('Tempahan terkini', 'Recent bookings'));
    table(recent, bh, B.slice(0, 6).map(br));
    return;
} let rows = active === 1 ? B.map(br) : active === 2 ? C.map(c => ({ raw: c, cells: [c.name, c.email, c.licence || '—', c.expiry || '—', c.status ? status(c.status) : t('Belum dihantar', 'Not submitted')] })) : P.map(p => ({ raw: p, cells: [p.reference_code, (p.method || 'Bank') + ' · ' + p.reference, money(p.amount), status(p.status)] })); let toolbar = el('div', undefined, s); toolbar.className = 'toolbar'; let input = el('input', undefined, toolbar); input.placeholder = t('Cari rekod…', 'Search records…'); input.value = search; let select = el('select', undefined, toolbar); for (let v of ['', ...new Set(rows.map(r => r.cells.at(-1)))]) {
    let o = el('option', v || t('Semua status', 'All statuses'), select);
    o.value = v;
} select.value = filter; let holder = el('div', undefined, s); function draw() { holder.replaceChildren(); table(holder, active === 1 ? bh : active === 2 ? [t('Nama', 'Name'), 'Email', t('Lesen', 'Licence'), t('Tamat', 'Expiry'), 'Status'] : [t('Tempahan', 'Booking'), t('Rujukan bank', 'Bank reference'), t('Jumlah', 'Amount'), 'Status'], rows.filter(r => (!filter || r.cells.at(-1) === filter) && r.cells.join(' ').toLowerCase().includes(search.toLowerCase())), (td, r) => { if(active===1) button(td,t('Butiran','Details'),()=>bookingDetails(r)); if (active === 3 && r.receipt) {
    let a = el('a', t('Resit', 'Receipt'), td);
    a.href = r.receipt;
    a.download = 'receipt-' + r.id + '.png';
} let opts = active === 1 ? ({ 'Menunggu pengesahan': ['Diluluskan', 'Ditolak'], 'Diluluskan': ['Disahkan', 'Ditolak'], 'Disahkan': [], 'Sedang disewa': [] }[r.status] || []) : r.status === 'Pending' ? ['Approved', 'Rejected'] : []; for (let st of opts) {
    let b = button(td, status(st), () => run(active === 1 ? 'admin-booking' : active === 2 ? 'admin-verify' : 'admin-payment', { id: r.id, status: st }));
    if (['Rejected', 'Ditolak'].includes(st))
        b.className = 'reject';
} if (!opts.length)
    el('span', '—', td); }); } input.oninput = () => { search = input.value; draw(); }; select.onchange = () => { filter = select.value; draw(); }; draw(); }
function bookingDetails(b){
 let old=document.getElementById('booking-detail'); if(old)old.remove(); let d=el('dialog',undefined,document.body);d.id='booking-detail';d.className='roda-dialog';
 el('h2',b.reference_code,d);el('p',b.name+' · '+b.car_id+' · '+b.start_date+' – '+b.end_date,d);el('h3',money(b.total)+' · '+status(b.status),d);
 const c=data.customers.find(x=>String(x.id)===String(b.user_id));
 const actions=(parent,action,id,opts)=>opts.forEach(st=>button(parent,status(st),async()=>{await run(action,{id,status:st});d.close();d.remove();}));
 let v=el('article',undefined,d);el('h3',t('Lesen memandu','Driving licence'),v);el('p',c?.licence?c.licence+' · '+c.expiry+' · '+status(c.status):'—',v);if(c?.status==='Pending')actions(v,'admin-verify',c.id,['Approved','Rejected']);
 let pay=el('article',undefined,d);el('h3',t('Pembayaran','Payments'),pay);let pp=data.allPayments.filter(x=>String(x.booking_id)===String(b.id));if(!pp.length)el('p',t('Tiada rekod bayaran','No payment records'),pay);for(const p of pp){el('p',(p.method||'Bank')+' · '+money(p.amount)+' · '+status(p.status),pay);if(p.receipt){let a=el('a',t('Lihat resit','View receipt'),pay);a.href=p.receipt;a.download='receipt.png';}if(p.status==='Pending')actions(pay,'admin-payment',p.id,['Approved','Rejected']);}
 let trip=el('article',undefined,d);el('h3',t('Perjalanan sewaan','Rental journey'),trip);el('p',b.start_date+' '+(b.pickup_time||'10:00')+' → '+b.end_date+' '+(b.return_time||'10:00'),trip);el('p',(b.handover||'Pickup')+' · '+(b.delivery_address||b.location)+' · '+b.phone,trip);el('p',b.stage||status(b.status),trip);let note=el('textarea',undefined,trip);note.placeholder=t('Arahan kepada pelanggan','Instructions for customer');note.maxLength=500;let next=({'':['Preparing'],'Preparing':[b.handover==='Delivery'?'Delivery':'Ready'],'Ready':['Key handed over'],'Delivery':['Key handed over'],'Key handed over':['Active'],'Active':['Returned'],'Returned':['Inspection'],'Inspection':['Completed']})[b.stage||(b.status==='Sedang disewa'?'Active':'')]||[];if(['Diluluskan','Disahkan','Sedang disewa'].includes(b.status))for(let stage of next)button(trip,stage,async()=>{try{await api('admin-journey',{id:b.id,stage,note:note.value});await load();d.close();d.remove();bookingDetails(data.allBookings.find(x=>x.id===b.id));}catch(e){alert(e.message);}});for(let ev of (data.events||[]).filter(x=>x.booking_id===b.id))el('p',ev.created_at+' · '+ev.stage+' · '+ev.staff_name+' · '+ev.note,trip);
 actions(d,'admin-booking',b.id,({'Menunggu pengesahan':['Diluluskan','Ditolak'],'Diluluskan':['Disahkan','Ditolak'],'Disahkan':[],'Sedang disewa':[]}[b.status]||[]));button(d,t('Tutup','Close'),()=>{d.close();d.remove();});d.showModal();}
function extra(s) { if (active === 4) {
    fleetUI(s).catch(e => msg.textContent = e.message);
    return;
} if(active===5){ let f = el('form', undefined, s), n = field(f, t('Nama staf', 'Staff name'), 'text'), e = field(f, 'Email', 'email'), p = field(f, t('Kata laluan', 'Password'), 'password'); p.minLength = 8; el('button', t('Cipta staf', 'Create staff'), f); f.onsubmit = x => { x.preventDefault(); run('admin-staff-create', { name: n.value, email: e.value, password: p.value }); }; for (let a of data.employees) {
    let r = row(s, a.name + ' · ' + a.email);
    button(r, Number(a.active) ? t('Nyahaktif', 'Disable') : t('Aktifkan', 'Enable'), () => run('admin-staff-toggle', { id: a.id, active: !Number(a.active) }));
} return; } el('h3', t('Tetapan pembayaran','Payment settings'), s); let bank=el('textarea',undefined,s); bank.value=data.bank||''; bank.placeholder=t('Nama bank, nama pemegang dan nombor akaun','Bank name, account holder and account number'); bank.maxLength=500; bank.rows=4; bank.style.cssText='display:block;width:100%;max-width:500px;margin:12px 0'; button(s,t('Simpan maklumat bank','Save bank details'),()=>run('admin-bank',{bank:bank.value})); el('h3', 'DuitNow QR', s); if (data.qr) {
    let img = el('img', undefined, s);
    img.src = data.qr;
    img.style.maxWidth = '180px';
} let file = el('input', undefined, s); file.type = 'file'; file.accept = 'image/png,image/jpeg'; button(s, t('Simpan QR', 'Save QR'), () => { let f = file.files[0]; if (!f || f.size > 2000000) {
    msg.textContent = 'PNG/JPG, max 2 MB';
    return;
} let r = new FileReader(); r.onload = () => run('admin-qr', { qr: r.result }); r.readAsDataURL(f); }); button(s, t('Buang QR', 'Remove QR'), () => run('admin-qr', { qr: '' })); }
async function load() { try {
    data = await api('admin-data');
    render();
}
catch (e) {
    msg.textContent = e.message;
} }
document.getElementById('theme').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('roda-theme', theme); render(); };
document.getElementById('language').onclick = () => { lang = lang === 'ms' ? 'en' : 'ms'; localStorage.setItem('roda-language', lang); render(); };
</script>
<script src="fleet-ui.js?v=5">
</script>
<script>
render();
load();
</script>
</body>
</html>

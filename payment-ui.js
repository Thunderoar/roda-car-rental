(() => {
    let lang = localStorage.getItem('roda-language') || 'ms', theme = localStorage.getItem('roda-theme') || 'light', data;
    const t = (m, e) => lang === 'en' ? e : m;
    const el = (tag, txt, parent) => { let n = document.createElement(tag); if (txt !== undefined)
        n.textContent = txt; if (parent)
        parent.append(n); return n; };
    const root = document.getElementById('payment-content'), msg = document.getElementById('payment-message');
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
    function section(title) { let s = el('section', undefined, root); s.className = 'payment-card'; el('h2', title, s); return s; }
    function field(form, label, type, value = '') { let l = el('label', label, form), i = el('input', undefined, l); i.type = type; i.value = value ?? ''; i.required = true; return i; }
    function row(s, txt) { let a = el('article', undefined, s); el('p', txt, a); return a; }
    function status(s) { return lang === 'ms' ? ({ Pending: 'Menunggu', Approved: 'Diluluskan', Rejected: 'Ditolak' }[s] || s) : ({ 'Menunggu pengesahan': 'Pending', 'Diluluskan': 'Approved', 'Ditolak': 'Rejected', 'Disahkan': 'Confirmed', 'Sedang disewa': 'Ongoing', 'Selesai': 'Completed', 'Dibatalkan': 'Cancelled' }[s] || s); }
    function render() { root.replaceChildren(); if (!data)
        return; let s = section(t('Pengesahan pelanggan', 'Customer verification')), v = data.verification || {}; el('p', status(v.status || t('Belum dihantar', 'Not submitted')), s); let f = el('form', undefined, s), l = field(f, t('Nombor lesen', 'Licence number'), 'text', v.licence), e = field(f, t('Tarikh tamat', 'Expiry date'), 'date', v.expiry); el('button', t('Hantar pengesahan', 'Submit verification'), f).className = 'primary-button'; f.onsubmit = x => { x.preventDefault(); run('verify-submit', { licence: l.value, expiry: e.value }); }; s = section(t('Pembayaran & tempahan', 'Payments & bookings')); el('p', t('Masukkan rujukan pindahan bank sebenar selepas membuat bayaran kepada pengendali. Deposit 20% ialah bayaran pendahuluan, bukan caj tambahan.', 'Enter the actual bank transfer reference after paying the operator. The 20% deposit is an advance payment, not an extra charge.'), s); for (let b of data.bookings) {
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
                el('button', t('Hantar bayaran', 'Submit payment'), f).className = 'primary-button';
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
        msg.textContent = '';
        render();
    }
    catch (e) {
        msg.textContent = e.message;
    } }
    window.rodaPaymentLoad = () => { lang = localStorage.getItem('roda-language') || 'ms'; data = null; root.replaceChildren(); msg.textContent = t('Memuatkan maklumat…', 'Loading information…'); load(); };
    document.getElementById('language-toggle').addEventListener('change', () => { lang = localStorage.getItem('roda-language') || 'ms'; if (document.getElementById('payment-view').classList.contains('active'))
        render(); });
    window.addEventListener('roda:logout', () => { data = null; root.replaceChildren(); msg.textContent = ''; });
})();

function vehicleImage(path) { return path && path.startsWith('uploads/vehicles/') ? '../' + path : path; }
async function fleetUI(s) {
    const d = await api('admin-fleet-list');
    if (!s.isConnected)
        return;
    const stats = el('div', undefined, s);
    stats.className = 'stats';
    for (const [label, n] of [[t('Jumlah kereta', 'Total vehicles'), d.vehicles.filter(v => !Number(v.archived)).length], [t('Tersedia', 'Available'), d.vehicles.filter(v => !Number(v.archived) && v.status === 'Available' && !Number(v.rented)).length], [t('Disewa', 'Rented'), d.vehicles.filter(v => Number(v.rented)).length], [t('Penyelenggaraan', 'Maintenance'), d.vehicles.filter(v => v.status === 'Maintenance' && !Number(v.archived)).length]]) {
        let a = el('article', label, stats);
        el('strong', n, a);
    }
    let editor = el('div', undefined, s);
    button(s, t('+ Tambah kereta', '+ Add vehicle'), () => edit({}));
    let search = el('input', undefined, s);
    search.placeholder = t('Cari kereta atau plat', 'Search vehicle or plate');
    search.style.margin = '12px';
    let holder = el('div', undefined, s);
    function edit(v) { editor.replaceChildren(); let modal = el('dialog', undefined, editor); modal.className = 'fleet-modal'; let head = el('div', undefined, modal); head.className = 'fleet-head'; let title = el('div', undefined, head); el('h2', v.id ? t('Edit kereta', 'Edit vehicle') : t('Tambah kereta', 'Add vehicle'), title); el('p', t('Lengkapkan maklumat kereta di bawah.', 'Complete the vehicle details below.'), title); button(head, '×', () => modal.close()).className = 'fleet-close'; modal.onclose = () => editor.replaceChildren(); let f = el('form', undefined, modal); f.className = 'fleet-form'; let inputs = {}; const groups = {}; function group(key, title) { if (!groups[key]) {
        let g = el('div', undefined, f);
        g.className = 'fleet-group';
        el('h3', ({ basic: '▣', spec: '⚙', rental: '◇', photo: '▧' }[key] || '') + '  ' + title, g);
        let grid = el('div', undefined, g);
        grid.className = 'fleet-fields';
        groups[key] = grid;
    } return groups[key]; } const basic = group('basic', t('Maklumat kereta', 'Vehicle information')), spec = group('spec', t('Spesifikasi', 'Specifications')), rental = group('rental', t('Maklumat sewaan', 'Rental information')); for (let [k, label, type, def] of [['name', t('Nama / model', 'Name / model'), 'text', ''], ['plate', t('Nombor plat', 'Plate number'), 'text', ''], ['year', t('Tahun', 'Year'), 'number', ''], ['colour', t('Warna', 'Colour'), 'text', ''], ['seats', t('Tempat duduk', 'Seats'), 'number', 5], ['mileage', 'Mileage (km)', 'number', 0], ['location', t('Lokasi', 'Location'), 'text', ''], ['description', t('Penerangan', 'Description'), 'text', ''], ['price', t('Harga sehari (RM)', 'Daily rate (RM)'), 'number', 0]]) {
        let target = ['name', 'plate', 'year', 'colour'].includes(k) ? basic : ['seats', 'mileage'].includes(k) ? spec : rental;
        let i = field(target, label, type, v[k] ?? def);
        if (k === 'description') {
            let area = el('textarea', undefined, i.parentElement);
            area.value = i.value;
            area.rows = 3;
            i.remove();
            i = area;
            i.parentElement.classList.add('fleet-wide');
        }
        i.required = ['name', 'location', 'seats'].includes(k);
        if (k === 'price') {
            i.step = '.01';
            i.min = '0';
            i.disabled = !data.owner;
        }
        inputs[k] = i;
    } for (let [k, label, opts] of [['category', t('Kategori', 'Category'), ['Kompak', 'Sedan', 'SUV', 'Premium', 'MPV']], ['transmission', t('Transmisi', 'Transmission'), ['Auto', 'Manual']], ['fuel', t('Bahan api', 'Fuel'), ['Petrol', 'Diesel', 'Hybrid', 'Electric']], ['status', 'Status', ['Available', 'Maintenance', 'Unavailable']]]) {
        let l = el('label', label, k === 'status' ? rental : spec), i = el('select', undefined, l);
        for (let x of opts) {
            let o = el('option', x, i);
            o.value = x;
        }
        i.value = v[k] || opts[0];
        inputs[k] = i;
    } let photo = group('photo', t('Gambar kereta', 'Vehicle image')); let file = field(photo, t('Pilih gambar', 'Choose image'), 'file'); file.parentElement.classList.add('fleet-wide'); file.required = false; file.accept = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp'; let upload = file.parentElement; upload.classList.add('fleet-upload'); let preview = el('img', undefined, upload); preview.alt = t('Pratonton gambar', 'Image preview'); preview.hidden = !v.image; if (v.image)
        preview.src = vehicleImage(v.image); file.onchange = () => { let img = file.files[0]; if (img) {
        let r = new FileReader();
        r.onload = () => { preview.src = r.result; preview.hidden = false; };
        r.readAsDataURL(img);
    } }; let actions = el('div', undefined, f); actions.className = 'fleet-actions'; button(actions, t('Batal', 'Cancel'), () => modal.close()).className = 'fleet-cancel'; let save = el('button', t('Simpan', 'Save'), actions); save.type = 'submit'; let feedback = el('p', '', f); feedback.setAttribute('role', 'alert'); feedback.style.cssText = 'color:#dc2626;white-space:normal;padding:0 0 12px'; actions.before(feedback); f.onsubmit = async (e) => { e.preventDefault(); if (save.disabled)
        return; save.disabled = true; feedback.textContent = t('Sedang menyimpan…', 'Saving…'); try {
        let payload = new FormData();
        payload.append('id', v.id || '');
        for (let k in inputs)
            payload.append(k, inputs[k].value);
        let img = file.files[0];
        if (img) {
            if (img.size > 20 * 1024 * 1024)
                throw Error(t('Gambar maksimum 20 MB.', 'Image maximum 20 MB.'));
            payload.append('vehicle_image', img);
        }
        let result = await api('admin-fleet-save', payload);
        if (!result.ok)
            throw Error(result.error || 'Save failed');
        modal.close();
        await load();
        alert(t('Maklumat kereta berjaya disimpan.', 'Vehicle saved successfully.'));
    }
    catch (err) {
        feedback.textContent = err.message;
        feedback.scrollIntoView({ block: 'nearest' });
        save.disabled = false;
    } }; f.addEventListener('invalid', e => { feedback.textContent = t('Sila semak ruangan: ', 'Please check: ') + e.target.parentElement.textContent.trim() + ' — ' + e.target.validationMessage; }, true); modal.showModal(); }
    function draw() { holder.replaceChildren(); for (let v of d.vehicles.filter(v => (v.name + ' ' + (v.plate || '')).toLowerCase().includes(search.value.toLowerCase()))) {
        let a = el('article', undefined, holder);
        a.className = 'fleet-card';
        let img = el('img', undefined, a);
        img.src = vehicleImage(v.image) || '../vehicle-placeholder.svg';
        img.alt = v.name;
        let b = el('div', undefined, a);
        el('h3', v.name, b);
        el('p', (v.plate || '—') + ' · ' + v.location + ' · ' + money(v.price) + '/day', b);
        el('span', Number(v.archived) ? 'Archived' : Number(v.rented) ? 'Rented' : v.status, b).className = 'pill';
        if (!Number(v.archived)) {
            button(b, t('Edit', 'Edit'), () => edit(v));
            button(b, t('Servis', 'Maintenance'), () => { let notes = prompt(t('Catatan servis', 'Maintenance notes')); if (notes)
                run('admin-fleet-maintenance', { id: v.id, notes }); });
        }
        if (data.owner) {
            let archived = Number(v.archived);
            let del = button(b, archived ? t('Pulihkan', 'Restore') : t('Padam daripada senarai', 'Remove from listing'), async () => { if (!confirm(archived ? t('Pulihkan kereta ini?', 'Restore this vehicle?') : t('Keluarkan kereta ini daripada senarai pelanggan? Rekod tempahan lama dikekalkan.', 'Remove this vehicle from customer listings? Booking history is retained.')))
                return; del.disabled = true; try {
                await api('admin-fleet-archive', { id: v.id });
                await load();
                alert(archived ? t('Kereta dipulihkan.', 'Vehicle restored.') : t('Kereta berjaya dikeluarkan daripada senarai.', 'Vehicle removed from listing.'));
            }
            catch (e) {
                alert(e.message === 'Resolve active bookings first' ? t('Kereta masih mempunyai tempahan aktif. Selesaikan atau batalkan tempahan terlebih dahulu.', 'This vehicle has active bookings. Complete or cancel them first.') : e.message);
                del.disabled = false;
            } });
            del.classList.add('fleet-remove');
        }
    } }
    search.oninput = draw;
    draw();
    let logs = section(t('Aktiviti kereta', 'Vehicle activity'));
    table(logs, ['Vehicle', 'Staff', 'Action', 'Date'], d.logs.map(x => ({ cells: [d.vehicles.find(v => v.id === x.car_id)?.name || x.car_id, x.actor || x.actor_id, x.action, x.created_at] })));
    let maint = section(t('Rekod servis', 'Maintenance records'));
    table(maint, ['Vehicle', 'Notes', 'Date'], d.maintenance.map(x => ({ cells: [d.vehicles.find(v => v.id === x.car_id)?.name || x.car_id, x.notes, x.created_at] })));
}

'use strict';

const fleetModelPhotos = {
    'Perodua Axia': 'axia',
    'Honda City': 'city',
    'Toyota Corolla Altis': 'corolla',
    'Perodua Myvi': 'myvi',
    'Toyota Vellfire': 'vellfire',
    'Proton X50': 'x50'
};

const maintenanceTypes = {
    routine: ['Servis berkala', 'Routine service'],
    inspection: ['Pemeriksaan', 'Inspection'],
    repair: ['Pembaikan', 'Repair'],
    tyres: ['Tayar', 'Tyres'],
    other: ['Lain-lain', 'Other']
};

function maintenanceType(record) {
    return record.service_type ? staffLabel(maintenanceTypes, record.service_type) : t('Catatan terdahulu', 'Earlier entry');
}

function maintenanceDate(record) {
    return record.service_date ? dateLabel(record.service_date) : staffDateTime(record.created_at);
}

function fleetPhoto(parent, vehicle) {
    const frame = el('div', undefined, parent);
    frame.className = 'fleet-photo';
    const image = el('img', undefined, frame);
    image.alt = '';
    image.loading = 'lazy';
    const caption = el('span', undefined, frame);
    const storedReference = vehicle.image?.startsWith('fleet-photos/');
    const stored = vehicle.image?.startsWith('uploads/vehicles/') ? '../' + vehicle.image : vehicle.image;
    const model = Object.hasOwn(fleetModelPhotos, vehicle.name)
        ? fleetModelPhotos[vehicle.name]
        : Object.values(fleetModelPhotos).find(id => id === vehicle.id);
    const reference = storedReference ? '../' + stored : model && `../fleet-photos/${model}.webp`;

    function show(selected) {
        const sources = [
            [selected, t('Pratonton muat naik', 'Upload preview')],
            [!storedReference && stored, t('Foto kenderaan', 'Vehicle photo')],
            [reference, t('Foto rujukan model', 'Model reference photo')],
            ['../vehicle-placeholder.svg', t('Tiada foto', 'No photo')]
        ].filter(([path]) => path);
        function next() {
            const [path, label] = sources.shift();
            image.onerror = sources.length ? next : null;
            caption.textContent = label;
            image.src = path;
        }
        next();
    }

    show();
    return show;
}

function bookingVehiclePhoto(parent, booking) {
    const photos = data.vehiclePhotos || {};
    fleetPhoto(parent, {
        id: booking.car_id,
        name: booking.carName,
        image: Object.hasOwn(photos, booking.car_id) ? photos[booking.car_id] : null
    });
}

async function fleetUI(parent) {
    const loading = el('p', t('Memuatkan kenderaan…', 'Loading vehicles…'), parent);
    loading.setAttribute('role', 'status');
    let dataSet;
    try {
        dataSet = await api('staff-fleet-list');
    } catch (error) {
        if (loading.isConnected) {
            loading.textContent = error.message;
            button(parent, t('Cuba lagi', 'Try again'), () => {
                parent.replaceChildren();
                fleetUI(parent);
            });
        }
        return;
    }
    if (!loading.isConnected) return;
    loading.remove();

    const statuses = ['Available', 'Rented', 'Maintenance', 'Unavailable', 'Archived'];
    const fleetStatus = vehicle => Number(vehicle.archived) ? 'Archived' : Number(vehicle.rented) ? 'Rented' : vehicle.status;
    const visible = dataSet.vehicles.filter(vehicle => !Number(vehicle.archived));
    const summary = summaryStats(parent, [
        [t('Jumlah kenderaan', 'Total vehicles'), visible.length],
        [t('Tersedia', 'Available'), visible.filter(vehicle => fleetStatus(vehicle) === 'Available').length],
        [t('Sedang disewa', 'Rented'), dataSet.vehicles.filter(vehicle => Number(vehicle.rented)).length],
        [t('Dalam servis', 'Maintenance'), visible.filter(vehicle => vehicle.status === 'Maintenance').length]
    ]);
    summary.classList.add('fleet-stats');
    const inventory = el('section', undefined, parent);
    inventory.className = 'staff-panel fleet-inventory';
    inventory.setAttribute('aria-labelledby', 'fleet-inventory-title');
    const header = el('header', undefined, inventory);
    header.className = 'fleet-inventory-header';
    iconLabel(el('h2', t('Inventori kenderaan', 'Vehicle inventory'), header), 'vehicle').id = 'fleet-inventory-title';
    button(header, t('Tambah kereta', 'Add vehicle'), () => editVehicle({}), 'primary-button');
    recordToolbar(inventory, t('Model, plat atau lokasi', 'Model, plate or location'), statuses.map(state => [state, status(state)]), (list, term, state, reset) => {
        const vehicles = dataSet.vehicles.filter(vehicle => (!state || fleetStatus(vehicle) === state) &&
            [vehicle.name, vehicle.plate, vehicle.location, vehicle.category].join(' ').toLocaleLowerCase().includes(term));
        if (!vehicles.length) {
            emptyState(list, t('Tiada kereta ditemui.', 'No vehicles found.'), term || state ? reset : null);
            return;
        }
        list.className = 'fleet-grid';
        for (const vehicle of vehicles) {
            const card = el('article', undefined, list);
            card.className = 'fleet-card';
            card.setAttribute('aria-label', vehicle.name);
            const media = el('div', undefined, card);
            media.className = 'fleet-card-media';
            fleetPhoto(media, vehicle);
            const state = fleetStatus(vehicle);
            badge(media, status(state), state);

            const content = el('div', undefined, card);
            content.className = 'fleet-card-body';
            if (vehicle.category) {
                const category = vehicle.category === 'Kompak' ? t('Kompak', 'Compact') : vehicle.category;
                el('p', category, content).className = 'fleet-card-category';
            }
            el('h3', vehicle.name, content);
            const identity = el('div', undefined, content);
            identity.className = 'fleet-card-identity';
            if (vehicle.location) el('span', vehicle.location, identity);
            if (vehicle.plate) el('span', vehicle.plate, identity).className = 'fleet-card-plate';
            staffFields(content, [
                [t('Tempat duduk', 'Seats'), String(vehicle.seats)],
                [t('Transmisi', 'Transmission'), vehicle.transmission === 'Auto' ? t('Automatik', 'Automatic') : vehicle.transmission]
            ]);
            const rate = el('dl', undefined, content);
            rate.className = 'fleet-card-rate';
            el('dt', t('Harga sehari', 'Daily rate'), rate);
            el('dd', money(vehicle.price), rate);

            const archived = Number(vehicle.archived);
            if (archived && !data.owner) continue;
            const actions = el('footer', undefined, card);
            actions.className = 'fleet-card-actions';
            if (!archived) {
                button(actions, t('Edit kereta', 'Edit vehicle'), () => editVehicle(vehicle));
                button(actions, t('Catat servis', 'Log maintenance'), () => maintainVehicle(vehicle, state));
            }
            if (data.owner) {
                const lifecycle = button(actions, archived ? t('Pulihkan', 'Restore') : t('Arkibkan', 'Archive'),
                    () => archiveVehicle(vehicle), archived ? 'primary-button' : 'danger-button');
                lifecycle.classList.add('fleet-card-lifecycle');
            }
        }
    });
    const footer = el('footer', undefined, inventory);
    footer.className = 'fleet-credits';
    const credits = el('a', t('Kredit foto rujukan model', 'Model photo credits'), footer);
    credits.href = '../fleet-photos/credits.html';

    const vehicleNames = new Map(dataSet.vehicles.map(vehicle => [vehicle.id, vehicle.name]));
    const maintenance = section(t('Rekod servis', 'Maintenance records'), 'tool', parent, 'staff-panel fleet-maintenance-records');
    const vehicleFilter = staffSelect(maintenance, t('Tapis mengikut kenderaan', 'Filter by vehicle'),
        [['', t('Semua kenderaan', 'All vehicles')], ...vehicleNames]);
    const records = el('div', undefined, maintenance);
    function drawMaintenance() {
        records.replaceChildren();
        const matching = dataSet.maintenance.filter(record => !vehicleFilter.value || record.car_id === vehicleFilter.value);
        table(records, [t('Kereta', 'Vehicle'), t('Servis', 'Service'), t('Tarikh servis / rekod', 'Service / log date'),
            t('Odometer', 'Odometer'), t('Catatan', 'Notes'), t('Dicatat oleh', 'Logged by')], matching.map(record => ({
            cells: [vehicleNames.get(record.car_id) || record.car_id, maintenanceType(record), maintenanceDate(record),
                record.odometer_km == null ? null : Number(record.odometer_km).toLocaleString('en-MY') + ' km',
                record.notes, record.actor || record.actor_id]
        })));
    }
    vehicleFilter.onchange = drawMaintenance;
    drawMaintenance();

    const logs = section(t('Aktiviti kereta', 'Vehicle activity'), 'history', parent);
    const activity = {
        Created: ['Dicipta', 'Created'], Updated: ['Dikemas kini', 'Updated'], Archived: ['Diarkibkan', 'Archived'],
        Restored: ['Dipulihkan', 'Restored'], Maintenance: ['Servis', 'Maintenance']
    };
    const vehicleLabel = t('Kereta', 'Vehicle');
    const date = t('Tarikh', 'Date');
    table(logs, [vehicleLabel, t('Staf', 'Staff'), t('Tindakan', 'Action'), date], dataSet.logs.map(log => ({
        cells: [vehicleNames.get(log.car_id) || log.car_id, log.actor || log.actor_id, staffLabel(activity, log.action), staffDateTime(log.created_at)]
    })));
}

function editVehicle(vehicle) {
    const editing = Boolean(vehicle.id);
    const canPrice = Boolean(data.owner);
    const maxPhotoMb = Number(document.body.dataset.vehicleUploadMb);
    const dialog = staffDialog(editing ? t('Edit kereta', 'Edit vehicle') : t('Tambah kereta', 'Add vehicle'), 'vehicle');
    dialog.classList.add('vehicle-editor');
    const form = el('form', undefined, dialog);
    form.method = 'post';
    const workspace = el('div', undefined, form);
    workspace.className = 'vehicle-editor-layout';
    const sidebar = el('div', undefined, workspace);
    sidebar.className = 'vehicle-editor-preview';
    const preview = el('div', undefined, sidebar);
    preview.className = 'vehicle-editor-preview-card';
    const showPhoto = fleetPhoto(preview, vehicle);
    const previewDetails = el('div', undefined, preview);
    previewDetails.className = 'vehicle-editor-preview-details';
    el('p', t('Pratonton kenderaan', 'Vehicle preview'), previewDetails).className = 'vehicle-editor-preview-label';
    const previewName = el('strong', undefined, previewDetails);
    const previewMeta = el('p', undefined, previewDetails);
    const previewState = el('div', undefined, previewDetails);

    const file = field(sidebar, editing ? t('Gantikan foto', 'Replace photo') : t('Foto kenderaan', 'Vehicle photo'), 'file');
    file.required = false;
    file.accept = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp';
    el('p', t(`JPG, PNG, WebP, GIF atau BMP · Maksimum ${maxPhotoMb} MB`, `JPG, PNG, WebP, GIF or BMP · Up to ${maxPhotoMb} MB`), sidebar)
        .className = 'vehicle-editor-hint';
    const photoFeedback = staffStatus(sidebar);
    const removePhoto = button(sidebar, t('Buang pilihan foto', 'Clear photo selection'), () => {
        file.value = '';
        file.onchange();
        file.focus();
    });
    removePhoto.hidden = true;

    const sections = el('div', undefined, workspace);
    sections.className = 'vehicle-editor-sections';
    const inputs = {};

    function group(title, icon) {
        const panel = el('fieldset', undefined, sections);
        panel.className = 'fleet-fields';
        iconLabel(el('span', title, el('legend', undefined, panel)), icon);
        return panel;
    }

    function addFields(parent, fields) {
        for (const [key, label, type, fallback, required = false] of fields) {
            const input = field(parent, label, type, vehicle[key] ?? fallback);
            input.required = required;
            inputs[key] = input;
        }
    }

    function select(parent, key, title, options) {
        inputs[key] = staffSelect(parent, title, options, vehicle[key] || options[0][0]);
    }

    const basic = group(t('Maklumat kereta', 'Vehicle information'), 'vehicle');
    addFields(basic, [
        ['name', t('Nama atau model', 'Name or model'), 'text', '', true],
        ['plate', t('Nombor plat', 'Plate number'), 'text', ''],
        ['year', t('Tahun', 'Year'), 'number', ''],
        ['colour', t('Warna', 'Colour'), 'text', '']
    ]);
    inputs.name.maxLength = 120;
    inputs.plate.maxLength = 30;
    inputs.colour.maxLength = 40;
    inputs.year.min = 1900;
    inputs.year.max = new Date().getFullYear() + 1;

    const rental = group(t('Harga dan ketersediaan', 'Rates and availability'), 'calendar');
    select(rental, 'status', t('Status sewaan', 'Rental status'), ['Unavailable', 'Available', 'Maintenance'].map(value => [value, status(value)]));
    addFields(rental, [
        ['price', t('Harga sehari (RM)', 'Daily rate (RM)'), 'number', 0, canPrice],
        ['location', t('Lokasi kenderaan', 'Fleet location'), 'text', '', true]
    ]);
    inputs.location.maxLength = 255;
    inputs.location.parentElement.classList.add('fleet-wide');
    inputs.price.step = '.01';
    inputs.price.max = '99999999';
    inputs.price.readOnly = !canPrice;
    if (!canPrice) el('small', t('Pemilik sahaja boleh mengubah kadar.', 'Only the owner can change the rate.'), inputs.price.parentElement).className = 'vehicle-editor-hint';
    if (!canPrice && Number(inputs.price.value) <= 0) {
        inputs.status.querySelector('option[value="Available"]').disabled = true;
        if (inputs.status.value === 'Available') inputs.status.value = 'Unavailable';
        inputs.status.disabled = !editing;
    }
    const availability = el('p', undefined, rental);
    availability.className = 'fleet-wide vehicle-editor-availability';

    const specs = group(t('Spesifikasi', 'Specifications'), 'settings');
    addFields(specs, [
        ['seats', t('Tempat duduk', 'Seats'), 'number', 5, true],
        ['mileage', t('Perbatuan (km)', 'Mileage (km)'), 'number', 0]
    ]);
    inputs.seats.min = 1;
    inputs.seats.max = 20;
    inputs.mileage.min = 0;
    inputs.mileage.max = '2147483647';
    select(specs, 'category', t('Kategori', 'Category'), [
        ['Kompak', t('Kompak', 'Compact')], ...['Sedan', 'SUV', 'Premium', 'MPV'].map(value => [value, value])
    ]);
    select(specs, 'transmission', t('Transmisi', 'Transmission'), [['Auto', t('Automatik', 'Automatic')], ['Manual', 'Manual']]);
    select(specs, 'fuel', t('Bahan api', 'Fuel'), [
        ['Petrol', 'Petrol'], ['Diesel', 'Diesel'], ['Hybrid', t('Hibrid', 'Hybrid')], ['Electric', t('Elektrik', 'Electric')]
    ]);

    const description = el('label', t('Penerangan (pilihan)', 'Description (optional)'), specs);
    description.className = 'fleet-wide';
    inputs.description = el('textarea', undefined, description);
    inputs.description.value = vehicle.description || '';
    inputs.description.rows = 3;
    inputs.description.maxLength = 500;

    const footer = el('footer', undefined, form);
    footer.className = 'vehicle-editor-footer';
    const feedback = staffStatus(footer);
    const actions = el('div', undefined, footer);
    actions.className = 'staff-actions fleet-actions';
    const changes = el('p', undefined, actions);
    changes.className = 'vehicle-editor-hint vehicle-editor-changes';
    const cancel = button(actions, t('Batal', 'Cancel'), requestClose);
    const save = el('button', editing ? t('Simpan perubahan', 'Save changes') : t('Tambah kereta', 'Add vehicle'), actions);
    save.className = 'primary-button';
    const discard = el('div', undefined, footer);
    discard.className = 'staff-actions vehicle-editor-discard';
    discard.hidden = true;
    const discardTitle = el('strong', t('Buang perubahan yang belum disimpan?', 'Discard unsaved changes?'), discard);
    const keep = button(discard, t('Teruskan mengedit', 'Keep editing'), () => {
        discard.hidden = true;
        actions.hidden = false;
        cancel.focus();
    });
    keep.setAttribute('aria-describedby', 'vehicle-editor-discard-title');
    discardTitle.id = 'vehicle-editor-discard-title';
    button(discard, t('Buang perubahan', 'Discard changes'), () => dialog.close(), 'danger-button');

    const fields = Object.entries(inputs);
    const original = Object.fromEntries(fields.map(([key, input]) => [key, input.value]));
    let selectedPhoto = null;
    let previewUrl = '';
    let checkingPhoto = false;
    let saving = false;

    function changedFields() {
        return fields.filter(([key, input]) => original[key] !== input.value);
    }

    function requestClose() {
        if (saving) return;
        if (!changedFields().length && !file.files.length) return dialog.close();
        actions.hidden = true;
        discard.hidden = false;
        keep.focus();
    }

    function updatePreview() {
        const listing = inputs.status.value;
        const listed = listing === 'Available';
        const priced = Number(inputs.price.value) > 0;
        inputs.price.min = listed ? '.01' : '0';
        previewName.textContent = inputs.name.value.trim() || t('Kenderaan baharu', 'New vehicle');
        previewMeta.textContent = [inputs.plate.value.trim().toUpperCase(), inputs.location.value.trim()].filter(Boolean).join(' · ');
        previewState.replaceChildren();
        badge(previewState, status(listing), listing);
        el('strong', money(inputs.price.value) + ' ' + t('/ hari', '/ day'), previewState);
        availability.textContent = listed
            ? priced ? t('Dipaparkan dalam senarai pelanggan apabila disimpan.', 'Shown in customer listings when saved.')
                : t('Masukkan kadar harian melebihi RM 0 untuk menyenaraikan kenderaan.', 'Enter a daily rate above RM 0 to list this vehicle.')
            : t('Disembunyikan daripada senarai pelanggan. Tempahan sedia ada kekal.', 'Hidden from customer listings. Existing bookings stay in place.');
        const dirty = changedFields().length > 0 || selectedPhoto;
        changes.textContent = dirty ? t('Perubahan belum disimpan', 'Unsaved changes')
            : editing ? t('Tiada perubahan', 'No changes') : '';
        save.disabled = saving || checkingPhoto || (editing && !dirty);
    }

    dialog.querySelector('.staff-header button').onclick = requestClose;
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        requestClose();
    });
    dialog.addEventListener('close', () => URL.revokeObjectURL(previewUrl));
    form.addEventListener('input', updatePreview);
    form.addEventListener('change', updatePreview);
    file.onchange = async () => {
        URL.revokeObjectURL(previewUrl);
        previewUrl = '';
        selectedPhoto = null;
        checkingPhoto = false;
        removePhoto.hidden = true;
        showPhoto();
        staffFeedback(photoFeedback);
        const candidate = file.files[0];
        if (!candidate) return updatePreview();
        if (candidate.size > maxPhotoMb * 1024 * 1024) {
            file.value = '';
            staffFeedback(photoFeedback, t(`Gambar maksimum ${maxPhotoMb} MB.`, `Choose an image up to ${maxPhotoMb} MB.`), true);
            return updatePreview();
        }
        const url = URL.createObjectURL(candidate);
        previewUrl = url;
        checkingPhoto = true;
        updatePreview();
        const image = new Image();
        image.src = url;
        try {
            await image.decode();
            if (previewUrl !== url || !dialog.open) return;
            if (image.naturalWidth * image.naturalHeight > 40000000) throw Error();
            selectedPhoto = candidate;
            showPhoto(url);
            removePhoto.hidden = false;
            staffFeedback(photoFeedback, t('Foto baharu sedia untuk disimpan.', 'New photo ready to save.'));
        } catch {
            if (previewUrl !== url || !dialog.open) return;
            URL.revokeObjectURL(url);
            previewUrl = '';
            file.value = '';
            staffFeedback(photoFeedback, t('Pilih gambar yang sah, maksimum 40 megapiksel.', 'Choose a valid image up to 40 megapixels.'), true);
        }
        checkingPhoto = false;
        updatePreview();
    };

    form.onsubmit = async event => {
        event.preventDefault();
        if (save.disabled || !discard.hidden) return;
        const payload = new FormData();
        payload.append('id', vehicle.id || '');
        if (editing) payload.append('partial', '1');
        for (const [key, input] of editing ? changedFields() : fields) {
            if (!input.readOnly) payload.append(key, input.value.trim());
        }
        if (selectedPhoto) payload.append('vehicle_image', selectedPhoto);
        saving = true;
        workspace.inert = true;
        cancel.disabled = true;
        try {
            await saveDialogChange(dialog, save, feedback, 'staff-fleet-save', payload,
                editing ? t('Perubahan kenderaan disimpan.', 'Vehicle changes saved.') : t('Kenderaan ditambah.', 'Vehicle added.'));
        } finally {
            saving = false;
            workspace.inert = false;
            cancel.disabled = false;
            if (dialog.open) updatePreview();
        }
    };
    updatePreview();
}

function maintainVehicle(vehicle, state) {
    const dialog = staffDialog(t('Catat servis', 'Log maintenance'), 'tool');
    dialog.classList.add('fleet-modal', 'maintenance-dialog');
    const vehicleSummary = el('div', undefined, dialog);
    vehicleSummary.className = 'maintenance-vehicle';
    fleetPhoto(vehicleSummary, vehicle);
    const identity = el('div', undefined, vehicleSummary);
    el('h3', vehicle.name, identity);
    el('p', [vehicle.plate, vehicle.location].filter(Boolean).join(' · '), identity);
    badge(identity, status(state), state);

    const form = el('form', undefined, dialog);
    form.className = 'staff-form';
    form.method = 'post';
    const fields = el('div', undefined, form);
    fields.className = 'maintenance-fields';
    const serviceType = staffSelect(fields, t('Jenis servis', 'Service type'), [
        ['', t('Pilih jenis servis', 'Choose service type')],
        ...Object.entries(maintenanceTypes).map(([key, labels]) => [key, t(...labels)])
    ]);
    serviceType.required = true;
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const today = `${year}-${month}-${day}`;
    const serviceDate = field(fields, t('Tarikh servis', 'Service date'), 'date', today);
    serviceDate.min = '1900-01-01';
    serviceDate.max = today;
    const odometer = field(fields, t('Odometer (km, pilihan)', 'Odometer (km, optional)'), 'number');
    odometer.required = false;
    odometer.min = '0';
    odometer.max = '9999999';
    odometer.step = '1';

    const label = el('label', t('Catatan servis', 'Maintenance notes'), form);
    const notes = el('textarea', undefined, label);
    notes.required = true;
    notes.maxLength = 500;
    notes.rows = 4;
    notes.placeholder = t('Nyatakan kerja, pemeriksaan atau masalah yang ditemui.', 'Describe the work, checks, or issues found.');

    const availability = el('fieldset', undefined, form);
    availability.className = 'maintenance-availability';
    const legend = el('legend', undefined, availability);
    iconLabel(el('span', t('Ketersediaan selepas rekod disimpan', 'Availability after saving'), legend), 'calendar');
    for (const [value, title, description] of [
        ['record', t('Simpan rekod sahaja', 'Log only'), t('Kekalkan status kenderaan sekarang.', 'Keep the current vehicle status.')],
        ['hold', t('Tandakan dalam servis', 'Set to maintenance'), t('Sembunyikan kereta daripada senarai pelanggan. Tempahan sedia ada kekal.',
            'Hide the vehicle from customer listings. Existing bookings stay in place.')]
    ]) {
        const choice = el('label', undefined, availability);
        const radio = el('input', undefined, choice);
        radio.type = 'radio';
        radio.name = 'maintenance-availability';
        radio.value = value;
        radio.required = true;
        const copy = el('span', undefined, choice);
        el('strong', title, copy);
        el('small', description, copy);
    }

    const history = el('details', undefined, form);
    history.className = 'maintenance-history';
    el('summary', t('Sejarah servis kenderaan ini', 'Service history for this vehicle'), history);
    const historyContent = el('div', undefined, history);
    history.ontoggle = async () => {
        if (!history.open || historyContent.hasChildNodes()) return;
        const message = staffStatus(historyContent);
        staffFeedback(message, t('Memuatkan sejarah servis…', 'Loading service history…'));
        try {
            const { maintenance } = await api('staff-fleet-maintenance-history', { id: vehicle.id });
            if (!maintenance.length) {
                staffFeedback(message, t('Tiada catatan servis lagi.', 'No service entries yet.'));
                return;
            }
            message.remove();
            const list = el('ul', undefined, historyContent);
            for (const record of maintenance) {
                const item = el('li', undefined, list);
                el('strong', maintenanceType(record), item);
                const meta = [maintenanceDate(record), record.actor];
                if (record.odometer_km != null) meta.push(Number(record.odometer_km).toLocaleString('en-MY') + ' km');
                if (record.maintenance_hold != null) meta.push(Number(record.maintenance_hold) ?
                    t('Ditandakan dalam servis', 'Set to maintenance') : t('Status dikekalkan', 'Status kept'));
                el('small', meta.filter(Boolean).join(' · '), item);
                el('p', record.notes, item);
            }
        } catch (error) {
            staffFeedback(message, error.message, true);
            button(historyContent, t('Cuba lagi', 'Try again'), () => {
                historyContent.replaceChildren();
                history.ontoggle();
            });
        }
    };

    const feedback = staffStatus(form);
    const actions = el('div', undefined, form);
    actions.className = 'staff-actions fleet-actions';
    button(actions, t('Batal', 'Cancel'), () => dialog.close());
    const save = el('button', t('Simpan rekod servis', 'Save maintenance record'), actions);
    save.className = 'primary-button';
    const requestToken = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    form.onsubmit = event => {
        event.preventDefault();
        if (!notes.value.trim()) {
            notes.focus();
            return staffFeedback(feedback, t('Masukkan catatan servis.', 'Enter maintenance notes.'), true);
        }
        const hold = form.elements['maintenance-availability'].value === 'hold';
        saveDialogChange(dialog, save, feedback, 'staff-fleet-maintenance', {
            id: vehicle.id, notes: notes.value, serviceType: serviceType.value, serviceDate: serviceDate.value,
            odometer: odometer.value === '' ? null : odometer.valueAsNumber, hold, requestToken
        }, hold ? t('Servis direkodkan. Kenderaan ditandakan dalam servis.', 'Maintenance recorded. Vehicle set to maintenance.')
            : t('Servis direkodkan.', 'Maintenance recorded.'));
    };
}

function archiveVehicle(vehicle) {
    const archived = Number(vehicle.archived);
    const dialog = staffDialog(archived ? t('Pulihkan kereta?', 'Restore vehicle?') : t('Arkibkan kereta?', 'Archive vehicle?'), 'archive');
    el('p', vehicle.name, dialog);
    if (!archived) el('p', t('Kereta dikeluarkan daripada senarai pelanggan. Rekod tempahan lama dikekalkan.', 'The vehicle will be removed from customer listings. Booking history is retained.'), dialog);
    const feedback = staffStatus(dialog);
    const actions = el('div', undefined, dialog);
    actions.className = 'staff-actions';
    button(actions, t('Batal', 'Cancel'), () => dialog.close());
    button(actions, archived ? t('Pulihkan', 'Restore') : t('Arkibkan', 'Archive'), event =>
        saveDialogChange(dialog, event.currentTarget, feedback, 'staff-fleet-archive', { id: vehicle.id, archived: !archived },
            archived ? t('Kereta dipulihkan.', 'Vehicle restored.') : t('Kereta diarkibkan.', 'Vehicle archived.')),
    archived ? 'primary-button' : 'danger-button');
}

'use strict';

const $ = id => document.getElementById(id);
let lang = document.documentElement.lang;
let theme = document.documentElement.dataset.theme || 'light';
let data;
let owner = false;
const t = (ms, en) => lang === 'en' ? en : ms;
const root = $('view');
const msg = $('message');
const accountId = document.body.dataset.staffAccount;
let sessionCheck = 0;
let leaving = false;
const staffIcons = {
    review: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2m-6 7 2 2 4-4m-6 7h6"/>',
    pickup: '<path d="M7 13.5a4.5 4.5 0 1 1 3.5 3.5L7 21H3v-4l4-3.5Zm5-4.5h.01"/>',
    delivery: '<path d="M3 7h11v10H3zM14 10h4l3 4v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    return: '<path d="M8 6 4 10l4 4m-4-4h11a5 5 0 0 1 0 10h-3"/>',
    chart: '<path d="M4 4v16h16M8 16v-3m4 3V9m4 7V6"/>',
    history: '<path d="M3 11a9 9 0 1 1 3 7m-3-7V5m0 6h6m3-4v5l3 2"/>',
    complete: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    external: '<path d="M13 5h6v6m0-6-9 9m0-9H5v14h14v-5"/>',
    signout: '<path d="M10 5H5v14h5m4-11 4 4-4 4m-5-4h9"/>',
    overview: '<path d="m3 11 9-7 9 7M5.5 9v11h13V9M10 20v-6h4v6"/>',
    calendar: '<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v5m8-5v5M4 11h16m-11 5 2 2 4-4"/>',
    driver: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1Z"/>',
    vehicle: '<path d="M5 17v2m14-2v2M5 17h14a1 1 0 0 0 1-1v-4l-2-4a2 2 0 0 0-2-1H8a2 2 0 0 0-2 1l-2 4v4a1 1 0 0 0 1 1Zm-1-5h16M7.5 14.5h1m7 0h1"/>',
    accounts: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 4 4v2"/>',
    settings: '<path d="M4 7h5m4 0h7M4 12h9m4 0h3M4 17h3m4 0h9"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="17" r="2"/>',
    payment: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    licence: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="M5.5 15c0-2 5-2 5 0M14 10h4m-4 4h4"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6"/>',
    cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    bank: '<path d="m3 9 9-5 9 5H3Zm1 11h16M6 12v5m6-5v5m6-5v5"/>',
    qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h3v3h3m0-3h.01m-6 6h3M12 12h.01"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 7.5 7 10 4-2.5 7-5.5 7-10V6l-7-3Zm-3 9 2 2 4-4"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 4-4 3 3 4-5 6 6"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    tool: '<path d="M14 6a4.5 4.5 0 0 0-5.6 5.6l-5 5a2.2 2.2 0 0 0 3.1 3.1l5-5A4.5 4.5 0 0 0 17 9l-2.5 2.5-2-2L15 7l-1-1Z"/>',
    archive: '<path d="M4 8h16V4H4zM6 8v12h12V8m-8 4h4"/>',
    message: '<path d="M20 15a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9ZM8 9h8m-8 4h5"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>'
};
const routes = {
    overview: { label: ['Ringkasan', 'Overview'], description: ['Semak tindakan tertunggak, jadual serahan dan prestasi sewaan.', 'Check outstanding work, handovers and rental activity.'], icon: 'overview' },
    bookings: { label: ['Tempahan', 'Bookings'], description: ['Urus kelulusan, bayaran, pengambilan dan pemulangan kereta.', 'Manage approvals, payments, pickups and returns.'], icon: 'calendar' },
    customers: { label: ['Pelanggan & lesen', 'Customers & licences'], mobile: ['Pelanggan', 'Customers'], description: ['Semak lesen pemandu dan cari akaun pelanggan.', 'Review driver licences and look up customer accounts.'], icon: 'driver' },
    fleet: { label: ['Kenderaan', 'Fleet'], description: ['Urus kereta, ketersediaan dan rekod servis.', 'Manage vehicles, availability and maintenance records.'], icon: 'vehicle' },
    settings: { label: ['Tetapan', 'Settings'], description: ['Urus polisi lesen dan kaedah pembayaran yang dilihat pelanggan.', 'Manage licence policies and customer-facing payment methods.'], owner: true, icon: 'settings' }
};
const openBookingStates = ['Menunggu pengesahan', 'Diluluskan', 'Disahkan', 'Sedang disewa'];
const closedBookingStates = ['Selesai', 'Ditolak', 'Dibatalkan'];
const bookingStates = [...openBookingStates, ...closedBookingStates];
let active = 'overview';
let search = '';
let filter = '';
let recordsError = null;

function el(tag, text, parent) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (parent) parent.append(element);
    return element;
}

function staffIcon(parent, name, className = 'staff-section-icon') {
    const icon = el('span', undefined, parent);
    icon.className = 'nav-icon ' + className;
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + staffIcons[name] + '</svg>';
}

function iconLabel(element, icon, title = element.textContent) {
    element.replaceChildren();
    element.classList.add('staff-icon-label');
    staffIcon(element, icon);
    el('span', title, element);
    return element;
}

function button(parent, label, onClick, kind = 'secondary-button') {
    const control = el('button', label, parent);
    control.type = 'button';
    control.className = kind;
    control.onclick = onClick;
    return control;
}

function section(title, icon, parent = root, className = 'staff-panel') {
    const panel = el('section', undefined, parent);
    panel.className = className;
    iconLabel(el('h2', title, panel), icon);
    return panel;
}

function field(form, label, type, value = '') {
    const wrapper = el('label', label, form);
    const input = el('input', undefined, wrapper);
    input.type = type;
    input.value = value;
    input.required = true;
    return input;
}

function status(value) {
    const labels = {
        'Menunggu pengesahan': ['Menunggu pengesahan', 'Awaiting approval'],
        Diluluskan: ['Diluluskan', 'Approved'],
        Disahkan: ['Disahkan', 'Confirmed'],
        'Sedang disewa': ['Sedang disewa', 'Ongoing'],
        Selesai: ['Selesai', 'Completed'],
        Ditolak: ['Ditolak', 'Rejected'],
        Dibatalkan: ['Dibatalkan', 'Cancelled'],
        Pending: ['Menunggu', 'Pending'],
        Approved: ['Disahkan', 'Approved'],
        Rejected: ['Ditolak', 'Rejected'],
        Available: ['Tersedia', 'Available'],
        Rented: ['Sedang disewa', 'Rented'],
        Maintenance: ['Dalam servis', 'Maintenance'],
        Unavailable: ['Tidak tersedia', 'Unavailable'],
        Archived: ['Diarkibkan', 'Archived']
    };
    return Object.hasOwn(labels, value) ? t(...labels[value]) : value;
}

function badge(parent, text, state, tag = 'span') {
    const chip = el(tag, text, parent);
    chip.className = 'pill';
    if (['Approved', 'Disahkan', 'Diluluskan', 'Selesai', 'Available'].includes(state)) chip.dataset.tone = 'success';
    if (['Pending', 'Menunggu pengesahan', 'Awaiting evidence', 'Changes required', 'Action required', 'Maintenance'].includes(state)) chip.dataset.tone = 'pending';
    if (['Rejected', 'Ditolak', 'Dibatalkan', 'Expired', 'Not eligible', 'Unavailable'].includes(state)) chip.dataset.tone = 'danger';
    if (['Rented', 'Sedang disewa'].includes(state)) chip.dataset.tone = 'active';
    return chip;
}

const money = value => 'RM ' + Number(value || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function leaveWorkspace(destination) {
    if (leaving) return;
    leaving = true;
    document.body.hidden = true;
    location.replace(destination + location.hash);
}

async function checkStaffSession() {
    const check = ++sessionCheck;
    const session = await window.rodaSession.read().catch(() => null);
    if (!session || check !== sessionCheck || leaving) return null;
    if (!session.staff) leaveWorkspace('login.php');
    else if (String(session.user?.id) !== accountId) leaveWorkspace('dashboard.php');
    return session;
}

async function api(action, payload = {}) {
    const headers = { 'X-Roda-Account': accountId };
    if (!(payload instanceof FormData)) headers['Content-Type'] = 'application/json';
    const options = payload instanceof FormData
        ? { body: payload }
        : { body: JSON.stringify(payload) };
    const wait = action === 'staff-data' ? 25000 : action === 'staff-logout' ? 15000 : 0;
    const signal = wait ? AbortSignal.timeout(wait) : undefined;
    const response = await fetch('../api.php?action=' + encodeURIComponent(action), { method: 'POST', headers, signal, ...options });
    const result = await response.json().catch(() => null);
    if (response.ok && result && !result.error) return result;
    if (action !== 'staff-logout' && (response.status === 401 ||
        ['session.staff_required', 'session.account_changed'].includes(result?.code))) {
        await checkStaffSession();
    }
    const requestId = result?.requestId || response.headers.get('X-Request-ID');
    let message = result?.error || t('Pelayan tidak membalas dengan betul. Muat semula rekod sebelum mencuba lagi.',
        'The server did not respond correctly. Reload the records before trying again.');
    if (result?.code === 'database_busy') {
        message = t('Pangkalan data sedang sibuk. Cuba sebentar lagi.', 'The database is busy. Try again shortly.');
    } else if (result?.code === 'payment.already-reviewed') {
        message = t('Bayaran ini sudah disemak. Semak keputusan terkini.', 'This payment has already been reviewed. Check the latest decision.');
    } else if (result?.code === 'database_unavailable') {
        message = t('Pangkalan data tidak tersedia. Semak rekod sebelum menghantar semula perubahan.',
            'The database is unavailable. Check the records before resubmitting a change.');
    }
    const error = Error(requestId ? message + ' · ID ' + requestId : message);
    error.status = response.status;
    error.code = result?.code;
    error.requestId = requestId;
    throw error;
}

function notify(text = '', error = false) {
    msg.hidden = !text;
    msg.toggleAttribute('data-error', error);
    msg.textContent = text;
    if (error && !document.querySelector('dialog[open]')) msg.focus();
}

async function refreshAfterSave(success) {
    if (await load()) {
        notify(success || t('Perubahan disimpan.', 'Changes saved.'));
        return true;
    }
    if (recordsError) {
        notify(t('Perubahan disimpan. Cuba muat semula rekod.', 'Changes saved. Try reloading the records.')
            + ' ' + recordsError.message, true);
    }
    return false;
}

async function run(action, payload, control, success) {
    if (control?.disabled) return false;
    if (control) control.disabled = true;
    notify();
    try {
        await api(action, payload);
        return await refreshAfterSave(success);
    } catch (error) {
        notify(error.message, true);
    }
    if (control) control.disabled = false;
    return false;
}

async function saveDialogChange(dialog, control, feedback, action, payload, success) {
    if (control.disabled) return;
    control.disabled = true;
    staffFeedback(feedback, t('Menyimpan…', 'Saving…'));
    try {
        const result = await api(action, payload);
        if (!result.ok) throw Error(result.error || t('Perubahan tidak dapat disimpan.', 'Changes could not be saved.'));
        dialog.close();
        await refreshAfterSave(success);
    } catch (error) {
        staffFeedback(feedback, error.message === 'Resolve active bookings first'
            ? t('Selesaikan atau batalkan tempahan aktif terlebih dahulu.', 'Complete or cancel active bookings first.')
            : error.message, true);
        feedback.scrollIntoView({ block: 'nearest' });
        control.disabled = false;
    }
}

async function load() {
    try {
        const result = await api('staff-data');
        if (result.staff !== true) {
            await checkStaffSession();
            if (leaving) return false;
            throw Error(t('Rekod ruang kerja tidak dapat dimuatkan.', 'Workspace records could not be loaded.'));
        }
        const checkRoute = !data || (routes[active].owner && !result.owner);
        data = result;
        owner = result.owner;
        if (recordsError) notify();
        recordsError = null;
        if (checkRoute) readRoute();
        render();
        return true;
    } catch (error) {
        if (leaving) return false;
        data = null;
        recordsError = error;
        render();
        notify(error.message, true);
        return false;
    }
}

function readRoute() {
    let [key, query] = location.hash.slice(1).split('?');
    if (key === 'payments') {
        const params = new URLSearchParams(query);
        params.set('view', 'payments');
        key = 'bookings';
        query = params.toString();
        history.replaceState(null, '', '#bookings?' + query);
    }
    const allowed = Object.hasOwn(routes, key) && (!data || !routes[key].owner || data.owner);
    active = allowed ? key : 'overview';
    filter = allowed ? new URLSearchParams(query).get('status') || '' : '';
    if (key && !allowed) history.replaceState(null, '', '#overview');
}

function routeLink(parent, key, selectedFilter = '') {
    const link = el('a', undefined, parent);
    link.href = '#' + key + (selectedFilter ? '?status=' + encodeURIComponent(selectedFilter) : '');
    return link;
}

function navLink(parent, key, className = 'nav-link') {
    const route = routes[key];
    const link = routeLink(parent, key);
    link.className = className;
    if (active === key) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
    }
    staffIcon(link, route.icon, '');
    const label = el('span', t(...route.label), link);
    if (route.mobile) {
        label.className = 'desktop-label';
        el('span', t(...route.mobile), link).className = 'mobile-label';
    }
}

function renderPreferences() {
    for (const input of $('account-preferences').querySelectorAll('input')) {
        input.checked = input.value === (input.name === 'account-language' ? lang : theme);
    }
}

function render() {
    const route = routes[active];
    const heading = t(...route.label);
    document.documentElement.lang = lang;
    document.title = heading + ' · Roda';
    iconLabel($('page-title'), route.icon, heading);
    $('page-description').textContent = t(...route.description);
    $('refresh-overview').hidden = active !== 'overview' || !data;
    $('refresh-overview').textContent = t('Muat semula', 'Refresh');
    $('refresh-overview').setAttribute('aria-label', t('Muat semula ringkasan', 'Refresh overview'));
    $('breadcrumb-title').textContent = heading;
    const labels = {
        role: t('Staf Roda', 'Roda staff'),
        workspace: t('Ruang kerja staf', 'Staff workspace'),
        site: t('Laman pelanggan', 'Customer site'),
        profile: t('Profil saya', 'My profile'),
        language: t('Bahasa', 'Language'),
        appearance: t('Paparan', 'Appearance'),
        light: t('Cerah', 'Light'),
        dark: t('Gelap', 'Dark'),
        logout: t('Log keluar', 'Sign out')
    };
    document.querySelectorAll('[data-label]').forEach(element => {
        element.textContent = labels[element.dataset.label];
    });
    $('nav').setAttribute('aria-label', t('Navigasi staf', 'Staff navigation'));
    $('account-nav').setAttribute('aria-label', t('Tetapan ruang kerja', 'Workspace settings'));
    $('account-toggle').setAttribute('aria-label', t('Akaun staf', 'Staff account'));
    $('account-close').setAttribute('aria-label', t('Tutup akaun staf', 'Close staff account'));
    $('account-menu').setAttribute('aria-label', t('Akaun staf', 'Staff account'));
    renderPreferences();

    const primary = $('primary-nav');
    const management = $('management-nav');
    const accountNav = $('account-nav');
    primary.replaceChildren();
    management.replaceChildren();
    accountNav.replaceChildren();
    management.hidden = accountNav.hidden = !owner;
    for (const [key, route] of Object.entries(routes)) {
        if (!route.owner) navLink(primary, key);
        else if (owner) {
            navLink(management, key);
            navLink(accountNav, key, 'account-link');
        }
    }

    root.replaceChildren();
    if (!data) {
        if (recordsError) {
            if (msg.hidden) notify(recordsError.message, true);
            button(root, t('Cuba lagi', 'Try again'), load);
        }
        else el('p', t('Memuatkan rekod…', 'Loading records…'), root).setAttribute('role', 'status');
        return;
    }
    const views = { overview, bookings: bookingWorkspace, customers: licenceQueue, fleet: fleetUI, settings };
    Promise.resolve(views[active](root)).catch(error => notify(error.message, true));
}

function emptyState(parent, title, reset) {
    const box = el('div', undefined, parent);
    box.className = 'empty-state';
    el('p', title, box);
    if (reset) button(box, t('Kosongkan penapis', 'Clear filters'), reset);
}

function labelledSearch(parent, label, placeholder, value) {
    const wrapper = el('label', label, parent);
    const input = el('input', undefined, wrapper);
    input.type = 'search';
    input.placeholder = placeholder;
    input.value = value;
    return input;
}

function recordToolbar(parent, placeholder, options, draw) {
    const toolbar = el('div', undefined, parent);
    toolbar.className = 'toolbar search-panel';
    const input = labelledSearch(toolbar, t('Carian', 'Search'), placeholder, search);
    if (!options.some(([key]) => key === filter)) filter = '';
    const select = staffSelect(toolbar, t('Status', 'Status'), [['', t('Semua status', 'All statuses')], ...options], filter);
    const list = el('div', undefined, parent);
    function update() {
        search = input.value;
        filter = select.value;
        list.replaceChildren();
        draw(list, search.trim().toLocaleLowerCase(), filter, reset);
    }
    function changeStatus() {
        const query = select.value ? '?status=' + encodeURIComponent(select.value) : '';
        history.replaceState(null, '', '#' + active + query);
        update();
    }
    function reset() {
        input.value = select.value = '';
        changeStatus();
        input.focus();
    }
    input.oninput = update;
    select.onchange = changeStatus;
    update();
}

function table(parent, heads, rows, actions) {
    if (!rows.length) {
        emptyState(parent, t('Tiada rekod untuk dipaparkan.', 'No records to display.'));
        return;
    }
    const wrap = el('div', undefined, parent);
    wrap.className = 'records';
    const table = el('table', undefined, wrap);
    table.setAttribute('role', 'table');
    const head = el('thead', undefined, table);
    const titleRow = el('tr', undefined, head);
    const actionLabel = t('Tindakan', 'Actions');
    for (const title of actions ? [...heads, actionLabel] : heads) {
        el('th', title, titleRow).scope = 'col';
    }
    const body = el('tbody', undefined, table);
    for (const entry of rows) {
        const row = el('tr', undefined, body);
        row.setAttribute('role', 'row');
        function cell(label) {
            const td = el('td', undefined, row);
            td.setAttribute('role', 'cell');
            const mobile = el('span', label, td);
            mobile.className = 'records-label';
            mobile.setAttribute('aria-hidden', 'true');
            return td;
        }
        entry.cells.forEach((value, index) => {
            const td = cell(heads[index]);
            const text = value ?? '—';
            if (entry.state && index === entry.cells.length - 1) badge(td, text, entry.state);
            else el('span', text, td);
        });
        if (actions) actions(cell(actionLabel), entry.raw);
    }
}

function dateLabel(date) {
    if (!date) return '—';
    const day = new Date(date + 'T12:00:00+08:00');
    return Number.isNaN(day.valueOf()) ? date : new Intl.DateTimeFormat(t('ms-MY', 'en-MY'), {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur'
    }).format(day);
}

function rentalDateTime(date, time) {
    return date ? dateLabel(date) + ' · ' + (time || '10:00').slice(0, 5) : '—';
}

function awaitsPickup(booking) {
    return ['Diluluskan', 'Disahkan'].includes(booking.status) &&
        ['', 'Preparing', 'Ready', 'Delivery'].includes(booking.stage || '');
}

function awaitsReturn(booking) {
    return booking.status === 'Sedang disewa' && !['Returned', 'Inspection', 'Completed'].includes(booking.stage);
}

function rentalDeadline(date, time) {
    return Date.parse(date + 'T' + (time || '10:00').slice(0, 5) + ':00+08:00');
}

function isPickupOverdue(booking, now = Date.now()) {
    return awaitsPickup(booking) && now > rentalDeadline(booking.start_date, booking.pickup_time);
}

function isOverdue(booking, now = Date.now()) {
    return awaitsReturn(booking) && now > rentalDeadline(booking.end_date, booking.return_time);
}

const deadlineFilters = [
    ['overdue', ['Lewat pulang', 'Overdue returns'], isOverdue],
    ['overdue-pickup', ['Lewat ambil atau hantar', 'Overdue pickups or deliveries'], isPickupOverdue]
];

function summaryStats(parent, items) {
    const stats = el('div', undefined, parent);
    stats.className = 'staff-stats';
    for (const [label, value] of items) {
        const card = el('article', undefined, stats);
        card.className = 'stat staff-stat';
        el('span', label, card);
        el('strong', value, card);
    }
    return stats;
}

function settings(parent) {
    const grid = el('div', undefined, parent);
    grid.className = 'settings-grid';
    licencePolicySettings(grid);
    const bankPanel = section(t('Pindahan bank', 'Bank transfer'), 'bank', grid);
    const bankForm = el('form', undefined, bankPanel);
    bankForm.className = 'staff-form';
    bankForm.method = 'post';
    const label = el('label', t('Maklumat akaun bank', 'Bank account details'), bankForm);
    const bank = el('textarea', undefined, label);
    bank.value = data.bank || '';
    bank.placeholder = t('Nama bank, nama pemegang dan nombor akaun', 'Bank name, account holder and account number');
    bank.maxLength = 500;
    bank.rows = 4;
    const saveBank = el('button', t('Simpan maklumat bank', 'Save bank details'), bankForm);
    saveBank.className = 'primary-button';
    bankForm.onsubmit = event => {
        event.preventDefault();
        run('staff-bank', { bank: bank.value }, saveBank);
    };

    const qrPanel = section('DuitNow QR', 'qr', grid);
    if (data.qr) {
        const image = el('img', undefined, qrPanel);
        image.src = data.qr;
        image.alt = t('Kod QR bayaran semasa', 'Current payment QR code');
        image.className = 'staff-qr';
    } else {
        el('p', t('Kod QR bayaran belum ditetapkan.', 'No payment QR code has been set.'), qrPanel).className = 'staff-muted';
    }
    const qrForm = el('form', undefined, qrPanel);
    qrForm.className = 'staff-form';
    qrForm.method = 'post';
    const file = field(qrForm, t('Muat naik kod QR (PNG/JPG, maks. 2 MB)', 'Upload QR code (PNG/JPG, max 2 MB)'), 'file');
    file.accept = 'image/png,image/jpeg';
    const actions = el('div', undefined, qrForm);
    actions.className = 'staff-actions';
    const save = el('button', t('Simpan QR', 'Save QR'), actions);
    save.className = 'primary-button';
    qrForm.onsubmit = event => {
        event.preventDefault();
        if (save.disabled || !file.files.length) return;
        const image = file.files[0];
        if (image.size > 2_000_000 || !['image/png', 'image/jpeg'].includes(image.type)) {
            notify(t('Pilih fail PNG atau JPG sehingga 2 MB.', 'Choose a PNG or JPG file up to 2 MB.'), true);
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            save.disabled = false;
            run('staff-qr', { qr: reader.result }, save);
        };
        reader.onerror = () => {
            save.disabled = false;
            notify(t('Fail tidak dapat dibaca.', 'The file could not be read.'), true);
        };
        save.disabled = true;
        reader.readAsDataURL(image);
    };
    if (data.qr) {
        button(actions, t('Buang QR', 'Remove QR'), () => {
            const dialog = staffDialog(t('Buang kod QR bayaran?', 'Remove the payment QR code?'), 'qr');
            const row = el('div', undefined, dialog);
            row.className = 'staff-actions';
            const feedback = staffStatus(dialog);
            button(row, t('Batal', 'Cancel'), () => dialog.close());
            button(row, t('Buang QR', 'Remove QR'), event => saveDialogChange(dialog, event.currentTarget, feedback,
                'staff-qr', { qr: '' }, t('Kod QR dibuang.', 'QR code removed.')), 'danger-button');
        }, 'danger-button');
    }
}

$('refresh-overview').onclick = async event => {
    const control = event.currentTarget;
    control.disabled = true;
    try {
        if (await load() && active === 'overview') {
            notify(t('Ringkasan dikemas kini.', 'Overview updated.'));
        }
    } finally {
        control.disabled = false;
    }
};

const accountMenu = $('account-menu');
const accountToggle = $('account-toggle');
document.querySelectorAll('[data-account-icon]').forEach(icon => staffIcon(icon, icon.dataset.accountIcon, ''));
accountMenu.addEventListener('toggle', event => accountToggle.setAttribute('aria-expanded', String(event.newState === 'open')));
$('account-close').addEventListener('click', () => {
    accountMenu.hidePopover();
    accountToggle.focus();
});
$('account-nav').addEventListener('click', event => {
    if (event.target.closest('a')) accountMenu.hidePopover();
});
$('account-preferences').onchange = ({ target }) => {
    if (target.name === 'account-theme') {
        theme = target.value;
        document.documentElement.dataset.theme = theme;
        try { localStorage.setItem('roda-theme', theme); } catch {}
        return;
    }
    lang = target.value;
    try { localStorage.setItem('roda-language', lang); } catch {}
    if (!msg.hasAttribute('data-error')) notify();
    render();
};
$('logout').onclick = async () => {
    const control = $('logout');
    control.disabled = true;
    try {
        await api('staff-logout');
        window.rodaSession.changed();
        leaveWorkspace('login.php');
    } catch (error) {
        if (leaving) return;
        const session = await checkStaffSession();
        if (session && !session.user) window.rodaSession.changed();
        if (leaving) return;
        accountMenu.hidePopover();
        notify(error.message, true);
        control.disabled = false;
    }
};

window.rodaSession.watch(checkStaffSession);
readRoute();
window.addEventListener('hashchange', () => {
    search = '';
    readRoute();
    notify();
    render();
    window.scrollTo(0, 0);
    $('page-title').focus({ preventScroll: true });
});

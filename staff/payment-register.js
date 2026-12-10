'use strict';

const paymentStates = ['Pending', 'Approved', 'Rejected'];
const paymentQueues = {
    receipts: { label: ['Resit untuk disemak', 'Receipts to review'], icon: 'receipt' },
    cash: { label: ['Tunai untuk dikutip', 'Cash to collect'], icon: 'cash' }
};
let bookingRegisterLink = '#bookings';
let paymentRegisterLink = '#bookings?view=payments';

function paymentQueue(payment) {
    if (payment.status !== 'Pending') return '';
    return payment.method === 'Cash' ? 'cash' : 'receipts';
}

function paymentHref(status = '', queue = '') {
    const params = new URLSearchParams({ view: 'payments' });
    if (status) params.set('status', status);
    if (queue) params.set('queue', queue);
    return '#bookings?' + params;
}

function paymentLink(parent, status = '', queue = '') {
    const link = el('a', undefined, parent);
    link.href = paymentHref(status, queue);
    return link;
}

function bookingWorkspace(parent) {
    const showingPayments = new URLSearchParams(location.hash.split('?')[1]).get('view') === 'payments';
    if (showingPayments) paymentRegisterLink = location.hash;
    else bookingRegisterLink = location.hash;

    const header = el('div', undefined, parent);
    header.className = 'booking-workspace-header';
    const nav = el('nav', undefined, header);
    nav.className = 'booking-workspace-nav';
    nav.setAttribute('aria-label', t('Ruang kerja tempahan', 'Bookings workspace'));
    for (const [label, href, current, icon] of [
        [t('Daftar tempahan', 'Booking register'), bookingRegisterLink, !showingPayments, 'calendar'],
        [t('Semakan bayaran', 'Payment review'), paymentRegisterLink, showingPayments, 'payment']
    ]) {
        const link = el('a', undefined, nav);
        link.href = href;
        if (current) link.setAttribute('aria-current', 'page');
        iconLabel(link, icon, label);
    }

    if (showingPayments) paymentRegister(parent);
    else bookings(parent, header);
}

function paymentRegister(parent) {
    const params = new URLSearchParams(location.hash.split('?')[1]);
    const savedState = params.get('status') || '';
    const selected = Object.hasOwn(paymentQueues, params.get('queue')) ? params.get('queue') : '';
    const bookingsById = new Map(data.allBookings.map(booking => [String(booking.id), booking]));
    const records = [...data.allPayments].sort((a, b) => Number(b.id) - Number(a.id));

    const page = el('section', undefined, parent);
    page.className = 'payment-register';
    const heading = iconLabel(el('h2', t('Semakan bayaran', 'Payment review'), page), 'payment');
    heading.id = 'payment-register-heading';
    page.setAttribute('aria-labelledby', heading.id);

    const shortcuts = el('nav', undefined, page);
    shortcuts.className = 'payment-queues';
    shortcuts.setAttribute('aria-label', t('Senarai bayaran', 'Payment queues'));
    const links = [
        ['', t('Semua bayaran', 'All payments'), records.length, 'payment'],
        ...Object.entries(paymentQueues).map(([key, { label, icon }]) => [key, t(...label), records.filter(payment => paymentQueue(payment) === key).length, icon])
    ].map(([key, label, count, icon]) => {
        const link = paymentLink(shortcuts, key ? 'Pending' : '', key);
        iconLabel(el('span', label, link), icon);
        el('strong', count.toLocaleString(lang), link);
        return { key, link };
    });

    const toolbar = el('div', undefined, page);
    toolbar.className = 'toolbar search-panel';
    const input = labelledSearch(toolbar, t('Cari bayaran', 'Search payments'),
        t('Rujukan bayaran, tempahan atau pelanggan', 'Payment reference, booking or customer'), search);
    input.id = 'payment-search';
    const statusControl = staffSelect(toolbar, t('Status bayaran', 'Payment status'), [
        ['', t('Semua status', 'All statuses')],
        ...paymentStates.map(state => [state, status(state)])
    ], selected ? 'Pending' : savedState);
    const methodControl = staffSelect(toolbar, t('Kaedah pembayaran', 'Payment method'), [
        ['', t('Semua kaedah', 'All methods')],
        ...Object.entries(paymentMethods).map(([key, label]) => [key, t(...label)])
    ], params.get('method') || '');
    const result = el('p', undefined, page);
    result.setAttribute('role', 'status');
    result.className = 'payment-register-result';
    const list = el('div', undefined, page);
    list.className = 'payment-register-list';
    let queue = selected;

    function updateUrl() {
        const updated = new URLSearchParams(paymentHref(statusControl.value, queue).split('?')[1]);
        if (methodControl.value) updated.set('method', methodControl.value);
        paymentRegisterLink = '#bookings?' + updated;
        history.replaceState(null, '', paymentRegisterLink);
    }

    function draw() {
        search = input.value;
        const term = search.trim().toLocaleLowerCase();
        const state = statusControl.value;
        const method = methodControl.value;
        for (const { key, link } of links) {
            if (key === queue && (key || (!state && !method && !term))) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        }
        const matches = records.filter(payment => {
            const booking = bookingsById.get(String(payment.booking_id));
            const paymentMethod = payment.method || 'Bank';
            const searchable = [payment.reference, payment.reference_code, booking?.name, booking?.carName,
                staffLabel(paymentMethods, paymentMethod), paymentMethod, money(payment.amount)].join(' ').toLocaleLowerCase();
            return (!state || payment.status === state) && (!queue || paymentQueue(payment) === queue)
                && (!method || paymentMethod === method) && searchable.includes(term);
        });
        result.textContent = t(matches.length + ' daripada ' + records.length + ' bayaran', matches.length + ' of ' + records.length + ' payments');
        list.replaceChildren();
        if (!matches.length) {
            emptyState(list, records.length
                ? t('Tiada bayaran sepadan.', 'No payments match your search or filters.')
                : t('Belum ada rekod bayaran.', 'No payment records yet.'), records.length && (queue || state || method || term) ? reset : null);
            return;
        }
        for (const payment of matches) paymentRegisterRow(list, payment, bookingsById.get(String(payment.booking_id)));
    }

    function reset() {
        input.value = statusControl.value = methodControl.value = queue = '';
        updateUrl();
        draw();
        input.focus();
    }

    for (const { key, link } of links) {
        link.onclick = event => {
            if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            queue = key;
            input.value = methodControl.value = '';
            statusControl.value = key ? 'Pending' : '';
            updateUrl();
            draw();
        };
    }
    input.oninput = draw;
    statusControl.onchange = () => {
        if (statusControl.value !== 'Pending') queue = '';
        updateUrl();
        draw();
    };
    methodControl.onchange = () => {
        updateUrl();
        draw();
    };
    draw();
}

function paymentRegisterRow(list, payment, booking) {
    const row = el('article', undefined, list);
    row.className = 'payment-register-row';
    const identity = el('div', undefined, row);
    el('h3', payment.reference_code, identity);
    if (booking?.name) el('p', booking.name, identity);

    const details = el('div', undefined, row);
    el('strong', money(payment.amount), details);
    el('p', staffLabel(paymentMethods, payment.method || 'Bank'), details);
    if (payment.reference) el('p', payment.reference, details);

    const progress = el('div', undefined, row);
    const queue = paymentQueue(payment);
    badge(progress, queue === 'cash' ? t('Tunai belum dikutip', 'Cash to collect') : status(payment.status), payment.status);
    if (queue === 'receipts' && !payment.receipt && !Number(payment.has_receipt)) {
        el('p', t('Tiada resit', 'No receipt'), progress);
    }

    const action = button(row, payment.status === 'Pending' ? t('Semak bayaran', 'Review payment') : t('Butiran bayaran', 'Payment details'),
        event => openPaymentReview(payment, booking, event.currentTarget));
    action.dataset.paymentId = String(payment.id);
    action.setAttribute('aria-label', action.textContent + ' · ' + (payment.reference || payment.reference_code));
}

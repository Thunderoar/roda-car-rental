const paymentMethods = {
    Cash: ['Tunai', 'Cash'],
    Bank: ['Pindahan bank', 'Bank transfer'],
    QR: ['DuitNow QR', 'DuitNow QR']
};
const licenceLabels = {
    Pending: ['Menunggu semakan', 'Awaiting review'],
    Approved: ['Diluluskan', 'Approved'],
    'Changes required': ['Perlu pembetulan', 'Changes required'],
    Rejected: ['Ditolak', 'Rejected'],
    Expired: ['Tamat tempoh', 'Expired'],
    'Not submitted': ['Belum dihantar', 'Not submitted'],
    'Awaiting evidence': ['Menunggu bukti', 'Awaiting evidence'],
    'Not eligible': ['Tidak layak', 'Not eligible'],
    'Action required': ['Perlu tindakan', 'Action required']
};
const licenceReasons = {
    'missing-driver': ['Butiran lesen pemandu yang ditetapkan belum lengkap.', 'An assigned driver is missing licence details.'],
    pending: ['Lesen pemandu masih menunggu semakan.', 'A driver’s licence is awaiting review.'],
    'changes-required': ['Pemandu perlu membetulkan butiran lesen.', 'A driver must correct their licence details.'],
    rejected: ['Lesen pemandu telah ditolak.', 'A driver’s licence was rejected.'],
    expiry: ['Lesen pemandu mesti sah sehingga tarikh pulang.', 'Every driver’s licence must be valid through the return date.'],
    'driver-details': ['Butiran pemandu perlu dikemas kini.', 'A driver’s details must be updated.'],
    learner: ['Lesen belajar memandu tidak layak untuk sewaan ini.', 'A learner licence is ineligible for this rental.'],
    'vehicle-class': ['Kelas lesen pemandu tidak meliputi kenderaan ini.', 'A driver’s licence class does not cover this vehicle.'],
    'manual-transmission': ['Sewaan ini memerlukan lesen yang meliputi transmisi manual.', 'This rental requires a licence that covers manual transmission.'],
    'probationary-policy': ['Lesen percubaan tertakluk pada polisi pengendali.', 'Probationary licences are subject to operator policy.'],
    'foreign-policy': ['Lesen asing tertakluk pada polisi pengendali.', 'Foreign licences are subject to operator policy.'],
    'booking-approval': ['Pihak RODA perlu meluluskan tempahan dahulu.', 'RODA must approve the booking first.'],
    'review-deadline': ['Tempoh semakan berakhir pada masa pengambilan. Pelanggan perlu memilih tarikh baharu.', 'The verification window ended at pickup time. The customer must choose new dates.']
};
const licenceMethods = {
    Physical: ['Lesen fizikal asal', 'Original physical licence'],
    MyJPJ: ['Paparan langsung MyJPJ', 'Live MyJPJ display'],
    'Remote evidence': ['Bukti yang dihantar', 'Submitted evidence'],
    'Manual review': ['Semakan butiran', 'Details review']
};
const licenceTypes = {
    Full: ['Penuh', 'Full'],
    Probationary: ['Percubaan', 'Probationary'],
    Learner: ['Belajar memandu', 'Learner'],
    Other: ['Lain-lain', 'Other']
};
const journeyStages = {
    Preparing: ['Menyediakan kenderaan', 'Preparing'],
    Ready: ['Sedia untuk diambil', 'Ready for pickup'],
    Delivery: ['Dalam penghantaran', 'Out for delivery'],
    'Key handed over': ['Kunci diserahkan', 'Key handed over'],
    Active: ['Sewaan aktif', 'Active'],
    Returned: ['Dipulangkan', 'Returned'],
    Inspection: ['Pemeriksaan', 'Inspection'],
    Completed: ['Selesai', 'Completed']
};

const journeyActions = {
    Preparing: ['Sediakan kenderaan', 'Prepare vehicle'],
    Ready: ['Tandakan sedia diambil', 'Mark ready for pickup'],
    Delivery: ['Mulakan penghantaran', 'Start delivery'],
    'Key handed over': ['Semak identiti dan serahkan kunci', 'Check identity and hand over keys'],
    Active: ['Rekod sewaan bermula', 'Record rental start'],
    Returned: ['Rekod pemulangan', 'Record return'],
    Inspection: ['Rekod pemeriksaan', 'Record inspection'],
    Completed: ['Tutup sewaan', 'Close rental']
};

function staffLabel(map, key) {
    return Object.hasOwn(map, key) ? t(...map[key]) : key || '—';
}

function licenceStatus(key) {
    return staffLabel(licenceLabels, key);
}

function staffDateTime(value) {
    const sqlTime = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}):\d{2}$/.exec(value);
    if (sqlTime) return dateLabel(sqlTime[1]) + ' · ' + sqlTime[2];
    const date = value && new Date(value);
    if (!date || Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(lang === 'ms' ? 'ms-MY' : 'en-MY', {
        dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur'
    }).format(date);
}

function staffFields(parent, pairs) {
    const list = el('dl', undefined, parent);
    list.className = 'staff-fields';
    for (const [label, value] of pairs) {
        const group = el('div', undefined, list);
        el('dt', label, group);
        el('dd', value === undefined || value === null || value === '' ? '—' : value, group);
    }
}

function staffSelect(parent, title, options, value = '') {
    const label = el('label', title, parent);
    const select = el('select', undefined, label);
    select.setAttribute('aria-label', title);
    for (const [key, name] of options) {
        const option = el('option', name, select);
        option.value = key;
    }
    select.value = value;
    return select;
}

function staffStatus(parent) {
    const feedback = el('p', undefined, parent);
    feedback.className = 'staff-status';
    feedback.setAttribute('role', 'status');
    return feedback;
}

function staffFeedback(feedback, message = '', error = false) {
    feedback.textContent = message;
    feedback.toggleAttribute('data-error', error);
}

function staffDialog(title, icon) {
    const dialog = el('dialog', undefined, document.body);
    dialog.className = 'roda-dialog staff-dialog';
    dialog.setAttribute('aria-label', title);
    const head = el('div', undefined, dialog);
    head.className = 'staff-header';
    iconLabel(el('h2', title, head), icon);
    const close = button(head, '×', () => dialog.close(), 'icon-button');
    close.setAttribute('aria-label', t('Tutup', 'Close'));
    close.autofocus = true;
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
    return dialog;
}

function staffBooking(id) {
    return data.allBookings.find(booking => String(booking.id) === String(id));
}

function receiptButton(parent, payment, label) {
    if (!payment.receipt && !Number(payment.has_receipt)) return;
    const feedback = staffStatus(parent);
    const control = button(parent, label, async () => {
        control.disabled = true;
        staffFeedback(feedback);
        try {
            const { receipt } = payment.receipt ? payment : await api('staff-receipt', { id: payment.id });
            if (!/^data:image\/(png|jpeg);base64,/.test(receipt)) {
                throw Error(t('Resit tidak tersedia.', 'Receipt unavailable.'));
            }
            if (!control.isConnected) return;
            control.disabled = false;
            const dialog = staffDialog(t('Resit bayaran', 'Payment receipt'), 'receipt');
            dialog.addEventListener('close', () => {
                if (control.isConnected) control.focus();
            });
            const preview = el('img', undefined, dialog);
            preview.className = 'staff-evidence-image payment-receipt-image';
            preview.alt = t('Resit untuk bayaran ', 'Receipt for payment ') + (payment.reference || payment.reference_code);
            preview.src = receipt;
            const download = el('a', t('Muat turun resit', 'Download receipt'), dialog);
            download.className = 'secondary-button';
            download.href = receipt;
            download.download = 'receipt-' + payment.id + (receipt.startsWith('data:image/png;') ? '.png' : '.jpg');
        } catch (error) {
            staffFeedback(feedback, error.message, true);
        } finally {
            control.disabled = false;
        }
    });
    control.setAttribute('aria-haspopup', 'dialog');
}

function paymentReviewActions(row, payment, booking, refresh, feedbackParent = row) {
    receiptButton(row, payment, t('Lihat resit', 'View receipt'));
    if (payment.status !== 'Pending') return;
    const cash = paymentQueue(payment) === 'cash';
    const feedback = staffStatus(feedbackParent);
    const approve = cash ? t('Rekod tunai diterima', 'Record cash received') : t('Sahkan bayaran', 'Approve payment');
    const reject = cash ? t('Tandakan tunai tidak diterima', 'Mark cash not received') : t('Tolak bayaran', 'Reject payment');
    if (cash) {
        const recordCash = bookingAction(row, approve, feedback, 'staff-payment', { id: payment.id, status: 'Approved' }, refresh);
        recordCash.disabled = nextBookingStage(booking) !== 'Key handed over' || booking.licence?.status !== 'Approved';
        if (recordCash.disabled) {
            el('small', t('Sediakan kenderaan dan semak lesen sebelum mengutip tunai semasa serahan.',
                'Prepare the vehicle and clear the driver licences before collecting cash at handover.'), feedbackParent);
        }
    } else {
        const confirm = el('div');
        confirm.className = 'staff-payment-confirm';
        confirm.hidden = true;
        const open = button(row, approve, () => {
            confirm.hidden = !confirm.hidden;
            open.setAttribute('aria-expanded', String(!confirm.hidden));
            if (!confirm.hidden) cancel.focus();
        }, 'primary-button');
        open.setAttribute('aria-expanded', 'false');
        el('p', t('Sahkan penerimaan ' + money(payment.amount) + ' dalam akaun penerima dan padankan dengan rujukan bayaran sebelum meluluskan.',
            'Confirm ' + money(payment.amount) + ' reached the receiving account and matches the payment reference before approving.'), confirm);
        const controls = el('div', undefined, confirm);
        controls.className = 'staff-actions';
        const cancel = button(controls, t('Kembali', 'Go back'), () => {
            confirm.hidden = true;
            open.setAttribute('aria-expanded', 'false');
            open.focus();
        });
        bookingAction(controls, t('Sahkan bayaran diterima', 'Confirm payment received'), feedback, 'staff-payment',
            { id: payment.id, status: 'Approved' }, refresh);
        row.append(confirm);
    }
    bookingAction(row, reject, feedback, 'staff-payment', { id: payment.id, status: 'Rejected' }, refresh)
        .className = 'danger-button';
}

function openPaymentReview(payment, booking, trigger = document.activeElement) {
    const dialog = staffDialog(t('Semakan bayaran', 'Payment review') + ' · ' + payment.reference_code, 'payment');
    const body = el('div', undefined, dialog);
    let openingBooking = false;

    dialog.addEventListener('close', () => {
        if (openingBooking || document.querySelector('dialog[open]')) return;
        const replacement = Array.from(root.querySelectorAll('[data-payment-id]'))
            .find(control => control.dataset.paymentId === String(payment.id));
        const destination = trigger?.isConnected ? trigger : replacement || $('payment-search') || $('page-title');
        destination.focus();
    });

    function draw(record) {
        body.replaceChildren();
        const cash = paymentQueue(record) === 'cash';
        badge(body, cash ? t('Tunai belum dikutip', 'Cash to collect') : status(record.status), record.status, 'p');
        const fields = [
            [t('Pelanggan', 'Customer'), booking?.name],
            [t('Rujukan bayaran', 'Payment reference'), record.reference],
            [t('Kaedah pembayaran', 'Payment method'), staffLabel(paymentMethods, record.method || 'Bank')],
            [t('Jumlah', 'Amount'), money(record.amount)]
        ];
        if (booking?.start_date) fields.push([t('Serahan dijadualkan', 'Scheduled handover'), rentalDateTime(booking.start_date, booking.pickup_time)]);
        staffFields(body, fields);
        const currentBooking = booking && staffBooking(booking.id);
        if (currentBooking) {
            const balance = bookingContentBlock(body, t('Ringkasan bayaran tempahan', 'Booking payment summary'), 'payment', 'h3');
            renderBookingPaymentBreakdown(balance, currentBooking);
        }
        if (cash) el('p', t('Rekod bayaran selepas wang tunai diterima.', 'Record payment once the cash has been received.'), body);
        if (paymentQueue(record) === 'receipts' && !record.receipt && !Number(record.has_receipt)) {
            el('p', t('Tiada resit dilampirkan.', 'No receipt is attached.'), body);
        }
        const actions = el('div', undefined, body);
        actions.className = 'staff-actions';
        paymentReviewActions(actions, record, currentBooking, refresh, body);
        const work = currentBooking && bookingWork(currentBooking, registerPaymentIndex(data.allPayments).get(String(currentBooking.id)));
        if (currentBooking) return button(actions, record.status !== 'Pending' && work?.target
            ? t('Seterusnya', 'Next') + ' · ' + work.label : t('Buka tempahan', 'Open booking'), () => {
            openingBooking = true;
            dialog.close();
            if (record.status === 'Pending') bookingDetails(currentBooking, trigger, record.id);
            else bookingDetails(currentBooking, trigger, undefined, work?.target);
        }, record.status !== 'Pending' ? 'primary-button' : 'secondary-button');
    }

    function refresh() {
        if (!dialog.open) return;
        const current = data.allPayments.find(record => String(record.id) === String(payment.id));
        let next;
        if (current) next = draw(current);
        else {
            body.replaceChildren();
            el('p', t('Rekod bayaran tidak lagi tersedia.', 'This payment record is no longer available.'), body);
        }
        (next || dialog.querySelector('.staff-header button')).focus();
    }

    draw(payment);
}

function licenceReviewStatus(review) {
    if (review.status === 'Pending' && review.evidenceRequested && !review.hasEvidence && data.licencePolicy?.remoteEvidence === 'on-request') return 'Awaiting evidence';
    return review.status || 'Not submitted';
}

function licenceRole(role) {
    if (String(role).toLowerCase() === 'primary') return t('Pemandu utama', 'Primary driver');
    if (String(role).toLowerCase() === 'additional') return t('Pemandu tambahan', 'Additional driver');
    return t('Profil pelanggan', 'Customer profile');
}

function licenceQueue(parent) {
    const params = new URLSearchParams(location.hash.split('?')[1]);
    const customers = data.customers || [];
    const accounts = new Map(customers.map(customer => [String(customer.id), customer]));
    const selectedCustomer = accounts.get(params.get('customer'));
    const bookings = new Map(data.allBookings.map(booking => [String(booking.id), booking]));
    const directory = params.get('view') === 'directory' || params.get('status') === 'Not submitted';
    const submissions = (data.licenceReviews || []).map(review => {
        const booking = bookings.get(String(review.bookingId));
        const state = licenceReviewStatus(review);
        const kind = review.bookingId || ['primary', 'additional'].includes(String(review.role).toLowerCase()) ? 'booking' : 'profile';
        return { review, booking, state, kind, deadline: reviewDeadline(booking) };
    });
    const customerSubmissions = new Map();
    for (const row of submissions) {
        const id = String(row.review.customerId);
        if (!customerSubmissions.has(id)) customerSubmissions.set(id, []);
        customerSubmissions.get(id).push(row);
    }

    const nav = el('nav', undefined, parent);
    nav.className = 'booking-workspace-nav licence-nav';
    nav.setAttribute('aria-label', t('Bahagian pelanggan dan lesen', 'Customers and licence sections'));
    for (const [href, title, current, icon] of [
        ['#customers', t('Semakan lesen', 'Licence review'), !directory, 'licence'],
        ['#customers?view=directory', t('Direktori pelanggan', 'Customer directory'), directory, 'accounts']
    ]) {
        const link = iconLabel(el('a', title, nav), icon);
        link.href = href;
        if (current) link.setAttribute('aria-current', 'page');
    }

    const rows = directory ? customers.map(customer => {
        const reviews = customerSubmissions.get(String(customer.id)) || [];
        const profile = reviews.find(row => row.kind === 'profile');
        return { customer, profile, reviews, state: profile?.state || 'Not submitted' };
    }).sort((a, b) => a.customer.name.localeCompare(b.customer.name, lang)) : submissions.sort((a, b) => {
        const aPending = a.state === 'Pending';
        const bPending = b.state === 'Pending';
        return Number(bPending) - Number(aPending) || (aPending ? a.deadline - b.deadline : 0) ||
            String(b.review.submittedAt || '').localeCompare(String(a.review.submittedAt || '')) || b.review.revision - a.review.revision;
    });
    const states = ['Pending', 'Awaiting evidence', 'Changes required', 'Approved', 'Rejected', 'Expired'];
    if (directory) states.push('Not submitted');
    for (const { state } of rows) if (!states.includes(state)) states.push(state);
    const scopedRows = selectedCustomer && !directory
        ? rows.filter(({ review }) => String(review.customerId) === String(selectedCustomer.id)) : rows;

    const panel = section(directory ? t('Akaun pelanggan', 'Customer accounts') : t('Senarai semakan', 'Review queue'), directory ? 'accounts' : 'review', parent, 'staff-panel licence-register');
    const shortcuts = el('div', undefined, panel);
    shortcuts.className = 'licence-shortcuts';
    const toolbar = el('div', undefined, panel);
    toolbar.className = 'licence-controls';
    const input = labelledSearch(toolbar, t('Carian', 'Search'), directory
        ? t('Nama atau e-mel', 'Name or email')
        : t('Pemandu, pelanggan atau tempahan', 'Driver, customer or booking'), search);
    const stateSelect = staffSelect(toolbar, directory ? t('Status lesen profil', 'Profile licence status') : t('Status lesen', 'Licence status'), [
        ['', t('Semua status', 'All statuses')], ...states.map(state => [state, licenceStatus(state)])
    ], states.includes(params.get('status')) ? params.get('status') : '');
    const kinds = [
        ['', t('Semua jenis', 'All record types')], ['profile', licenceRole()], ['booking', t('Pemandu tempahan', 'Booking drivers')]
    ];
    const kindSelect = directory ? null : staffSelect(toolbar, t('Jenis rekod', 'Record type'), kinds,
        kinds.some(([value]) => value === params.get('kind')) ? params.get('kind') : '');
    let clearCustomer;
    if (selectedCustomer && !directory) {
        const scope = el('p', t('Pelanggan: ', 'Customer: ') + selectedCustomer.name + ' ', panel);
        scope.className = 'licence-scope';
        clearCustomer = el('a', t('Buang penapis pelanggan', 'Remove customer filter'), scope);
    }
    const count = el('p', undefined, panel);
    count.className = 'licence-result-count';
    count.setAttribute('role', 'status');
    const list = el('ul', undefined, panel);
    list.className = 'licence-results';
    list.setAttribute('role', 'list');
    const empty = el('div', undefined, panel);
    function changeFilters() {
        if (directory) params.set('view', 'directory');
        for (const [key, value] of [['status', stateSelect.value], ['kind', kindSelect?.value]]) {
            if (value) params.set(key, value);
            else params.delete(key);
        }
        history.replaceState(null, '', '#customers' + (params.size ? '?' + params : ''));
        update();
    }
    function reset() {
        input.value = stateSelect.value = '';
        if (kindSelect) kindSelect.value = '';
        changeFilters();
        input.focus();
    }
    const quickFilters = new Map();
    if (!directory) {
        shortcuts.setAttribute('role', 'group');
        shortcuts.setAttribute('aria-label', t('Penapis semakan pantas', 'Quick review filters'));
        for (const [state, label, tone, icon] of [
            ['', t('Semua penghantaran', 'All submissions'), 'all', 'licence'],
            ['Pending', licenceStatus('Pending'), 'pending', 'clock'],
            ['Awaiting evidence', licenceStatus('Awaiting evidence'), 'active', 'image'],
            ['Changes required', licenceStatus('Changes required'), 'urgent', 'message']
        ]) {
            const control = button(shortcuts, undefined, () => { stateSelect.value = state; changeFilters(); }, 'licence-shortcut');
            control.dataset.tone = tone;
            iconLabel(el('span', label, control), icon);
            const total = el('strong', undefined, control);
            quickFilters.set(state, { control, total });
        }
    }
    function update() {
        if (clearCustomer) {
            const unscoped = new URLSearchParams(params);
            unscoped.delete('customer');
            clearCustomer.href = '#customers' + (unscoped.size ? '?' + unscoped : '');
        }
        search = input.value;
        const terms = search.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
        const kind = kindSelect?.value;
        const matching = scopedRows.filter(row => {
            if (kind && kind !== row.kind) return false;
            const { customer, review, booking, state } = row;
            const fields = directory ? [customer.name, customer.email] : [review.driverName, review.customerName,
                accounts.get(String(review.customerId))?.email, booking?.reference_code, review.licenceMasked];
            const haystack = [...fields, licenceStatus(state)].join(' ').toLocaleLowerCase();
            return terms.every(term => haystack.includes(term));
        });
        const totals = new Map();
        for (const { state } of matching) totals.set(state, (totals.get(state) || 0) + 1);
        for (const [state, { control, total }] of quickFilters) {
            control.setAttribute('aria-pressed', state === stateSelect.value);
            total.textContent = (state ? totals.get(state) || 0 : matching.length).toLocaleString(lang);
        }
        const visible = stateSelect.value ? matching.filter(row => row.state === stateSelect.value) : matching;
        const label = directory ? t('Akaun ditemui', 'Accounts found') : t('Penghantaran ditemui', 'Submissions found');
        count.textContent = label + ' · ' + visible.length.toLocaleString(lang);
        list.replaceChildren();
        empty.replaceChildren();
        if (visible.length) {
            for (const row of visible) {
                const item = el('li', undefined, list);
                item.className = 'licence-record';
                if (directory) customerDirectoryRecord(item, row);
                else licenceQueueRecord(item, row);
            }
        } else {
            const filtered = terms.length || stateSelect.value || kind;
            const message = filtered ? t('Tiada hasil sepadan dengan penapis.', 'No results match these filters.')
                : directory ? t('Belum ada akaun pelanggan.', 'There are no customer accounts yet.')
                : t('Belum ada penghantaran lesen.', 'There are no licence submissions yet.');
            emptyState(empty, message, filtered ? reset : null);
        }
    }
    input.oninput = update;
    stateSelect.onchange = changeFilters;
    if (kindSelect) kindSelect.onchange = changeFilters;
    update();
}

function customerDirectoryRecord(item, { customer, profile, reviews, state }) {
    const identity = el('div', undefined, item);
    el('h3', customer.name, identity);
    if (customer.email) el('p', customer.email, identity);
    if (reviews.length) el('p', t('Penghantaran lesen', 'Licence submissions') + ' · ' + reviews.length.toLocaleString(lang), identity);
    const details = el('div', undefined, item);
    el('p', t('Lesen profil', 'Profile licence'), details);
    badge(details, licenceStatus(state), state);
    if (profile?.review.expiry) el('p', t('Tamat: ', 'Expires: ') + dateLabel(profile.review.expiry), details);
    if (reviews.length) {
        const link = el('a', t('Lihat penghantaran', 'View submissions'), item);
        link.className = 'secondary-button';
        link.href = '#customers?' + new URLSearchParams({ customer: customer.id });
        link.setAttribute('aria-label', link.textContent + ' · ' + customer.name);
    }
}

function licenceQueueRecord(item, { review, booking, state, deadline }) {
    const identity = el('div', undefined, item);
    const name = review.driverName || review.customerName;
    el('h3', name, identity);
    const context = [licenceRole(review.role), booking?.reference_code].filter(Boolean).join(' · ');
    el('p', context, identity);
    if (review.customerName && review.customerName !== name) el('p', t('Pelanggan: ', 'Customer: ') + review.customerName, identity);
    if (review.licenceMasked) el('p', review.licenceMasked, identity).className = 'licence-masked';
    const dates = el('dl', undefined, item);
    const appointment = booking?.handover === 'Delivery' ? t('Penghantaran', 'Delivery') : t('Pengambilan', 'Pickup');
    for (const [title, value] of [
        [t('Dihantar', 'Submitted'), staffDateTime(review.submittedAt)],
        [t('Lesen tamat', 'Licence expiry'), review.expiry && dateLabel(review.expiry)],
        [appointment, Number.isFinite(deadline) && state === 'Pending' && rentalDateTime(booking.start_date, booking.pickup_time)]
    ]) {
        if (!value) continue;
        const group = el('div', undefined, dates);
        el('dt', title, group);
        el('dd', value, group);
    }
    const outcome = el('div', undefined, item);
    badge(outcome, licenceStatus(state), state);
    if (state === 'Pending' && review.hasEvidence) el('p', t('Bukti diterima', 'Evidence received'), outcome);
    if (review.revision) {
        const label = state === 'Pending' ? t('Semak lesen', 'Review licence') : t('Butiran lesen', 'Licence details');
        const control = button(item, label, () => openLicenceReview(review), state === 'Pending' ? 'primary-button' : 'secondary-button');
        control.dataset.licenceReview = review.revision;
        control.setAttribute('aria-label', label + ' · ' + name + (booking ? ' · ' + booking.reference_code : ''));
    }
}

function licencePolicySettings(parent) {
    const policy = data.licencePolicy;
    if (!data.owner || !policy) return;
    const article = section(t('Polisi lesen pengendali', 'Operator licence policy'), 'shield', parent);
    const outcomes = [
        ['review', t('Semakan manual untuk setiap kes', 'Review each case manually')],
        ['allow', t('Terima jika syarat lain dipenuhi', 'Allow when other requirements are met')],
        ['deny', t('Jangan terima', 'Deny')]
    ];
    const form = el('form', undefined, article);
    form.className = 'staff-form';
    const probationary = staffSelect(form, t('Lesen percubaan', 'Probationary licences'), outcomes, policy.probationary);
    const foreign = staffSelect(form, t('Lesen asing', 'Foreign licences'), outcomes, policy.foreign);
    const remoteEvidence = staffSelect(form, t('Penghantaran bukti lesen', 'Remote licence evidence'), [
        ['off', t('Dimatikan', 'Off')],
        ['on-request', t('Hanya apabila staf meminta', 'Only on staff request')]
    ], policy.remoteEvidence);
    const save = el('button', t('Simpan polisi lesen', 'Save licence policy'), form);
    save.className = 'primary-button';
    form.onsubmit = event => {
        event.preventDefault();
        run('staff-licence-policy', { probationary: probationary.value, foreign: foreign.value, remoteEvidence: remoteEvidence.value },
            save, t('Polisi lesen disimpan.', 'Licence policy saved.'));
    };
}

function nextBookingStage(booking) {
    if (!booking || !['Diluluskan', 'Disahkan', 'Sedang disewa'].includes(booking.status)) return '';
    return ({
        '': 'Preparing', Preparing: booking.handover === 'Delivery' ? 'Delivery' : 'Ready',
        Ready: 'Key handed over', Delivery: 'Key handed over', 'Key handed over': 'Active',
        Active: 'Returned', Returned: 'Inspection', Inspection: 'Completed'
    })[booking.stage || (booking.status === 'Sedang disewa' ? 'Active' : '')] || '';
}

function bookingWork(booking, payment = {}) {
    const licence = booking.licence || {};
    const next = nextBookingStage(booking);
    const request = booking.status === 'Menunggu pengesahan';
    if (closedBookingStates.includes(booking.status)) {
        return { label: booking.status === 'Selesai' ? t('Sewaan ditutup', 'Rental closed') : status(booking.status) };
    }
    if (licence.reviewExpired) {
        return { label: t('Tempoh semakan tamat', 'Review window ended'), target: 'decision', tone: 'danger' };
    }
    if ((request || next === 'Key handed over') && licence.status !== 'Approved') {
        const waiting = licence.reasonCode === 'missing-driver' || ['Changes required', 'Rejected', 'Expired'].includes(licence.status);
        const label = waiting ? t('Menunggu kemas kini lesen', 'Await driver licence update')
            : t('Semak lesen pemandu', 'Review driver licences');
        return { label, target: 'licences', tone: 'pending', waiting };
    }
    if (request) return { label: t('Buat keputusan tempahan', 'Decide booking request'), target: 'decision', tone: 'active' };
    if (payment.transfer && awaitsPickup(booking)) {
        return { label: t('Semak resit bayaran', 'Review payment receipt'), target: 'payments', tone: 'active' };
    }
    if (booking.status === 'Diluluskan' && licence.status === 'Approved' && bookingPaymentAmounts(booking).remaining === 0) {
        return { label: t('Sahkan tempahan', 'Confirm booking'), target: 'decision', tone: 'active' };
    }
    if (next === 'Key handed over' && !licence.readyForHandover) {
        const label = payment.pending ? t('Kutip tunai semasa serahan', 'Collect cash at handover')
            : t('Menunggu baki bayaran', 'Await remaining payment');
        return { label, target: 'payments', tone: 'pending', waiting: !payment.pending };
    }
    if (next) {
        return { label: staffLabel(journeyActions, next), target: 'journey', tone: 'active' };
    }
    return { label: status(booking.status) };
}

function bookingAction(parent, label, feedback, action, payload, refresh) {
    const control = button(parent, label, () => saveBookingAction(control, feedback, action, payload, refresh), 'primary-button');
    return control;
}

async function saveBookingAction(control, feedback, action, payload, refresh) {
    const dialog = control.closest('dialog');
    if (dialog.dataset.saving) return;
    dialog.dataset.saving = 'true';
    control.disabled = true;
    staffFeedback(feedback, t('Menyimpan…', 'Saving…'));
    try {
        await api(action, payload);
        if (await refreshAfterSave()) refresh({ follow: true });
        else {
            staffFeedback(feedback, msg.textContent, true);
            bookingReload(dialog, refresh);
        }
    } catch (error) {
        const staleJourney = action === 'staff-journey' && error.status === 409;
        if ((['payment.already-reviewed', 'payment.cash_handover', 'booking.changed'].includes(error.code) || staleJourney) && await load() && dialog.open) {
            refresh();
            const journeyFeedback = staleJourney && dialog.querySelector('[data-journey-feedback]');
            staffFeedback(journeyFeedback || staffStatus(dialog), error.message, true);
        } else {
            staffFeedback(feedback, error.message, true);
            control.disabled = false;
        }
    } finally {
        delete dialog.dataset.saving;
    }
}

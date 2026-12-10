'use strict';

const collapsedBookingGroups = new Set();

const bookingPhases = [
    ['requests', ['Permintaan baharu', 'Requests']],
    ['handover', ['Menunggu serahan', 'Awaiting handover']],
    ['on-rent', ['Sedang disewa', 'On rent']],
    ['closeout', ['Pemulangan dan pemeriksaan', 'Return and inspection']],
    ['expired', ['Permintaan tamat tempoh', 'Expired requests']],
    ['history', ['Sejarah', 'History']],
    ['other', ['Rekod lain', 'Other records']]
];

const bookingPhaseIcons = {
    requests: 'review', handover: 'pickup', 'on-rent': 'vehicle', closeout: 'return', expired: 'clock',
    history: 'history', other: 'list'
};

const bookingPaymentStates = [
    ['payment-review', ['Bayaran untuk disemak', 'Payment to review']],
    ['cash-due', ['Tunai semasa serahan', 'Cash at handover']],
    ['part-paid', ['Dibayar sebahagian', 'Part paid']],
    ['unpaid', ['Belum dibayar', 'Unpaid']],
    ['payment-rejected', ['Bayaran ditolak', 'Payment rejected']],
    ['paid', ['Dibayar penuh', 'Paid in full']],
    ['no-charge', ['Tiada bayaran diperlukan', 'No charge']]
];

const bookingLicenceStates = [
    ['Pending', ['Menunggu semakan', 'Awaiting review']],
    ['Missing', ['Lesen belum dilampirkan', 'Licence missing']],
    ['Changes required', ['Perlu pembetulan', 'Changes required']],
    ['Rejected', ['Ditolak', 'Rejected']],
    ['Expired', ['Lesen tamat tempoh', 'Licence expired']],
    ['Review expired', ['Tempoh semakan tamat', 'Review window ended']],
    ['Approved', ['Layak', 'Eligible']],
    ['Unknown', ['Tiada penilaian', 'No assessment']]
];

const bookingHandoverMethods = [
    ['Pickup', ['Pengambilan', 'Pickup']],
    ['Delivery', ['Penghantaran', 'Delivery']],
    ['Unknown', ['Kaedah tidak diketahui', 'Method unknown']]
];

const bookingSchedules = [
    ['today', ['Serahan atau pulang hari ini', 'Handovers or returns today']],
    ['week', ['7 hari akan datang', 'Next 7 days']],
    ['overdue-all', ['Semua yang lewat', 'All overdue']],
    ...deadlineFilters.map(([key, label]) => [key, label])
];

function bookingPhase(booking) {
    if (closedBookingStates.includes(booking.status)) return 'history';
    if (booking.status === 'Menunggu pengesahan') return booking.licence?.reviewExpired ? 'expired' : 'requests';
    if (awaitsPickup(booking)) return 'handover';
    if (awaitsReturn(booking)) return 'on-rent';
    if (booking.status === 'Sedang disewa' && ['Returned', 'Inspection'].includes(booking.stage)) return 'closeout';
    return 'other';
}

function bookingPaymentAmounts(booking) {
    const total = Math.round(Number(booking.total) * 100);
    const paid = Math.round(Number(booking.paid_amount ?? 0) * 100);
    return { total, paid, remaining: Math.max(0, total - paid) };
}

function renderBookingPaymentBreakdown(parent, booking, amounts = bookingPaymentAmounts(booking)) {
    const card = el('div', undefined, parent);
    card.className = 'staff-booking-payment-breakdown';
    const lines = el('dl', undefined, card);
    const figures = [
        ['total', t('Jumlah sewaan', 'Rental total'), amounts.total],
        ['paid', t('Bayaran disahkan', 'Paid (verified)'), amounts.paid],
        ['remaining', t('Baki bayaran', 'Remaining balance'), amounts.remaining]
    ];
    for (const [key, label, cents] of figures) {
        const line = el('div', undefined, lines);
        line.dataset.amount = key;
        if (cents > 0) line.dataset.positive = '';
        el('dt', label, line);
        el('dd', money(cents / 100), line);
    }
    if (amounts.total > 0) {
        const progress = el('progress', undefined, card);
        progress.className = 'staff-booking-payment-progress';
        progress.max = amounts.total;
        progress.value = Math.min(amounts.total, Math.max(0, amounts.paid));
        progress.setAttribute('aria-label', t('Kemajuan bayaran disahkan', 'Verified payment progress'));
    }
    if (amounts.paid > amounts.total) {
        const excess = money((amounts.paid - amounts.total) / 100);
        el('small', t('Lebihan bayaran ' + excess, 'Paid above total by ' + excess), card);
    } else if (['Ditolak', 'Dibatalkan'].includes(booking.status) && amounts.remaining > 0) {
        el('small', t('Bayaran ditutup', 'Payments closed'), card);
    }
}

function registerPaymentState(booking, payments) {
    if (payments.pending) return payments.transfer ? 'payment-review' : 'cash-due';
    const { total, paid, remaining } = bookingPaymentAmounts(booking);
    if (total === 0) return 'no-charge';
    if (remaining === 0) return 'paid';
    if (paid > 0) return 'part-paid';
    return payments.latest?.status === 'Rejected' ? 'payment-rejected' : 'unpaid';
}

function registerLicenceState(licence) {
    if (licence?.reviewExpired) return 'Review expired';
    if (licence?.reasonCode === 'missing-driver') return 'Missing';
    return bookingLicenceStates.some(([key]) => key === licence?.status) ? licence.status : 'Unknown';
}

function registerPaymentIndex(payments) {
    const index = new Map();
    for (const payment of payments) {
        const id = String(payment.booking_id);
        if (!index.has(id)) index.set(id, { pending: false, transfer: false, latest: null, references: [] });
        const record = index.get(id);
        if (payment.reference) record.references.push(payment.reference);
        const queue = paymentQueue(payment);
        if (queue) record.pending = true;
        if (queue === 'receipts') record.transfer = true;
        if (!record.latest || Number(payment.id) > Number(record.latest.id)) record.latest = payment;
    }
    return index;
}

function registerBookingEntry(booking, payments, now) {
    const phase = bookingPhase(booking);
    // Legacy bookings use pickup unless a different method was explicitly recorded.
    const handover = booking.handover || 'Pickup';
    const appointment = phase === 'handover' ? booking.start_date : phase === 'on-rent' ? booking.end_date : '';
    return {
        booking, phase, appointment, status: booking.status || 'Unknown',
        payment: registerPaymentState(booking, payments),
        work: bookingWork(booking, payments),
        licence: registerLicenceState(booking.licence),
        handover: ['Pickup', 'Delivery'].includes(handover) ? handover : 'Unknown',
        overdueReturn: isOverdue(booking, now),
        overduePickup: isPickupOverdue(booking, now),
        pickupAt: rentalDeadline(booking.start_date, booking.pickup_time),
        returnAt: rentalDeadline(booking.end_date, booking.return_time),
        term: [booking.reference_code, booking.name, booking.carName, booking.car_id, booking.start_date,
            booking.end_date, dateLabel(booking.start_date), dateLabel(booking.end_date), ...(payments.references || [])]
            .join(' ').toLocaleLowerCase()
    };
}

function registerScheduleMatches(entry, schedule, today, weekEnd) {
    switch (schedule) {
        case 'overdue-all': return entry.overdueReturn || entry.overduePickup;
        case 'overdue': return entry.overdueReturn;
        case 'overdue-pickup': return entry.overduePickup;
        case 'today': return entry.appointment === today;
        case 'week': return entry.appointment >= today && entry.appointment <= weekEnd;
        default: return true;
    }
}

function registerSort(entries, sort, schedule) {
    const deadline = entry => entry.phase === 'on-rent' ? entry.returnAt : entry.pickupAt;
    const timestamp = entry => {
        if (sort === 'pickup') return entry.pickupAt;
        if (sort === 'return') return entry.returnAt;
        if (sort === 'newest') return NaN;
        if (schedule || ['requests', 'handover', 'on-rent', 'closeout'].includes(entry.phase)) {
            return entry.phase === 'closeout' ? entry.returnAt : deadline(entry);
        }
        return NaN;
    };
    return [...entries].sort((left, right) => {
        const a = timestamp(left);
        const b = timestamp(right);
        if (Number.isFinite(a) !== Number.isFinite(b)) return Number.isFinite(a) ? -1 : 1;
        return (a - b || 0) ||
            String(right.booking.created_at || '').localeCompare(String(left.booking.created_at || '')) ||
            left.booking.reference_code.localeCompare(right.booking.reference_code);
    });
}

function registerOptions(options) {
    return options.map(([key, label]) => [key, t(...label)]);
}

function bookings(parent, header) {
    const now = Date.now();
    const today = malaysiaBookingDate(now);
    const weekEnd = malaysiaBookingDate(now + 6 * 86400000);
    const paymentIndex = registerPaymentIndex(data.allPayments);
    const entries = data.allBookings.map(booking =>
        registerBookingEntry(booking, paymentIndex.get(String(booking.id)) || {}, now));
    const groups = registerOptions(bookingPhases);
    const states = [...new Set([...bookingStates, ...entries.map(entry => entry.status)])]
        .map(state => [state, state === 'Unknown' ? t('Status tidak diketahui', 'Unknown status') : status(state)]);
    const vehicles = [...new Map(entries.map(({ booking }) => [booking.car_id, booking.carName || booking.car_id]))]
        .sort(([, left], [, right]) => left.localeCompare(right));
    const facets = {
        phase: { label: t('Fasa sewaan', 'Rental phase'), options: groups },
        status: { label: t('Status tempahan', 'Booking status'), options: states },
        licence: { label: t('Lesen pemandu', 'Driver licence'), options: registerOptions(bookingLicenceStates) },
        payment: { label: t('Bayaran', 'Payment'), options: registerOptions(bookingPaymentStates) },
        handover: { label: t('Kaedah serahan', 'Handover method'), options: registerOptions(bookingHandoverMethods) },
        schedule: { label: t('Jadual', 'Schedule'), options: registerOptions(bookingSchedules) },
        date: { label: t('Tarikh serahan atau pulang', 'Handover or return date') },
        vehicle: { label: t('Kenderaan', 'Vehicle'), options: vehicles }
    };
    const grouping = [
        ['phase', facets.phase.label], ['status', facets.status.label], ['payment', facets.payment.label],
        ['licence', facets.licence.label], ['handover', facets.handover.label]
    ];
    const sorting = registerOptions([
        ['recommended', ['Keutamaan kerja', 'Work priority']], ['newest', ['Tempahan terkini', 'Newest booking']],
        ['pickup', ['Tarikh serahan pertama', 'Earliest handover']], ['return', ['Tarikh pulang pertama', 'Earliest return']]
    ]);

    const params = new URLSearchParams(location.hash.split('?')[1]);
    const viewOptions = [
        ['easy', t('Mudah', 'Easy'), 'list'],
        ['detailed', t('Terperinci', 'Detailed'), 'review']
    ];
    const validView = viewOptions.some(([key]) => key === params.get('mode'));
    if (!validView) params.delete('mode');
    let mode = params.get('mode') || (localStorage.getItem('roda-booking-view') === 'easy' ? 'easy' : 'detailed');
    const view = el('fieldset', undefined, header);
    view.className = 'booking-view';
    el('legend', t('Paparan tempahan', 'Booking view'), view);
    const choices = el('div', undefined, view);
    choices.className = 'booking-view-choices';
    for (const [key, label, icon] of viewOptions) {
        const option = el('label', undefined, choices);
        const radio = el('input', undefined, option);
        radio.type = 'radio';
        radio.name = 'booking-view';
        radio.value = key;
        radio.checked = mode === key;
        iconLabel(el('span', label, option), icon);
        radio.onchange = () => {
            mode = key;
            params.set('mode', key);
            localStorage.setItem('roda-booking-view', key);
            placeGrouping();
            change();
        };
    }

    const shortcuts = el('div', undefined, parent);
    shortcuts.className = 'booking-queues';
    shortcuts.setAttribute('role', 'group');
    shortcuts.setAttribute('aria-label', t('Paparan pantas tempahan', 'Quick booking filters'));
    const shortcutsData = [
        ['', '', t('Semua tempahan', 'All bookings'), 'calendar'],
        ['requests', '', t('Permintaan', 'Requests'), 'review'],
        ['', 'today', t('Jadual hari ini', 'Today’s schedule'), 'pin'],
        ['', 'overdue-all', t('Lewat', 'Overdue'), 'clock']
    ];

    const register = el('section', undefined, parent);
    register.className = 'booking-register';
    const tools = el('div', undefined, register);
    tools.className = 'booking-register-controls';
    const toolbar = el('div', undefined, tools);
    toolbar.className = 'booking-toolbar booking-register-toolbar';
    const input = labelledSearch(toolbar, t('Cari tempahan', 'Search bookings'),
        t('Rujukan, nama atau kereta', 'Reference, name or car'), search);
    input.id = 'booking-search';
    facets.phase.control = staffSelect(toolbar, facets.phase.label, [['', t('Semua fasa', 'All phases')], ...groups]);
    const groupBy = staffSelect(toolbar, t('Kumpulan', 'Group by'), grouping, 'phase');
    const groupingField = groupBy.closest('label');

    const filters = el('details', undefined, tools);
    filters.className = 'booking-filters';
    const disclosure = el('summary', undefined, filters);
    const fields = el('div', undefined, filters);
    fields.className = 'booking-filter-fields';
    function placeGrouping() {
        if (mode === 'easy') fields.prepend(groupingField);
        else toolbar.append(groupingField);
        register.dataset.view = mode;
    }
    for (const [key, facet] of Object.entries(facets)) {
        if (key === 'phase') continue;
        if (key === 'date') {
            facet.control = field(fields, facet.label, 'date');
            facet.control.required = false;
        } else facet.control = staffSelect(fields, facet.label, [['', t('Semua', 'All')], ...facet.options]);
    }
    const sortBy = staffSelect(fields, t('Isih dalam kumpulan', 'Sort within groups'), sorting, 'recommended');
    const applied = el('div', undefined, tools);
    applied.className = 'booking-applied-filters';
    applied.setAttribute('role', 'group');
    applied.setAttribute('aria-label', t('Penapis aktif', 'Applied booking filters'));
    const summary = el('div', undefined, tools);
    summary.className = 'booking-results-bar';
    const resultInfo = el('div', undefined, summary);
    resultInfo.className = 'booking-result-info';
    const result = el('p', undefined, resultInfo);
    result.className = 'booking-results';
    result.setAttribute('role', 'status');
    el('span', t('Waktu Malaysia', 'Malaysia time'), resultInfo).className = 'booking-register-timezone';
    const list = el('div', undefined, register);
    list.className = 'booking-category-list';
    const drawnGroups = [];
    const collapsedSearchGroups = new Set();
    const toggleAll = button(summary, undefined, () => {
        const open = drawnGroups.some(group => group.panel.hidden);
        for (const group of drawnGroups) group.setOpen(open);
        updateToggleAll();
    }, 'booking-group-action');
    toggleAll.hidden = true;

    function updateToggleAll() {
        toggleAll.hidden = drawnGroups.length < 2;
        toggleAll.textContent = drawnGroups.some(group => group.panel.hidden)
            ? t('Buka semua kumpulan', 'Expand all groups')
            : t('Tutup semua kumpulan', 'Collapse all groups');
    }

    const controls = shortcutsData.map(([phase, schedule, label, icon]) => {
        const control = button(shortcuts, undefined, () => {
            facets.phase.control.value = phase;
            facets.schedule.control.value = schedule;
            change();
        }, 'booking-queue');
        if (schedule === 'overdue-all') control.dataset.urgent = '';
        iconLabel(el('span', label, control), icon);
        return { phase, schedule, control, count: el('strong', undefined, control) };
    });

    const legacy = params.get('status');
    if (['review', 'handover'].includes(legacy)) {
        if (!params.has('phase')) params.set('phase', legacy === 'review' ? 'requests' : 'handover');
        params.delete('status');
    } else if (['overdue', 'overdue-pickup', 'overdue-all'].includes(legacy)) {
        if (!params.has('schedule')) params.set('schedule', legacy);
        params.delete('status');
    }
    for (const [key, facet] of Object.entries(facets)) {
        const value = params.get(key) || '';
        if (key === 'date' || facet.options.some(([option]) => option === value)) facet.control.value = value;
    }
    groupBy.value = grouping.some(([key]) => key === params.get('group')) ? params.get('group') : 'phase';
    sortBy.value = sorting.some(([key]) => key === params.get('sort')) ? params.get('sort') : 'recommended';

    function reset() {
        for (const { control } of Object.values(facets)) control.value = '';
        input.value = '';
        collapsedSearchGroups.clear();
        change();
        input.focus();
    }

    function draw() {
        search = input.value;
        const term = search.trim().toLocaleLowerCase();
        const selected = Object.fromEntries(Object.entries(facets).map(([key, { control }]) => [key, control.value]));
        const { phase, status: bookingStatus, licence, payment, handover, schedule, date, vehicle } = selected;
        const eligible = entries.filter(entry => (!term || entry.term.includes(term)) &&
            (!bookingStatus || entry.status === bookingStatus) &&
            (!licence || entry.licence === licence) && (!payment || entry.payment === payment) &&
            (!handover || entry.handover === handover) && (!vehicle || entry.booking.car_id === vehicle) &&
            (!date || [entry.booking.start_date, entry.booking.end_date].includes(date)));
        const matches = (entry, group, timing) =>
            (!group || entry.phase === group) && registerScheduleMatches(entry, timing, today, weekEnd);
        const rows = eligible.filter(entry => matches(entry, phase, schedule));
        for (const shortcut of controls) {
            shortcut.control.setAttribute('aria-pressed', String(phase === shortcut.phase && schedule === shortcut.schedule));
            shortcut.count.textContent = eligible.filter(entry => matches(entry, shortcut.phase, shortcut.schedule)).length;
        }

        const activeFacets = Object.entries(selected).filter(([, value]) => value);
        const hiddenSettings = mode === 'easy' ? Number(groupBy.value !== 'phase') + Number(sortBy.value !== 'recommended') : 0;
        const refinementCount = activeFacets.length - Number(Boolean(phase)) + hiddenSettings;
        const filterLabel = t('Penapis lanjut', 'More filters');
        disclosure.textContent = refinementCount ? filterLabel + ' (' + refinementCount + ')' : filterLabel;
        applied.replaceChildren();
        applied.hidden = !activeFacets.length && !term;
        for (const [key, value] of activeFacets) {
            const { label, control, options } = facets[key];
            const name = options ? options.find(([option]) => option === value)[1] : dateLabel(value);
            const chip = button(applied, label + ' · ' + name + ' ×', () => {
                control.value = '';
                change();
                const remaining = applied.querySelector('button');
                (remaining || input).focus();
            }, 'booking-filter-chip');
            chip.setAttribute('aria-label', t('Buang penapis ', 'Remove filter ') + label + ' · ' + name);
        }
        if (!applied.hidden) button(applied, t('Kosongkan penapis', 'Clear filters'), reset, 'booking-filter-clear');

        result.textContent = t(rows.length + ' daripada ' + entries.length + ' tempahan', rows.length + ' of ' + entries.length + ' bookings');
        list.replaceChildren();
        drawnGroups.length = 0;
        if (!rows.length) {
            emptyState(list, entries.length
                ? t('Tiada tempahan sepadan.', 'No bookings match your search or filters.')
                : t('Belum ada tempahan.', 'No bookings yet.'));
            updateToggleAll();
            return;
        }

        const key = groupBy.value;
        for (const [value, label] of facets[key].options) {
            const grouped = rows.filter(entry => entry[key] === value);
            if (!grouped.length) continue;
            const section = el('section', undefined, list);
            section.className = 'booking-category';
            section.dataset.category = value;
            const heading = el('h2', undefined, section);
            const toggle = button(heading, undefined, () => {
                setOpen(panel.hidden);
                updateToggleAll();
            }, 'booking-category-toggle');
            const panel = el('div', undefined, section);
            panel.id = 'booking-category-panel-' + drawnGroups.length;
            heading.id = 'booking-category-' + drawnGroups.length;
            section.setAttribute('aria-labelledby', heading.id);
            toggle.setAttribute('aria-controls', panel.id);
            const groupIcon = key === 'phase' ? bookingPhaseIcons[value] : {
                status: 'review', payment: 'payment', licence: 'licence',
                handover: value === 'Delivery' ? 'delivery' : value === 'Pickup' ? 'pickup' : 'pin'
            }[key];
            iconLabel(el('span', label, toggle), groupIcon);
            const count = el('span', grouped.length, toggle);
            count.className = 'booking-category-count';

            const keyForState = JSON.stringify([key, value]);
            const collapsed = term ? collapsedSearchGroups : collapsedBookingGroups;
            function setOpen(open) {
                panel.hidden = !open;
                toggle.setAttribute('aria-expanded', String(open));
                if (open) collapsed.delete(keyForState);
                else collapsed.add(keyForState);
            }

            bookingCards(panel, registerSort(grouped, sortBy.value, schedule), today, mode === 'easy');
            setOpen(!collapsed.has(keyForState));
            drawnGroups.push({ panel, setOpen });
        }
        updateToggleAll();
    }

    function change() {
        const query = new URLSearchParams();
        for (const [key, { control }] of Object.entries(facets)) {
            if (control.value) query.set(key, control.value);
        }
        if (groupBy.value !== 'phase') query.set('group', groupBy.value);
        if (sortBy.value !== 'recommended') query.set('sort', sortBy.value);
        if (params.has('mode') || mode === 'easy') query.set('mode', mode);
        bookingRegisterLink = '#bookings' + (query.size ? '?' + query : '');
        history.replaceState(null, '', bookingRegisterLink);
        const currentLink = parent.querySelector('.booking-workspace-nav [aria-current="page"]');
        if (currentLink) currentLink.href = bookingRegisterLink;
        draw();
    }

    input.oninput = () => {
        collapsedSearchGroups.clear();
        draw();
    };
    groupBy.onchange = sortBy.onchange = change;
    for (const { control } of Object.values(facets)) control.onchange = change;
    placeGrouping();
    draw();
}

const bookingStatusTones = {
    'Menunggu pengesahan': 'pending', Diluluskan: 'success', Disahkan: 'success',
    'Sedang disewa': 'active', Selesai: 'success', Ditolak: 'danger'
};
const bookingLicenceTones = {
    Pending: 'pending', Missing: 'pending', 'Changes required': 'pending', Approved: 'success',
    Rejected: 'danger', Expired: 'danger', 'Review expired': 'danger'
};
const bookingPaymentTones = {
    'payment-review': 'pending', 'cash-due': 'pending', 'part-paid': 'active',
    'payment-rejected': 'danger', paid: 'success'
};

function renderBookingStatus(parent, entry, work) {
    const { booking, licence, payment } = entry;
    const state = el('div', undefined, parent);
    state.className = 'booking-row-state';

    const checks = el('dl', undefined, state);
    checks.className = 'booking-status-tracks';
    const paymentOpensAfterApproval = booking.status === 'Menunggu pengesahan' && payment === 'unpaid'
        && booking.licence?.canPay === false && !booking.licence.reviewExpired;
    const tracks = [
        ['decision', t('Tempahan', 'Booking'),
            booking.status ? status(booking.status) : t('Status tidak diketahui', 'Unknown status'),
            bookingStatusTones[booking.status]],
        ['licences', t('Lesen', 'Licence'), t(...bookingLicenceStates.find(([key]) => key === licence)[1]),
            bookingLicenceTones[licence]],
        ['payments', t('Bayaran', 'Payment'), t(...bookingPaymentStates.find(([key]) => key === payment)[1]),
            bookingPaymentTones[payment]]
    ];

    for (const [key, label, value, tone] of tracks) {
        const line = el('div', undefined, checks);
        line.dataset.track = key;
        line.toggleAttribute('data-current', work.target === key);
        el('dt', label, line);
        const detail = el('dd', undefined, line);
        const tag = el('span', value, detail);
        tag.className = 'booking-track-status';
        if (tone) tag.dataset.tone = tone;
        if (key === 'payments' && paymentOpensAfterApproval) {
            el('small', t('Dibuka selepas kelulusan', 'Opens after approval'), detail);
        }
    }

    renderBookingRowNext(state, entry, work);
}

function renderBookingRowNext(parent, { booking, licence }, work) {
    if (!work.target) return;
    const next = button(parent, undefined, event => bookingDetails(booking, event.currentTarget, null, work.target), 'booking-row-next');
    next.dataset.tone = work.tone;
    const label = licence === 'Review expired' ? t('Perlu perhatian', 'Needs attention') : t('Tindakan seterusnya', 'Next action');
    el('span', label, next);
    el('strong', work.label, next);
    next.setAttribute('aria-label', label + ' · ' + work.label + ' · ' + booking.reference_code);
}

function malaysiaBookingDate(timestamp = Date.now()) {
    return new Date(timestamp + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const rentalAppointmentDates = ['ms', 'en'].reduce((formats, language) => {
    formats[language] = new Intl.DateTimeFormat(language + '-MY', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur'
    });
    return formats;
}, {});

function renderRentalSchedule(parent, booking, {
    today = malaysiaBookingDate(),
    overduePickup = isPickupOverdue(booking),
    overdueReturn = isOverdue(booking)
} = {}) {
    const schedule = el('div', undefined, parent);
    schedule.className = 'rental-schedule';
    const itinerary = el('ol', undefined, schedule);
    itinerary.className = 'rental-schedule-stops';
    itinerary.setAttribute('role', 'list');
    itinerary.setAttribute('aria-label', t('Jadual sewaan, waktu Malaysia', 'Rental schedule, Malaysia time'));

    const delivery = booking.handover === 'Delivery';
    const pickup = !booking.handover || booking.handover === 'Pickup';
    const appointments = [
        {
            icon: delivery ? 'delivery' : pickup ? 'pickup' : 'pin',
            label: delivery ? t('Penghantaran', 'Delivery') : pickup ? t('Pengambilan', 'Pickup') : t('Serahan', 'Handover'),
            date: booking.start_date, time: booking.pickup_time, outstanding: awaitsPickup(booking),
            overdue: overduePickup ? delivery ? t('Lewat hantar', 'Delivery overdue') : t('Lewat ambil', 'Pickup overdue') : ''
        },
        {
            icon: 'return',
            label: t('Pemulangan', 'Return'), date: booking.end_date, time: booking.return_time, outstanding: awaitsReturn(booking),
            overdue: overdueReturn ? t('Lewat pulang', 'Return overdue') : ''
        }
    ];

    for (const appointment of appointments) {
        const stop = el('li', undefined, itinerary);
        const header = el('div', undefined, stop);
        header.className = 'rental-stop-label';
        iconLabel(el('strong', appointment.label, header), appointment.icon);
        if (appointment.overdue) {
            stop.dataset.timing = 'overdue';
            badge(header, appointment.overdue, 'Rejected');
        } else if (appointment.outstanding && appointment.date === today) {
            stop.dataset.timing = 'today';
            badge(header, t('Hari ini', 'Today'), 'Rented');
        }

        const details = el('div', undefined, stop);
        details.className = 'rental-stop-when';
        const date = new Date(appointment.date + 'T12:00:00+08:00');
        if (Number.isNaN(date.getTime())) {
            el('span', t('Tarikh tidak tersedia', 'Date unavailable'), details);
            continue;
        }

        const day = el('time', rentalAppointmentDates[lang === 'ms' ? 'ms' : 'en'].format(date), details);
        day.dateTime = appointment.date;
        const clockTime = (appointment.time || '10:00').slice(0, 5);
        if (/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(clockTime)) {
            const time = el('time', clockTime, details);
            time.className = 'rental-stop-time';
            time.dateTime = appointment.date + 'T' + clockTime + ':00+08:00';
            if (!appointment.time) el('small', t('Waktu lalai', 'Default time'), details);
        } else {
            el('small', t('Waktu tidak tersedia', 'Time unavailable'), details);
        }
    }

    const meta = el('div', undefined, schedule);
    meta.className = 'rental-schedule-meta';
    const days = Number(booking.days);
    if (Number.isInteger(days) && days > 0) {
        const count = days.toLocaleString(t('ms-MY', 'en-MY'));
        el('strong', t(count + ' hari sewaan', count + (days === 1 ? ' rental day' : ' rental days')), meta);
    }
    el('span', t('Waktu Malaysia', 'Malaysia time'), meta);
}

function bookingContentBlock(parent, title, icon, headingTag = 'h4') {
    const block = el('div', undefined, parent);
    block.className = 'booking-content-block';
    const heading = iconLabel(el(headingTag, title, block), icon);
    heading.classList.add('booking-content-title');
    return block;
}

function bookingCards(parent, entries, today, easy) {
    const list = el('ul', undefined, parent);
    list.className = 'booking-register-list';
    list.setAttribute('role', 'list');
    for (const entry of entries) {
        const { booking, overdueReturn, overduePickup, work } = entry;
        const row = el('li', undefined, list);
        row.className = easy ? 'booking-register-row booking-easy-row' : 'booking-register-row';
        if (overduePickup || overdueReturn) row.dataset.urgent = '';

        const vehicle = easy ? row : bookingContentBlock(row, t('Kenderaan & tempahan', 'Vehicle & booking'), 'vehicle', 'p');
        const identity = el('div', undefined, vehicle);
        identity.className = 'booking-row-identity';
        bookingVehiclePhoto(identity, booking);
        const name = el('div', undefined, identity);
        el('h3', booking.carName || booking.car_id, name);
        const reference = el('p', booking.reference_code, name);
        reference.className = 'booking-reference';
        el('p', booking.name, name);
        if (easy) {
            const tag = el('span', booking.status ? status(booking.status) : t('Status tidak diketahui', 'Unknown status'), name);
            tag.className = 'booking-track-status';
            const tone = bookingStatusTones[booking.status];
            if (tone) tag.dataset.tone = tone;
        }

        const schedule = easy ? row : bookingContentBlock(row, t('Jadual sewaan', 'Rental schedule'), 'calendar');
        renderRentalSchedule(schedule, booking, { today, overduePickup, overdueReturn });

        if (!easy) {
            const statusBlock = bookingContentBlock(row, t('Status & tindakan', 'Status & next action'), 'review');
            renderBookingStatus(statusBlock, entry, work);
        }

        const paymentBlock = easy ? row : bookingContentBlock(row, t('Ringkasan bayaran', 'Payment breakdown'), 'payment');
        if (easy) renderBookingPaymentBreakdown(paymentBlock, booking);
        const action = el('div', undefined, paymentBlock);
        action.className = 'booking-row-action';
        if (easy) renderBookingRowNext(action, entry, work);
        else renderBookingPaymentBreakdown(action, booking);
        const details = button(action, t('Butiran tempahan', 'Booking details'),
            event => bookingDetails(booking, event.currentTarget));
        details.dataset.bookingId = booking.id;
        details.setAttribute('aria-label', details.textContent + ' · ' + booking.reference_code);
    }
}

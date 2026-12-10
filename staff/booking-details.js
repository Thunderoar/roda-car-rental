'use strict';

let bookingDetailInstance = 0;

const bookingDetailTabs = [
    ['overview', ['Ringkasan', 'Overview'], 'overview'],
    ['licences', ['Pemandu', 'Drivers'], 'driver'],
    ['payments', ['Bayaran', 'Payments'], 'payment'],
    ['journey', ['Perjalanan', 'Journey'], 'pin'],
    ['history', ['Sejarah', 'History'], 'history']
];

function bookingDetails(booking, trigger = document.activeElement, paymentId, target) {
    const title = t('Tempahan', 'Booking') + ' ' + booking.reference_code;
    const dialog = staffDialog(title, 'calendar');
    dialog.classList.add('booking-detail-dialog');
    const id = 'booking-detail-' + (++bookingDetailInstance);
    const heading = dialog.querySelector('h2');
    heading.id = id + '-title';
    heading.tabIndex = -1;
    dialog.removeAttribute('aria-label');
    dialog.setAttribute('aria-labelledby', heading.id);

    const header = dialog.querySelector('.staff-header');
    const headerTitle = el('div');
    headerTitle.className = 'booking-workspace-title';
    header.prepend(headerTitle);
    headerTitle.append(heading);
    el('p', booking.carName || booking.car_id, headerTitle);
    const indicator = el('div');
    indicator.className = 'booking-workspace-status';
    header.insertBefore(indicator, header.lastElementChild);

    const announcement = el('p', undefined, dialog);
    announcement.className = 'booking-detail-announcement';
    announcement.setAttribute('role', 'status');
    const body = el('div', undefined, dialog);
    body.className = 'booking-detail-body';

    const tablist = el('div', undefined, body);
    tablist.className = 'booking-detail-tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', t('Bahagian tempahan', 'Booking sections'));
    const viewport = el('div', undefined, body);
    viewport.className = 'booking-detail-viewport';

    const tabKeys = bookingDetailTabs.map(([key]) => key);
    const tabs = new Map();
    const panels = new Map();
    let selected = 'overview';
    let initialized = false;

    for (const [key, label, icon] of bookingDetailTabs) {
        const tab = button(tablist, t(...label), () => selectTab(key), 'booking-detail-tab');
        iconLabel(tab, icon);
        tab.id = id + '-tab-' + key;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', id + '-panel-' + key);
        tabs.set(key, tab);
        const panel = el('div', undefined, viewport);
        panel.id = id + '-panel-' + key;
        panel.className = 'booking-detail-panel';
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        panel.tabIndex = 0;
        panels.set(key, panel);

        tab.addEventListener('keydown', event => {
            const index = tabKeys.indexOf(key);
            const moves = {
                ArrowLeft: (index + tabKeys.length - 1) % tabKeys.length,
                ArrowRight: (index + 1) % tabKeys.length,
                Home: 0,
                End: tabKeys.length - 1
            };
            if (!Object.hasOwn(moves, event.key)) return;
            event.preventDefault();
            selectTab(tabKeys[moves[event.key]]);
            tabs.get(selected).focus();
        });
    }

    function selectTab(key) {
        const changed = selected !== key;
        selected = key;
        for (const [tabKey, tab] of tabs) {
            const active = tabKey === key;
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            panels.get(tabKey).hidden = !active;
        }
        if (changed) {
            viewport.scrollTop = 0;
            announcement.textContent = '';
        }
    }

    function goTo(key) {
        const tab = ['decision', 'readiness'].includes(key) ? 'overview' : key;
        if (tablist.hidden || !panels.has(tab)) return;
        selectTab(tab);
        const section = panels.get(tab).querySelector('[data-booking-section="' + key + '"] > h3');
        (section || panels.get(tab)).focus();
    }

    function refresh({ follow = false } = {}) {
        if (!dialog.open) return;
        const current = data && staffBooking(booking.id);
        const focused = document.activeElement;
        const section = focused?.closest('[data-booking-section]')?.dataset.bookingSection;
        const tab = selected;
        const scrollTop = viewport.scrollTop;
        const draft = panels.get('journey').querySelector('form[data-next-stage]');
        const note = draft?.querySelector('textarea').value;
        const historyFilter = panels.get('history').querySelector('select')?.value;
        for (const panel of panels.values()) panel.replaceChildren();

        indicator.replaceChildren();
        if (!current) {
            el('p', t('Tempahan tidak lagi tersedia.', 'This booking is no longer available.'), panels.get('overview'));
            const close = header.querySelector('button');
            tablist.hidden = true;
            selectTab('overview');
            close.focus();
            return;
        }

        tablist.hidden = false;
        badge(indicator, current.status ? status(current.status) : t('Status tidak diketahui', 'Unknown status'), current.status);
        const payments = data.allPayments.filter(payment => String(payment.booking_id) === String(current.id));
        const amounts = bookingPaymentAmounts(current);
        const work = bookingWork(current, registerPaymentIndex(payments).get(String(current.id)));
        renderBookingOverview(panels.get('overview'), current, payments, amounts, work, goTo, refresh);
        renderBookingDrivers(panels.get('licences'), current, refresh, () => refresh({ follow: true }));
        renderBookingPayments(panels.get('payments'), current, payments, amounts, refresh);
        renderBookingJourney(panels.get('journey'), current, payments, amounts, work, goTo, refresh);
        renderBookingHistory(panels.get('history'), current, historyFilter);

        const nextForm = panels.get('journey').querySelector('form[data-next-stage]');
        if (nextForm && draft?.dataset.nextStage === nextForm.dataset.nextStage) {
            nextForm.querySelector('textarea').value = note;
        }
        selectTab(tab);
        const journeyAdvanced = tab === 'journey' && draft && draft.dataset.nextStage !== nextForm?.dataset.nextStage;
        if (follow) {
            goTo(work.target || (current.status === 'Selesai' ? 'journey' : 'overview'));
            if (selected === 'journey') panels.get('journey').querySelector('[data-journey-action-title]')?.focus();
        } else if (journeyAdvanced) {
            panels.get('journey').querySelector('[data-journey-action-title]')?.focus();
        } else if (section) goTo(section);
        else if (!dialog.contains(focused)) tabs.get(tab).focus();
        if (!follow && !section && !journeyAdvanced) viewport.scrollTop = scrollTop;
        if (initialized) announcement.textContent = t('Butiran tempahan dikemas kini.', 'Booking details updated.');
    }

    dialog.addEventListener('close', () => {
        const replacement = Array.from(root.querySelectorAll('[data-booking-id]'))
            .find(control => control.dataset.bookingId === String(booking.id));
        const paymentTrigger = paymentId == null ? null : Array.from(root.querySelectorAll('[data-payment-id]'))
            .find(control => control.dataset.paymentId === String(paymentId));
        const candidate = trigger?.isConnected ? trigger : paymentTrigger || replacement;
        const collapsed = candidate?.closest('[hidden]');
        const destination = (collapsed ? collapsed.closest('.booking-category')?.querySelector('.booking-category-toggle') : candidate)
            || $('booking-search') || $('payment-search') || $('page-title');
        const activeDialog = document.querySelector('dialog[open]');
        if (activeDialog && !activeDialog.contains(destination)) return;
        destination.focus();
    });

    refresh();
    initialized = true;
    if (paymentId != null) {
        goTo('payments');
        const paymentRow = Array.from(panels.get('payments').querySelectorAll('[data-booking-payment]'))
            .find(row => row.dataset.bookingPayment === String(paymentId));
        paymentRow?.focus();
    } else if (target) goTo(target);
    else heading.focus();
}

function bookingDetailSection(parent, key, title, icon) {
    const panel = el('section', undefined, parent);
    panel.className = 'booking-detail-section';
    panel.dataset.bookingSection = key;
    const heading = iconLabel(el('h3', title, panel), icon);
    heading.tabIndex = -1;
    return panel;
}

function renderBookingOverview(panel, booking, payments, amounts, work, goTo, refresh) {
    renderBookingNextAction(panel, work, goTo);

    const summary = el('section', undefined, panel);
    summary.className = 'booking-detail-summary';
    const vehicle = el('div', undefined, summary);
    vehicle.className = 'booking-detail-vehicle';
    bookingVehiclePhoto(vehicle, booking);
    const name = el('div', undefined, vehicle);
    el('h3', booking.carName || booking.car_id, name);
    el('p', booking.name, name);

    const trip = el('div', undefined, summary);
    trip.className = 'booking-detail-trip-summary';
    const schedule = bookingContentBlock(trip, t('Jadual sewaan', 'Rental schedule'), 'calendar');
    renderRentalSchedule(schedule, booking);
    const handover = bookingContentBlock(trip, t('Butiran serahan', 'Handover details'), 'pin');
    staffFields(handover, [
        [t('Lokasi serahan', 'Handover location'), booking.delivery_address || booking.location],
        [t('Telefon pelanggan', 'Customer phone'), booking.phone]
    ]);

    renderBookingReadiness(panel, booking, payments, amounts, goTo);
    renderBookingDecision(panel, booking, payments, amounts.remaining, refresh);
}

function renderBookingNextAction(parent, work, goTo) {
    const action = el('section', undefined, parent);
    action.className = 'booking-next-action';
    if (work.tone) action.dataset.tone = work.tone;
    const copy = el('div', undefined, action);
    iconLabel(el('p', work.target ? t('Tindakan seterusnya', 'Next action') : t('Status akhir', 'Final status'), copy), work.target ? 'review' : 'archive');
    el('h3', work.label || t('Status tidak diketahui', 'Unknown status'), copy);
    if (!work.target) return;
    const links = {
        licences: ['Lihat lesen', 'View licences'],
        payments: ['Lihat bayaran', 'View payments'],
        decision: ['Lihat keputusan', 'View decision'],
        journey: ['Lihat perjalanan', 'View journey']
    };
    button(action, t(...links[work.target]), () => goTo(work.target), 'secondary-button');
}

function bookingReadinessChecks(booking, payments, amounts) {
    const licence = booking.licence || {};
    const licenceState = registerLicenceState(licence);
    const hasPending = payments.some(payment => payment.status === 'Pending');
    return [
        {
            title: t('Lesen pemandu', 'Driver licences'),
            text: t(...bookingLicenceStates.find(([key]) => key === licenceState)[1]),
            tone: bookingLicenceTones[licenceState], target: 'licences', clear: licenceState === 'Approved'
        },
        {
            title: t('Bayaran sewaan', 'Rental payment'),
            text: amounts.remaining === 0 ? t('Baki sifar', 'No balance due')
                : t('Baki ' + money(amounts.remaining / 100), money(amounts.remaining / 100) + ' remaining'),
            hint: amounts.remaining > 0 && hasPending ? t('Bayaran menunggu semakan', 'Payment awaiting review') : '',
            tone: amounts.remaining === 0 ? 'success' : 'pending', target: 'payments', clear: amounts.remaining === 0
        },
        {
            title: t('Identiti semasa serahan', 'Handover identity check'),
            text: licence.handoverCheckedAt ? t('Semakan direkodkan', 'Check recorded') : t('Semak semasa serahan', 'Check at handover'),
            tone: licence.handoverCheckedAt ? 'success' : '', target: 'journey'
        }
    ];
}

function renderBookingReadiness(parent, booking, payments, amounts, goTo) {
    if (closedBookingStates.includes(booking.status)) return;
    const checks = bookingReadinessChecks(booking, payments, amounts);
    const section = bookingDetailSection(parent, 'readiness', t('Semakan sebelum serahan', 'Handover checklist'), 'review');
    const list = el('ul', undefined, section);
    list.className = 'booking-readiness';
    list.setAttribute('role', 'list');
    for (const check of checks) {
        const item = el('li', undefined, list);
        const detail = button(item, undefined, () => goTo(check.target), 'booking-readiness-control');
        if (check.tone) detail.dataset.tone = check.tone;
        el('span', check.title, detail);
        el('strong', check.text, detail);
        if (check.hint) el('small', check.hint, detail);
    }
}

function renderBookingDrivers(parent, booking, refresh, showNext) {
    const eligibility = bookingDetailSection(parent, 'licences', t('Lesen pemandu', 'Driver licences'), 'licence');
    const licence = booking.licence || {};
    badge(eligibility, licenceStatus(licence.status), licence.status);
    if (licence.reasonCode === 'booking-approval' || (!licence.reason && licence.status === 'Approved')) {
        el('p', t('Lesen pemandu yang ditetapkan meliputi kenderaan dan tarikh sewaan.', 'The assigned drivers’ licences cover this vehicle and the rental dates.'), eligibility);
    } else if (licence.reasonCode && Object.hasOwn(licenceReasons, licence.reasonCode)) {
        el('p', t(...licenceReasons[licence.reasonCode]), eligibility);
    } else if (licence.reason) {
        el('p', licence.reason, eligibility);
    } else if (!licence.status) {
        el('p', t('Kelayakan lesen tidak dapat disahkan.', 'Licence eligibility is unavailable.'), eligibility);
    }
    const drivers = licence.drivers || [];
    if (!drivers.length && licence.reasonCode !== 'missing-driver') el('p', t('Tiada lesen pemandu dilampirkan.', 'No driver licence is attached.'), eligibility);
    for (const driver of drivers) {
        const driverRow = el('div', undefined, eligibility);
        driverRow.className = 'booking-detail-line';
        const details = el('div', undefined, driverRow);
        el('strong', driver.driverName, details);
        const record = licenceReviewStatus(driver);
        el('p', [licenceRole(driver.role), driver.licenceMasked].filter(Boolean).join(' · '), details);
        badge(details, licenceStatus(record), record);
        if (driver.expiry || driver.licenceClass) {
            const info = [
                driver.licenceClass && t('Kelas ', 'Class ') + driver.licenceClass,
                driver.expiry && t('Tamat ', 'Expires ') + dateLabel(driver.expiry)
            ];
            el('p', info.filter(Boolean).join(' · '), details);
        }
        if (driver.revision) {
            const control = button(driverRow, t('Butiran lesen', 'Licence details'),
                () => openLicenceReview(driver, refresh, booking.id, showNext));
            control.dataset.driverRevision = driver.revision;
        }
    }
}

function renderBookingPayments(parent, booking, payments, amounts, refresh) {
    const pay = bookingDetailSection(parent, 'payments', t('Pembayaran', 'Payments'), 'payment');
    const layout = el('div', undefined, pay);
    layout.className = 'booking-detail-payment-columns';
    const balance = bookingContentBlock(layout, t('Baki bayaran', 'Payment balance'), 'cash');
    renderBookingPaymentBreakdown(balance, booking, amounts);
    if (amounts.remaining > 0 && !payments.some(payment => payment.status === 'Pending') && booking.licence?.canPay) {
        el('p', t('Pelanggan boleh menghantar baki bayaran melalui Tempahan saya.',
            'The customer can submit the remaining payment from My bookings.'), balance);
    }
    const records = bookingContentBlock(layout, t('Rekod bayaran', 'Payment records'), 'receipt');
    if (!payments.length) el('p', t('Tiada rekod bayaran.', 'No payment records.'), records);
    for (const payment of payments) {
        const row = el('div', undefined, records);
        row.className = 'booking-detail-line';
        row.dataset.bookingPayment = String(payment.id);
        row.tabIndex = -1;
        const info = el('div', undefined, row);
        el('strong', money(payment.amount) + ' · ' + staffLabel(paymentMethods, payment.method || 'Bank'), info);
        if (payment.reference) el('p', payment.reference, info);
        badge(info, paymentQueue(payment) === 'cash' ? t('Tunai belum dikutip', 'Cash to collect') : status(payment.status), payment.status);
        const controls = el('div', undefined, row);
        controls.className = 'staff-actions';
        paymentReviewActions(controls, payment, booking, refresh, row);
    }
}

function renderBookingDecision(parent, booking, payments, remaining, refresh) {
    const decision = bookingDetailSection(parent, 'decision', t('Keputusan tempahan', 'Booking decision'), 'review');
    badge(decision, status(booking.status), booking.status);
    if (['Menunggu pengesahan', 'Diluluskan'].includes(booking.status)) {
        const pending = booking.status === 'Menunggu pengesahan';
        const eligible = booking.licence?.status === 'Approved';
        const blocked = payments.some(payment => ['Approved', 'Pending'].includes(payment.status));
        if (!eligible) el('p', t('Semak kelayakan semua pemandu sebelum meneruskan.', 'Clear every assigned driver before continuing.'), decision);
        else if (!pending && remaining) el('p', t('Tempahan disahkan selepas bayaran penuh disahkan.',
            'The booking is confirmed when staff verify the full payment.'), decision);
        const controls = el('div', undefined, decision);
        controls.className = 'staff-actions';
        const feedback = staffStatus(decision);
        const accept = bookingAction(controls,
            pending ? t('Luluskan tempahan', 'Approve booking') : t('Sahkan tempahan', 'Confirm booking'),
            feedback, 'staff-booking', { id: booking.id, status: pending ? 'Diluluskan' : 'Disahkan' }, refresh);
        accept.disabled = !eligible || (!pending && remaining > 0);
        const confirmation = el('div', undefined, decision);
        confirmation.className = 'booking-rejection';
        confirmation.hidden = true;
        const reject = button(controls, t('Tolak tempahan', 'Reject booking'), () => {
            confirmation.hidden = !confirmation.hidden;
            reject.setAttribute('aria-expanded', String(!confirmation.hidden));
            if (!confirmation.hidden) keep.focus();
        }, 'danger-button');
        reject.setAttribute('aria-expanded', 'false');
        reject.disabled = blocked;
        el('p', t('Tolak permintaan ini dan lepaskan tarikh sewaan?', 'Reject this request and release its rental dates?'), confirmation);
        const choices = el('div', undefined, confirmation);
        choices.className = 'staff-actions';
        const keep = button(choices, t('Kekalkan tempahan', 'Keep booking'), () => {
            confirmation.hidden = true;
            reject.setAttribute('aria-expanded', 'false');
            reject.focus();
        });
        const confirmRejection = bookingAction(choices, t('Sahkan penolakan', 'Confirm rejection'), staffStatus(confirmation),
            'staff-booking', { id: booking.id, status: 'Ditolak' }, refresh);
        confirmRejection.className = 'danger-button';
        if (blocked) el('p', t('Selesaikan rekod bayaran sebelum menolak tempahan.', 'Resolve existing payments before rejecting the booking.'), decision);
    }
}

function renderBookingJourney(parent, booking, payments, amounts, work, goTo, refresh) {
    const trip = bookingDetailSection(parent, 'journey', t('Perjalanan sewaan', 'Rental journey'), 'pin');
    const licence = booking.licence || {};
    const closed = closedBookingStates.includes(booking.status);
    const stage = booking.status === 'Selesai' ? 'Completed' : booking.stage || (booking.status === 'Sedang disewa' ? 'Active' : '');
    const next = nextBookingStage(booking);
    const milestones = new Map();
    for (const event of data.events || []) {
        if (String(event.booking_id) === String(booking.id) && Object.hasOwn(journeyStages, event.stage)) {
            milestones.set(event.stage, event);
        }
    }

    const current = el('div', undefined, trip);
    current.className = 'booking-journey-current';
    const recorded = milestones.get(stage);
    el('span', t('Peringkat semasa', 'Current stage'), current);
    let label = closed ? status(booking.status) : staffLabel(journeyStages, stage);
    if (!closed && !stage) {
        label = licence.reviewExpired ? t('Tempoh semakan tamat', 'Review window ended')
            : next ? t('Sedia untuk disediakan', 'Ready to prepare')
            : t('Belum bermula', 'Not started');
    }
    if (booking.status === 'Selesai') label = t('Sewaan selesai', 'Rental completed');
    el('strong', label, current);
    if (recorded?.created_at && (!closed || booking.status === 'Selesai')) {
        el('small', [staffDateTime(recorded.created_at), recorded.staff_name].filter(Boolean).join(' · '), current);
    }

    const workspace = el('div', undefined, trip);
    workspace.className = 'booking-journey-workspace';
    const action = bookingContentBlock(workspace,
        next ? t('Tindakan seterusnya', 'Next action') : t('Status perjalanan', 'Journey status'), 'review');
    action.classList.add('booking-journey-action');
    const actionTitle = el('h5', undefined, action);
    actionTitle.tabIndex = -1;
    actionTitle.dataset.journeyActionTitle = '';
    const feedback = staffStatus(action);
    feedback.dataset.journeyFeedback = '';
    const handover = next === 'Key handed over';

    if (handover) {
        actionTitle.textContent = licence.readyForHandover
            ? t('Pengesahan semasa serahan', 'Handover verification')
            : t('Serahan ditahan', 'Handover blocked');
        renderJourneyHandoverChecks(action, bookingReadinessChecks(booking, payments, amounts), goTo);
        if (licence.readyForHandover) bookingJourneyForm(action, booking, next, refresh, feedback);
        else el('p', t('Lengkapkan semakan yang masih terbuka sebelum menyerahkan kunci.',
            'Resolve the outstanding checks before handing over the keys.'), action);
    } else if (next) {
        actionTitle.textContent = staffLabel(journeyActions, next);
        const prompts = {
            Preparing: ['Rekod apabila penyediaan kenderaan bermula.', 'Record when vehicle preparation starts.'],
            Ready: ['Rekod apabila kenderaan sedia untuk pelanggan ambil.', 'Record when the vehicle is ready for collection.'],
            Delivery: ['Rekod apabila kenderaan dalam perjalanan ke alamat penghantaran.', 'Record when the vehicle is on its way to the delivery address.'],
            Active: ['Rekod apabila tempoh sewaan sebenar bermula.', 'Record when the rental begins.'],
            Returned: ['Rekod pemulangan apabila kenderaan diterima semula.', 'Record the return once the vehicle is back.'],
            Inspection: ['Rekod apabila pemeriksaan selepas pemulangan bermula.', 'Record when the return inspection starts.'],
            Completed: ['Tutup sewaan selepas pemeriksaan pemulangan selesai.', 'Close the rental after completing the return inspection.']
        };
        el('p', t(...prompts[next]), action);
        if (next === 'Preparing' && amounts.remaining > 0) {
            el('p', t('Pelanggan boleh mengurus bayaran semasa kenderaan disediakan.',
                'The customer can arrange payment while you prepare the vehicle.'), action);
        }
        bookingJourneyForm(action, booking, next, refresh, feedback);
    } else if (booking.status === 'Menunggu pengesahan') {
        actionTitle.textContent = licence.reviewExpired
            ? t('Tempoh semakan telah tamat', 'The review window has ended')
            : t('Menunggu kelulusan tempahan', 'Waiting for booking approval');
        el('p', licence.reviewExpired
            ? t('Tempoh semakan tamat sebelum sewaan bermula.', 'The review window ended before the rental started.')
            : t('Luluskan tempahan untuk memulakan perjalanan sewaan.', 'Approve the booking to start the rental journey.'), action);
        if (work.target === 'decision') button(action, t('Lihat keputusan tempahan', 'View booking decision'), () => goTo('decision'));
        else if (work.target === 'licences') button(action, t('Lihat kelayakan pemandu', 'View driver eligibility'), () => goTo('licences'));
    } else {
        actionTitle.textContent = closed ? t('Perjalanan ditutup', 'Journey closed') : t('Tiada tindakan tersedia', 'No action available');
        button(action, t('Lihat sejarah tempahan', 'View booking history'), () => goTo('history'));
    }

    const sidebar = el('div', undefined, workspace);
    sidebar.className = 'booking-journey-sidebar';
    const itinerary = bookingContentBlock(sidebar, t('Jadual asal', 'Scheduled itinerary'), 'calendar');
    renderRentalSchedule(itinerary, booking);
    const delivery = booking.handover === 'Delivery';
    staffFields(itinerary, [[delivery ? t('Alamat penghantaran', 'Delivery address') : t('Lokasi pengambilan', 'Pickup location'),
        delivery ? booking.delivery_address : booking.location]]);
    if (licence.handoverCheckedAt) {
        const check = bookingContentBlock(sidebar, t('Rekod semakan serahan', 'Handover check record'), 'shield');
        staffFields(check, [
            [t('Disemak pada', 'Checked at'), staffDateTime(licence.handoverCheckedAt)],
            [t('Disemak oleh', 'Checked by'), licence.handoverCheckedBy],
            [t('Kaedah semakan', 'Check method'), staffLabel(licenceMethods, licence.handoverMethod)]
        ]);
    }
    if (booking.note) {
        const note = bookingContentBlock(sidebar, t('Arahan semasa kepada pelanggan', 'Current customer instructions'), 'message');
        el('p', booking.note, note).className = 'booking-journey-note';
    }

    if (!closed || booking.status === 'Selesai') {
        const progress = bookingContentBlock(trip, t('Kemajuan sewaan', 'Rental progress'), 'pin');
        progress.classList.add('booking-journey-milestones');
        bookingJourneyProgress(progress, stage, milestones);
    }
}

function renderJourneyHandoverChecks(parent, [driver, payment], goTo) {
    const checks = el('dl', undefined, parent);
    checks.className = 'booking-journey-checks';
    for (const check of [driver, payment]) {
        const item = el('div', undefined, checks);
        item.dataset.clear = String(check.clear);
        el('dt', check.title, item);
        const detail = el('dd', undefined, item);
        if (check.clear) iconLabel(el('strong', check.text, detail), 'complete');
        else {
            el('strong', check.text, detail);
            if (check.hint) el('small', check.hint, detail);
            button(detail, check.target === 'licences' ? t('Lihat lesen', 'View licences') : t('Lihat bayaran', 'View payments'),
                () => goTo(check.target));
        }
    }
}

function bookingJourneyProgress(parent, stage, milestones) {
    const steps = [
        [['Preparing'], t('Persediaan', 'Preparation'), 'vehicle'],
        [['Ready', 'Delivery', 'Key handed over'], t('Serahan', 'Handover'), 'pickup'],
        [['Active'], t('Dalam sewaan', 'On rent'), 'pin'],
        [['Returned', 'Inspection'], t('Pemulangan', 'Return'), 'return'],
        [['Completed'], t('Penutupan', 'Closure'), 'archive']
    ];
    const current = steps.findIndex(([stages]) => stages.includes(stage));
    const list = el('ol', undefined, parent);
    list.className = 'booking-journey-progress';
    list.setAttribute('role', 'list');
    list.setAttribute('aria-label', t('Kemajuan perjalanan sewaan', 'Rental journey progress'));
    steps.forEach(([stages, label, icon], index) => {
        const step = el('li', undefined, list);
        const done = index < current || stage === 'Completed';
        const active = index === current && !done;
        step.dataset.state = done ? 'done' : active ? 'current' : 'upcoming';
        if (active) step.setAttribute('aria-current', 'step');
        iconLabel(el('strong', label, step), icon);
        const copy = el('div', undefined, step);
        el('span', done ? t('Selesai', 'Done') : active ? t('Semasa', 'Current') : t('Belum tiba', 'Upcoming'), copy);
        const event = stages.map(key => milestones.get(key)).filter(Boolean).at(-1);
        if (event?.created_at && (active || done)) {
            if (stages.length > 1) el('small', staffLabel(journeyStages, event.stage), copy);
            el('small', staffDateTime(event.created_at), copy);
        }
    });
}

function bookingJourneyForm(trip, booking, stage, refresh, feedback) {
    const form = el('form', undefined, trip);
    form.className = 'staff-form booking-journey-form';
    form.dataset.nextStage = stage;
    let method, matched;
    if (stage === 'Key handed over') {
        method = staffSelect(form, t('Bukti yang disemak', 'Evidence checked'), [
            ['', t('Pilih bukti asal', 'Choose original evidence')],
            ...['Physical', 'MyJPJ']
                .filter(key => key !== 'MyJPJ' || !(booking.licence.drivers || []).some(driver => driver.country && driver.country !== 'MY'))
                .map(key => [key, staffLabel(licenceMethods, key)])
        ]);
        method.required = true;
        const confirmation = el('label', undefined, form);
        confirmation.className = 'staff-check';
        matched = el('input', undefined, confirmation);
        matched.type = 'checkbox';
        matched.required = true;
        el('span', t('Saya telah memadankan identiti setiap pemandu dengan lesen asal atau paparan langsung MyJPJ dan menyemak kelas serta tarikh tamat lesen untuk sewaan ini.',
            'I matched each assigned driver’s identity to their original licence or live MyJPJ display and checked the class and expiry for this rental.'), confirmation);
    }
    const label = el('label', t('Arahan kepada pelanggan (pilihan)', 'Instructions for customer (optional)'), form);
    const note = el('textarea', undefined, label);
    note.maxLength = 500;
    note.rows = 2;
    const noteHint = el('small', t('Pelanggan boleh membaca arahan ini dalam tempahan mereka.',
        'The customer can read these instructions in their booking.'), form);
    noteHint.className = 'booking-journey-note-hint';
    noteHint.id = form.closest('dialog').querySelector('h2').id + '-journey-note';
    note.setAttribute('aria-describedby', noteHint.id);
    const save = el('button', stage === 'Key handed over' ? t('Sahkan dan serahkan kunci', 'Verify and hand over keys') : staffLabel(journeyActions, stage), form);
    save.className = 'primary-button';
    if (method) {
        const update = () => { save.disabled = !method.value || !matched.checked; };
        method.onchange = matched.onchange = update;
        update();
    }
    form.onsubmit = event => {
        event.preventDefault();
        const payload = { id: booking.id, stage, note: note.value.trim() };
        if (method) Object.assign(payload, { identityMatched: matched.checked, licenceMethod: method.value });
        return saveBookingAction(save, feedback, 'staff-journey', payload, refresh);
    };
}

function bookingReload(dialog, refresh) {
    if (!dialog.open || dialog.querySelector('.booking-reload')) return;
    const body = dialog.querySelector('.booking-detail-body') || dialog.lastElementChild;
    const recovery = el('div');
    recovery.className = 'booking-reload';
    body.before(recovery);
    const feedback = staffStatus(recovery);
    staffFeedback(feedback, t('Perubahan disimpan. Muat semula tempahan untuk mendapatkan status terkini.',
        'Changes saved. Reload the booking to get its current status.'));
    const retry = button(recovery, t('Muat semula tempahan', 'Reload booking'), async () => {
        retry.disabled = true;
        if (await load()) {
            recovery.remove();
            body.inert = false;
            refresh({ follow: true });
        } else if (dialog.open) {
            staffFeedback(feedback, msg.textContent, true);
            retry.disabled = false;
            retry.focus();
        }
    });
    retry.focus();
    body.inert = true;
}


function bookingHistoryType(stage) {
    if (bookingStates.includes(stage)) return 'decisions';
    if (['Payment verified', 'Payment declined'].includes(stage)) return 'payments';
    if (stage === 'Driver verification updated') return 'drivers';
    if (Object.hasOwn(journeyStages, stage)) return 'journey';
    return 'other';
}

function renderBookingHistory(parent, booking, selected = '') {
    const history = bookingDetailSection(parent, 'history', t('Sejarah tempahan', 'Booking history'), 'history');
    const events = (data.events || []).filter(event => String(event.booking_id) === String(booking.id)).reverse();
    if (!events.length) {
        el('p', t('Belum ada kemas kini untuk tempahan ini.', 'There are no updates for this booking yet.'), history);
        return;
    }

    const types = [
        ['', t('Semua aktiviti', 'All activity')],
        ['decisions', t('Keputusan tempahan', 'Booking decisions')],
        ['payments', t('Keputusan bayaran', 'Payment decisions')],
        ['drivers', t('Kemas kini pemandu', 'Driver updates')],
        ['journey', t('Perjalanan sewaan', 'Rental journey')],
        ['other', t('Aktiviti lain', 'Other activity')]
    ];
    const filter = staffSelect(history, t('Jenis aktiviti', 'Activity type'), types,
        types.some(([key]) => key === selected) ? selected : '');
    filter.parentElement.classList.add('booking-history-filter');
    const result = el('p', undefined, history);
    result.className = 'booking-history-count';
    result.setAttribute('role', 'status');
    const timeline = el('div', undefined, history);

    function draw() {
        const filtered = events.filter(event => !filter.value || bookingHistoryType(event.stage) === filter.value);
        result.textContent = t(filtered.length + ' rekod', filtered.length === 1 ? '1 event' : filtered.length + ' events');
        timeline.replaceChildren();
        if (!filtered.length) {
            el('p', t('Tiada aktiviti sepadan.', 'No matching activity.'), timeline);
            return;
        }
        let previousDay;
        let list;
        for (const event of filtered) {
            const day = event.created_at?.slice(0, 10) || '';
            if (day !== previousDay) {
                const group = el('div', undefined, timeline);
                group.className = 'booking-history-day';
                el('h4', day ? dateLabel(day) : t('Tarikh tidak tersedia', 'Date unavailable'), group);
                list = el('ol', undefined, group);
                list.className = 'staff-timeline';
                list.setAttribute('role', 'list');
                previousDay = day;
            }
            const item = el('li', undefined, list);
            const type = bookingHistoryType(event.stage);
            const label = type === 'drivers' ? t('Pengesahan pemandu dikemas kini', 'Driver verification updated')
                : type === 'payments' ? (event.stage === 'Payment verified' ? t('Bayaran disahkan', 'Payment verified') : t('Bayaran ditolak', 'Payment declined'))
                : type === 'journey' ? staffLabel(journeyStages, event.stage) : status(event.stage);
            el('strong', label, item);
            const clockTime = /^\d{4}-\d{2}-\d{2} (\d{2}:\d{2})/.exec(event.created_at || '')?.[1];
            const meta = [clockTime || staffDateTime(event.created_at), event.staff_name].filter(Boolean);
            if (meta.length) el('p', meta.join(' · '), item);
            if (event.note) el('p', event.note, item).className = 'booking-history-note';
        }
    }
    filter.onchange = draw;
    draw();
}

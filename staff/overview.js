'use strict';

let scheduleDays = 1;
const expandedAttentionGroups = new Set();

function overview(parent) {
    const bookings = data.allBookings;
    const payments = data.allPayments;
    const counts = new Map();
    for (const booking of bookings) counts.set(booking.status, (counts.get(booking.status) || 0) + 1);

    const now = Date.now();
    overviewAttention(parent, bookings, payments, now);

    const operations = el('div', undefined, parent);
    operations.className = 'overview-grid overview-operations';
    overviewSchedule(operations, bookings, now);
    overviewTotals(operations, bookings.length, counts.get('Selesai') || 0, payments);

    const activity = el('div', undefined, parent);
    activity.className = 'overview-grid overview-activity';
    overviewBookingStatus(activity, counts, bookings.length);
    overviewRecent(activity, bookings.slice(0, 6));
}

function overviewPanel(parent, id, title, icon) {
    const panel = el('section', undefined, parent);
    panel.className = 'staff-panel overview-panel';
    panel.id = id;
    const header = el('header', undefined, panel);
    header.className = 'overview-panel-header';
    const heading = el('h2', undefined, header);
    if (icon) iconLabel(heading, icon, title);
    else heading.textContent = title;
    heading.id = id + '-heading';
    panel.setAttribute('aria-labelledby', heading.id);
    return { panel, header };
}

const attentionLevels = [
    { key: 'pending', label: ['Menunggu', 'Pending'], rule: ['Lebih 24 jam atau tiada masa serahan berkaitan.', 'More than 24 hours away or no related handover time.'] },
    { key: 'soon', label: ['Hampir tiba', 'Due soon'], rule: ['Lebih 6 jam hingga 24 jam sebelum serahan.', 'More than 6 hours and up to 24 hours before handover.'] },
    { key: 'urgent', label: ['Segera', 'Urgent'], rule: ['Dalam 6 jam atau serahan lewat kurang daripada 24 jam.', 'Within 6 hours or a handover overdue by less than 24 hours.'] },
    { key: 'critical', label: ['Kritikal', 'Critical'], rule: ['Serahan lewat sekurang-kurangnya 24 jam atau masa serahan untuk rekod semakan telah berlalu.', 'Handover overdue by at least 24 hours or the handover time for a pending review has passed.'] }
];

function attentionPriority(deadline, now, handover) {
    if (!Number.isFinite(deadline)) return 0;
    const hours = (deadline - now) / 3_600_000;
    if (hours <= -24 || (!handover && hours < 0)) return 3;
    if (hours <= 6) return 2;
    return hours <= 24 ? 1 : 0;
}

function reviewDeadline(booking) {
    if (!booking || (booking.status !== 'Menunggu pengesahan' && !awaitsPickup(booking))) return Infinity;
    return rentalDeadline(booking.start_date, booking.pickup_time);
}

function attentionLegend(panel, counts) {
    const legend = el('details', undefined, panel);
    legend.className = 'attention-legend';
    el('summary', t('Tahap keutamaan', 'Priority levels'), legend);
    const list = el('ul', undefined, legend);
    for (let priority = attentionLevels.length - 1; priority >= 0; priority--) {
        const { key, label, rule } = attentionLevels[priority];
        const item = el('li', undefined, list);
        const heading = el('strong', t(...label) + ' · ' + counts[priority].toLocaleString(lang), item);
        heading.className = 'attention-priority';
        heading.dataset.level = key;
        el('span', t(...rule), item);
    }
}

function overviewAttention(parent, bookings, payments, now) {
    const { panel, header } = overviewPanel(parent, 'overview-attention', t('Perlu tindakan', 'Needs action'));
    const bookingsById = new Map(bookings.map(booking => [String(booking.id), booking]));
    const paymentIndex = registerPaymentIndex(payments);
    const work = new Map(bookings.map(booking => [booking.id, bookingWork(booking, paymentIndex.get(String(booking.id)))]));
    const needsWork = (booking, target) => work.get(booking.id).target === target && !work.get(booking.id).waiting;
    const today = malaysiaBookingDate(now);
    const showBookingWork = (booking, date, time) =>
        attentionBooking(booking, work.get(booking.id).label, date, time, work.get(booking.id).target);
    const tasks = [
        {
            label: t(...deadlineFilters[0][1]), icon: 'return', route: 'bookings', filter: 'overdue', urgent: true,
            records: bookings.filter(booking => isOverdue(booking, now)),
            deadline: booking => rentalDeadline(booking.end_date, booking.return_time),
            preview: booking => showBookingWork(booking, booking.end_date, booking.return_time)
        },
        {
            label: t(...deadlineFilters[1][1]), icon: 'pickup', route: 'bookings', filter: 'overdue-pickup', urgent: true,
            records: bookings.filter(booking => isPickupOverdue(booking, now)),
            deadline: booking => rentalDeadline(booking.start_date, booking.pickup_time),
            preview: booking => showBookingWork(booking, booking.start_date, booking.pickup_time)
        },
        {
            label: t('Semak lesen pemandu', 'Review driver licences'), icon: 'licence', route: 'customers', filter: 'Pending',
            records: (data.licenceReviews || []).filter(review => licenceReviewStatus(review) === 'Pending'),
            deadline: review => reviewDeadline(bookingsById.get(String(review.bookingId))),
            preview: review => {
                const booking = bookingsById.get(String(review.bookingId));
                const submitted = staffDateTime(review.submittedAt);
                return {
                    title: review.driverName || review.customerName,
                    metadata: [licenceRole(review.role), booking?.reference_code, review.licenceMasked],
                    detail: submitted ? [t('Dihantar', 'Submitted'), submitted] : null,
                    open: () => openLicenceReview(review)
                };
            }
        },
        {
            label: t('Semak permintaan tempahan', 'Review booking requests'), icon: 'calendar', route: 'bookings', filter: 'review',
            records: bookings.filter(booking => bookingPhase(booking) === 'requests' && needsWork(booking, 'decision')),
            deadline: reviewDeadline,
            preview: booking => showBookingWork(booking, booking.start_date, booking.pickup_time)
        },
        {
            label: t('Sediakan dan serahkan kenderaan', 'Prepare and hand over vehicles'), icon: 'pickup',
            href: '#bookings?phase=handover', operational: true,
            records: bookings.filter(booking => awaitsPickup(booking) && !isPickupOverdue(booking, now)
                && (needsWork(booking, 'journey') || needsWork(booking, 'decision'))),
            deadline: booking => rentalDeadline(booking.start_date, booking.pickup_time),
            preview: booking => showBookingWork(booking, booking.start_date, booking.pickup_time)
        },
        {
            label: t('Urus sewaan aktif', 'Manage active rentals'), icon: 'return',
            href: '#bookings?phase=on-rent', operational: true,
            records: bookings.filter(booking => awaitsReturn(booking) && !isOverdue(booking, now)
                && (booking.stage === 'Key handed over' || booking.end_date === today)),
            deadline: booking => rentalDeadline(booking.end_date, booking.return_time),
            preview: booking => showBookingWork(booking, booking.end_date, booking.return_time)
        },
        {
            label: t('Periksa dan tutup sewaan', 'Inspect and close rentals'), icon: 'history',
            href: '#bookings?phase=closeout', operational: true,
            records: bookings.filter(booking => bookingPhase(booking) === 'closeout'),
            deadline: () => Infinity,
            preview: booking => showBookingWork(booking)
        },
        ...Object.entries(paymentQueues).map(([queue, { label, icon }]) => ({
            label: t(...label), icon, href: paymentHref('Pending', queue), filter: queue,
            records: payments.filter(payment => {
                if (paymentQueue(payment) !== queue) return false;
                if (queue !== 'cash') return true;
                const booking = bookingsById.get(String(payment.booking_id));
                return booking && nextBookingStage(booking) === 'Key handed over' && booking.licence?.status === 'Approved';
            }).sort((left, right) => Number(left.id) - Number(right.id)),
            deadline: payment => reviewDeadline(bookingsById.get(String(payment.booking_id))),
            preview: payment => {
                const booking = bookingsById.get(String(payment.booking_id));
                return {
                    title: money(payment.amount),
                    metadata: [staffLabel(paymentMethods, payment.method || 'Bank'), booking?.name, payment.reference_code],
                    detail: queue === 'cash' && booking?.start_date
                        ? [t('Ambil tunai semasa serahan', 'Collect cash at handover'), rentalDateTime(booking.start_date, booking.pickup_time)]
                        : payment.reference ? [t('Rujukan bayaran', 'Payment reference'), payment.reference] : null,
                    showsDeadline: queue === 'cash' && Boolean(booking?.start_date),
                    open: () => openPaymentReview(payment, booking)
                };
            }
        }))
    ].filter(task => task.records.length).map(task => {
        const records = task.records.map(record => {
            const deadline = task.deadline(record);
            return { record, deadline, priority: attentionPriority(deadline, now, task.urgent) };
        }).sort((left, right) => right.priority - left.priority || left.deadline - right.deadline);
        return { ...task, records };
    });

    if (!tasks.length) {
        el('p', t('Tiada tindakan diperlukan buat masa ini.', 'No action is due right now.'), panel).className = 'overview-empty';
        return;
    }
    const priorityCounts = [0, 0, 0, 0];
    for (const task of tasks) {
        for (const { priority } of task.records) priorityCounts[priority]++;
    }
    const total = priorityCounts.reduce((sum, count) => sum + count, 0);
    el('span', total.toLocaleString(lang) + ' ' + t('tugas', total === 1 ? 'task' : 'tasks'), header).className = 'overview-meta attention-total';
    const groups = [
        { key: 'overdue', icon: 'clock', label: t('Serahan lewat', 'Overdue handovers'), tasks: tasks.filter(task => task.urgent) },
        { key: 'reviews', icon: 'review', label: t('Semakan dan bayaran', 'Reviews and payments'), tasks: tasks.filter(task => !task.urgent && !task.operational) },
        { key: 'rental-work', icon: 'calendar', label: t('Operasi sewaan', 'Rental operations'), tasks: tasks.filter(task => task.operational) }
    ].filter(group => group.tasks.length);

    for (const { key, icon, label, tasks } of groups) {
        const section = el('section', undefined, panel);
        section.className = 'attention-section';
        const heading = iconLabel(el('h3', label, section), icon);
        heading.id = 'attention-' + key;
        section.setAttribute('aria-labelledby', heading.id);
        const grid = el('div', undefined, section);
        grid.className = 'attention-queues';
        for (const task of tasks) attentionGroup(grid, task, now);
    }
    attentionLegend(panel, priorityCounts);
}

function attentionTiming(deadline, now) {
    if (deadline === now) return t('sekarang', 'now');
    const minutes = Math.max(1, Math.floor(Math.abs(deadline - now) / 60_000));
    const duration = new Intl.RelativeTimeFormat(lang, { style: 'short', numeric: 'always' });
    const unit = minutes >= 1440 ? 'day' : minutes >= 60 ? 'hour' : 'minute';
    const unitSize = { day: 1440, hour: 60, minute: 1 }[unit];
    const amount = Math.floor(minutes / unitSize);
    return duration.format(deadline < now ? -amount : amount, unit);
}

function attentionBooking(booking, action, date, time, target) {
    return {
        title: booking.carName || booking.car_id,
        metadata: [booking.name, booking.reference_code],
        detail: [action, date ? rentalDateTime(date, time) : ''],
        showsDeadline: Boolean(date),
        open: event => bookingDetails(booking, event.currentTarget, undefined, target)
    };
}

function attentionGroup(panel, { label, icon, route, href, filter, records, preview }, now) {
    const group = el('section', undefined, panel);
    group.className = 'attention-group';
    const heading = el('h4', undefined, group);
    const link = href ? el('a', undefined, heading) : routeLink(heading, route, filter);
    if (href) link.href = href;
    link.className = 'overview-row attention-heading';
    iconLabel(el('span', label, link), icon);
    const count = records.length.toLocaleString(t('ms-MY', 'en-MY'));
    el('span', count, link).className = 'attention-count';
    overviewArrow(link);

    const visibleLimit = 2;
    function renderItems(parent, items) {
        const list = el('ul', undefined, parent);
        list.className = 'overview-list attention-items';
        for (const { record, deadline, priority } of items) {
            const { title, metadata, detail, showsDeadline, open } = preview(record);
            const row = button(el('li', undefined, list), undefined, open, 'overview-row attention-item');
            row.setAttribute('aria-haspopup', 'dialog');
            const copy = el('span', undefined, row);
            copy.className = 'attention-item-copy';
            const identity = el('span', undefined, copy);
            el('strong', title, identity).className = 'attention-item-title';
            const facts = metadata.filter(Boolean);
            if (facts.length) el('small', facts.join(' · '), identity);
            const status = el('span', undefined, copy);
            status.className = 'attention-item-status';
            if (detail) {
                el('small', detail[0], status);
                if (detail[1]) el('strong', detail[1], status);
            }
            const { key, label } = attentionLevels[priority];
            let timing = t(...label);
            if (Number.isFinite(deadline)) {
                timing += ' · ' + (showsDeadline ? '' : t('Serahan ', 'Handover ')) + attentionTiming(deadline, now);
            }
            const priorityText = el('span', timing, status);
            priorityText.className = 'attention-priority';
            priorityText.dataset.level = key;
            overviewArrow(row);
        }
    }

    renderItems(group, records.slice(0, visibleLimit));
    if (records.length > visibleLimit) {
        const disclosure = el('details', undefined, group);
        disclosure.className = 'overview-more attention-more';
        const remaining = (records.length - visibleLimit).toLocaleString(t('ms-MY', 'en-MY'));
        el('summary', t('Lihat ' + remaining + ' lagi', 'Show ' + remaining + ' more'), disclosure);
        const key = href || route + ':' + filter;
        function showRemaining() {
            if (!disclosure.querySelector('ul')) renderItems(disclosure, records.slice(visibleLimit));
        }
        if (expandedAttentionGroups.has(key)) {
            disclosure.open = true;
            showRemaining();
        }
        disclosure.addEventListener('toggle', () => {
            if (!disclosure.isConnected) return;
            if (disclosure.open) {
                expandedAttentionGroups.add(key);
                showRemaining();
            } else {
                expandedAttentionGroups.delete(key);
            }
        });
    }
}

function overviewSchedule(parent, bookings, now) {
    const { panel, header } = overviewPanel(parent, 'overview-schedule', t('Jadual serahan', 'Handover schedule'), 'calendar');
    const locale = t('ms-MY', 'en-MY');
    const timeZone = 'Asia/Kuala_Lumpur';
    const parts = new Intl.DateTimeFormat('en-MY', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now);
    const dateParts = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const today = dateParts.year + '-' + dateParts.month + '-' + dateParts.day;
    const todayKey = Date.parse(today + 'T12:00:00+08:00');
    const weekEnd = new Date(todayKey + 6 * 86_400_000).toISOString().slice(0, 10);
    const slots = [];
    for (const booking of bookings) {
        if (awaitsPickup(booking)) {
            slots.push({ booking, date: booking.start_date, time: booking.pickup_time, kind: booking.handover === 'Delivery' ? 'delivery' : 'pickup' });
        }
        if (awaitsReturn(booking)) {
            slots.push({ booking, date: booking.end_date, time: booking.return_time, kind: 'return' });
        }
    }
    const upcoming = slots
        .map(slot => ({ ...slot, deadline: rentalDeadline(slot.date, slot.time) }))
        .filter(slot => slot.deadline >= now && slot.date <= weekEnd)
        .sort((left, right) => left.deadline - right.deadline ||
            String(left.booking.reference_code).localeCompare(String(right.booking.reference_code)));
    const todaySlots = upcoming.filter(slot => slot.date === today);

    const controls = el('div', undefined, header);
    controls.className = 'overview-range';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', t('Julat jadual serahan', 'Handover schedule range'));
    const todayButton = button(controls, t('Hari ini', 'Today'), () => choose(1), 'overview-range-button');
    const weekButton = button(controls, t('7 hari', '7 days'), () => choose(7), 'overview-range-button');
    for (const control of [todayButton, weekButton]) control.setAttribute('aria-controls', 'overview-schedule-slots');

    const content = el('div', undefined, panel);
    content.id = 'overview-schedule-slots';

    function choose(days) {
        scheduleDays = days;
        draw();
    }

    function draw() {
        const singleDay = scheduleDays === 1;
        todayButton.setAttribute('aria-pressed', String(singleDay));
        weekButton.setAttribute('aria-pressed', String(!singleDay));
        content.replaceChildren();
        const start = dateLabel(today);
        const range = singleDay ? start : start + ' – ' + dateLabel(weekEnd);
        const period = el('p', range + ' · MYT', content);
        period.className = 'overview-meta';
        period.setAttribute('role', 'status');

        const visible = singleDay ? todaySlots : upcoming;
        if (!visible.length) {
            const message = singleDay
                ? t('Tiada pengambilan, penghantaran atau pemulangan lagi hari ini.', 'There are no pickups, deliveries or returns left today.')
                : t('Tiada serahan dijadualkan dalam tempoh ini.', 'There are no handovers scheduled in this period.');
            el('p', message, content).className = 'overview-empty';
            if (singleDay && upcoming.length) {
                button(content, t('Lihat jadual 7 hari', 'View 7-day schedule'), () => {
                    choose(7);
                    weekButton.focus();
                });
            }
            return;
        }

        const timeFormatter = new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        const dayFormatter = new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'short' });
        const list = el('ol', undefined, content);
        list.className = 'overview-list overview-schedule-list';
        function slotRow(slot, target) {
            const { booking, deadline, kind } = slot;
            const label = {
                pickup: t('Ambil kereta', 'Pickup'),
                delivery: t('Hantar kereta', 'Delivery'),
                return: t('Pulang kereta', 'Return')
            }[kind];
            const row = overviewBookingButton(el('li', undefined, target), booking);
            row.classList.add('overview-slot');
            const time = el('time', undefined, row);
            time.dateTime = new Date(deadline).toISOString();
            el('strong', timeFormatter.format(deadline), time);
            if (!singleDay) el('small', dayFormatter.format(deadline), time);
            const copy = el('span', undefined, row);
            const heading = el('strong', undefined, copy);
            heading.className = 'overview-slot-label';
            staffIcon(heading, kind, 'overview-icon');
            el('span', label + ' · ' + (booking.carName || booking.car_id), heading);
            el('small', [booking.reference_code, booking.name].filter(Boolean).join(' · '), copy);
            overviewArrow(row);
        }
        visible.slice(0, 4).forEach(slot => slotRow(slot, list));
        if (visible.length > 4) {
            const more = el('details', undefined, content);
            more.className = 'overview-more';
            const count = visible.length - 4;
            el('summary', t('Lihat ' + count + ' lagi', 'Show ' + count + ' more'), more);
            const remaining = el('ol', undefined, more);
            remaining.className = 'overview-list overview-schedule-list';
            remaining.start = 5;
            visible.slice(4).forEach(slot => slotRow(slot, remaining));
        }
    }

    draw();
}

function overviewTotals(parent, totalBookings, completed, payments) {
    const { panel, header } = overviewPanel(parent, 'overview-totals', t('Ringkasan sewaan', 'Rental snapshot'), 'chart');
    el('p', t('Semua rekod', 'All time'), header).className = 'overview-meta';
    const approved = payments.filter(payment => payment.status === 'Approved');
    const sum = approved.reduce((total, payment) => total + Math.round(Number(payment.amount) * 100), 0);
    const number = new Intl.NumberFormat(t('ms-MY', 'en-MY'));
    const list = el('dl', undefined, panel);
    list.className = 'overview-metrics';
    for (const [label, icon, value, route, filter] of [
        [t('Bayaran disahkan', 'Verified payments'), 'payment', money(sum / 100), 'payments', 'Approved'],
        [t('Jumlah tempahan', 'Total bookings'), 'calendar', number.format(totalBookings), 'bookings'],
        [t('Sewaan selesai', 'Completed rentals'), 'complete', number.format(completed), 'bookings', 'Selesai'],
        [t('Akaun berdaftar', 'Registered accounts'), 'accounts', number.format(data.count)]
    ]) {
        const metric = el('div', undefined, list);
        const term = el('dt', undefined, metric);
        staffIcon(term, icon, 'overview-icon');
        el('span', label, term);
        const main = el('dd', undefined, metric);
        if (route) {
            const link = route === 'payments' ? paymentLink(main, filter) : routeLink(main, route, filter);
            link.setAttribute('aria-label', label + ' · ' + value);
            el('span', value, link);
            overviewArrow(link);
        } else {
            main.textContent = value;
        }
    }
}

function overviewBookingStatus(parent, counts, total) {
    const { panel } = overviewPanel(parent, 'overview-status', t('Status tempahan', 'Booking status'), 'review');
    if (!total) {
        el('p', t('Belum ada tempahan untuk diringkaskan.', 'There are no bookings to summarize yet.'), panel).className = 'overview-empty';
        return;
    }
    const groups = [
        [t('Dalam proses', 'In progress'), openBookingStates, 'clock'],
        [t('Ditutup', 'Closed'), closedBookingStates, 'archive']
    ];
    for (const [title, states, icon] of groups) {
        const list = el('ul', undefined, panel);
        list.className = 'overview-list overview-status-list';
        const groupHeading = iconLabel(el('h3', title), icon);
        list.before(groupHeading);
        for (const state of states) {
            const count = counts.get(state) || 0;
            const item = el('li', undefined, list);
            const row = count ? routeLink(item, 'bookings', state) : el('div', undefined, item);
            row.className = 'overview-status-row';
            el('span', status(state), row);
            const bar = el('span', undefined, row);
            bar.className = 'overview-status-bar';
            bar.setAttribute('aria-hidden', 'true');
            const fill = el('span', undefined, bar);
            fill.style.width = (100 * count / total) + '%';
            el('strong', count.toLocaleString(t('ms-MY', 'en-MY')), row);
        }
    }
}

function overviewRecent(parent, bookings) {
    const { panel, header } = overviewPanel(parent, 'overview-recent', t('Tempahan terkini', 'Recent bookings'), 'history');
    const all = routeLink(header, 'bookings');
    all.className = 'secondary-button';
    all.textContent = t('Semua tempahan', 'All bookings');
    if (!bookings.length) {
        el('p', t('Belum ada tempahan baharu.', 'No bookings have been made yet.'), panel).className = 'overview-empty';
        return;
    }

    const list = el('ol', undefined, panel);
    list.className = 'overview-list overview-recent-list';
    for (const booking of bookings) {
        const row = overviewBookingButton(el('li', undefined, list), booking);
        row.classList.add('overview-recent-row');
        const copy = el('span', undefined, row);
        el('strong', booking.carName || booking.car_id, copy);
        el('small', [booking.reference_code, booking.name].filter(Boolean).join(' · '), copy);
        const detail = el('span', undefined, row);
        detail.className = 'overview-recent-detail';
        badge(detail, status(booking.status), booking.status);
        if (booking.created_at) {
            const created = booking.created_at.slice(0, 10);
            el('time', dateLabel(created), el('small', undefined, detail)).dateTime = created;
        }
        overviewArrow(row);
    }
}

function overviewBookingButton(parent, booking) {
    const row = button(parent, undefined, () => bookingDetails(booking), 'overview-row');
    row.setAttribute('aria-haspopup', 'dialog');
    return row;
}

function overviewArrow(parent) {
    staffIcon(parent, 'chevron', 'overview-icon overview-arrow');
}

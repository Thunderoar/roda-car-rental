(()=>{
const $=id=>document.getElementById(id),t=(m,e)=>localStorage.getItem('roda-language')==='en'?e:m, form=$('booking-form');
const stages=['Preparing','Ready','Key handed over','Active','Returned','Inspection','Completed'];
const labels={'Preparing':['Kereta sedang disediakan','Preparing vehicle'],'Ready':['Sedia diambil','Ready for pickup'],'Delivery':['Dalam penghantaran','Out for delivery'],'Key handed over':['Kunci diserahkan','Key handed over'],'Active':['Sewaan aktif','Rental active'],'Returned':['Kereta dipulangkan','Vehicle returned'],'Inspection':['Pemeriksaan kereta','Vehicle inspection'],'Completed':['Sewaan selesai','Rental completed']};
const label=s=>labels[s]?t(...labels[s]):s;
function node(tag,text,parent,cls){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e;}
function btn(parent,text,fn){let b=node('button',text,parent,'secondary-button');b.type='button';b.onclick=fn;return b;}
const panels = [...form.querySelectorAll('[data-checkout-step]')];
let step = panels[0];
const price = $('price-breakdown');
const submit = form.querySelector('[type="submit"]');
const back = $('checkout-back');
const next = $('checkout-next');
const fields = form.elements;
const review = form.querySelector('[data-checkout-step="review"]');
const steps = $('checkout-steps');
const stepButtons = new Map([...steps.querySelectorAll('button')].map(button => [$(button.getAttribute('aria-controls')), button]));
const driversPanel = $('checkout-drivers-step');
const stepMotion = window.matchMedia('(prefers-reduced-motion: no-preference)');
let stepAnimations = [];

const readyForReview = () => ['verified', 'pending'].includes(driversPanel.dataset.driverState);

function renderReview() {
    const delivery = fields.handover.value === 'Delivery';
    const format = window.rodaCalendar.format;
    const schedule = (date, time) => [
        date && format(date),
        window.rodaBookingTimeline.formatTime(time)
    ].filter(Boolean).join(' · ');
    const handover = delivery ? t('Penghantaran', 'Delivery') : t('Ambil sendiri', 'Self pickup');
    const handoverPlace = delivery ? fields.deliveryAddress.value.trim() : fields.location.value;
    const [primaryDriver, additionalDriver] = window.rodaCheckoutDriverNames();
    const details = {
        pickup: schedule(fields.start.value, fields.pickupTime.value),
        return: schedule(fields.end.value, fields.returnTime.value),
        handover: [handover, handoverPlace].filter(Boolean).join(' · '),
        name: fields.name.value.trim(),
        phone: fields.phone.value.trim(),
        email: fields.email.value.trim(),
        primaryDriver,
        additionalDriver
    };
    for (const entry of review.querySelectorAll('[data-review]')) entry.textContent = details[entry.dataset.review] || '—';
    $('review-extra-driver').hidden = !additionalDriver;
}
function refreshReview() {
    if (!review.hidden) renderReview();
}
form.addEventListener('roda:booking-quote-changed', refreshReview);
$('language-toggle').addEventListener('change', () => queueMicrotask(refreshReview));

function draw() {
    steps.style.setProperty('--checkout-step-count', panels.length);
    for (const [panel, button] of stepButtons) {
        if (panel === step) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
        panel.hidden = panel !== step;
    }
    const reviewing = step === review;
    price.hidden = step === driversPanel;
    back.hidden = step === panels[0];
    next.hidden = reviewing;
    next.querySelector('[data-next-drivers]').hidden = step !== panels[0];
    next.querySelector('[data-next-review]').hidden = step !== driversPanel;
    next.disabled = step === driversPanel && !readyForReview();
    submit.hidden = !reviewing || !readyForReview();
    $('checkout-fine-print').hidden = submit.hidden;
    refreshReview();
}

form.addEventListener('roda:checkout-driver-state', draw);

function stopStepMotion() {
    for (const animation of stepAnimations) animation.cancel();
    stepAnimations = [];
}
stepMotion.addEventListener('change', stopStepMotion);

function goToStep(panel) {
    const direction = Math.sign(panels.indexOf(panel) - panels.indexOf(step));
    window.rodaCloseBookingEditors();
    stopStepMotion();
    step = panel;
    draw();
    const heading = panel.querySelector('section:not([hidden]) h3') || $('checkout-details-title');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    form.closest('.modal').scrollTop = 0;
    if (!direction || !stepMotion.matches) return;
    const timing = { duration: 220, easing: 'cubic-bezier(.22, .65, .3, 1)' };
    stepAnimations = [[panel, 12], [stepButtons.get(step), 3]].map(([element, distance]) => element.animate([
        { opacity: .68, transform: `translateX(${direction * distance}px)` },
        { opacity: 1, transform: 'none' }
    ], timing));
}

function invalidField(panel) {
    return [...panel.querySelectorAll('input, select, textarea')].find(field => field.willValidate && !field.validity.valid);
}

function validateBefore(target) {
    window.rodaBookingTimeline.validateTimes();
    const phone = fields.phone.value.trim();
    const phoneValid = /^[0-9+() -]{8,30}$/.test(phone) && /^\d{8,15}$/.test(phone.replace(/\D/g, ''));
    fields.phone.setCustomValidity(phone && !phoneValid
        ? t('Masukkan nombor telefon yang mempunyai 8 hingga 15 digit.', 'Enter a phone number with 8 to 15 digits.') : '');
    for (const field of [fields.name, fields.deliveryAddress]) {
        field.setCustomValidity(field.value && !field.value.trim() ? t('Isi ruangan ini.', 'Fill in this field.') : '');
    }
    for (const panel of panels) {
        if (panel === target) break;
        if (panel === driversPanel && !readyForReview()) {
            if (panel !== step) goToStep(panel);
            return false;
        }
        const invalid = invalidField(panel);
        if (!invalid) continue;
        if (panel !== step) goToStep(panel);
        invalid.reportValidity();
        return false;
    }
    return true;
}

function requestStep(target) {
    if (submit.disabled || !panels.includes(target) || target === step) return;
    if (panels.indexOf(target) < panels.indexOf(step) || validateBefore(target)) {
        goToStep(target);
        form.dispatchEvent(new Event('roda:checkout-step-changed'));
    }
}

function adjacentStep(offset) {
    return panels[panels.indexOf(step) + offset];
}

stepButtons.forEach((button, panel) => button.addEventListener('click', () => requestStep(panel)));
back.addEventListener('click', () => requestStep(adjacentStep(-1)));
next.addEventListener('click', () => requestStep(adjacentStep(1)));
window.rodaWizard = target => {
    const recoveryStep = panels.find(panel => panel.dataset.checkoutStep === target);
    if (recoveryStep) {
        goToStep(recoveryStep);
        return;
    }
    stopStepMotion();
    step = panels[0];
    draw();
};
form.addEventListener('submit', event => {
    if (step !== review) {
        event.preventDefault();
        event.stopImmediatePropagation();
        requestStep(adjacentStep(1));
        return;
    }
    if (!validateBefore(null)) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }
}, true);
const money = number => 'RM ' + Number(number).toFixed(2);

const bookingStatuses = {
    'Menunggu pengesahan': ['Menunggu kelulusan', 'Awaiting approval', 'waiting'],
    'Diluluskan': ['Diluluskan', 'Approved', 'positive'],
    'Disahkan': ['Disahkan', 'Confirmed', 'positive'],
    'Sedang disewa': ['Sedang disewa', 'In progress', 'positive'],
    'Selesai': ['Selesai', 'Completed', 'neutral'],
    'Dibatalkan': ['Dibatalkan', 'Cancelled', 'neutral'],
    'Ditolak': ['Ditolak', 'Rejected', 'neutral'],
};
const closedStatuses = ['Dibatalkan', 'Ditolak', 'Selesai'];
const activeStages = ['Key handed over', 'Active', 'Returned', 'Inspection'];
const onTrip = booking => activeStages.includes(booking.stage) || booking.status === 'Sedang disewa';
const bookingList = $('booking-list');
const bookingWorkspace = $('booking-workspace');
let bookingReview;
const calendar = window.rodaCalendar;

function progressStage(booking) {
    if (booking.status === 'Selesai') return 'Completed';
    if (stages.includes(booking.stage) || booking.stage === 'Delivery') return booking.stage;
    if (booking.status === 'Sedang disewa') return 'Active';
    if (booking.status === 'Menunggu pengesahan') return 'Submitted';
    return booking.status === 'Disahkan' ? 'Confirmed' : 'Approved';
}

function isDelivery(booking) {
    return booking.handover === 'Delivery' || booking.stage === 'Delivery';
}

function progressLabel(stage) {
    if (stage === 'Submitted') return t('Tempahan dihantar', 'Booking submitted');
    if (stage === 'Approved') return t('Tempahan diluluskan', 'Booking approved');
    if (stage === 'Confirmed') return t('Tempahan disahkan', 'Booking confirmed');
    return label(stage);
}

function rentalEventLabel(stage) {
    if (stage === 'Payment verified') return t('Bayaran disahkan', 'Payment verified');
    if (stage === 'Payment declined') return t('Bayaran perlu disemak', 'Payment needs attention');
    const status = bookingStatuses[stage];
    return status ? t(status[0], status[1]) : label(stage);
}

function rentalEventTimestamp(timestamp) {
    if (!timestamp) return '';
    const [date, time] = timestamp.split(/[ T]/);
    return [calendar.format(date), window.rodaBookingTimeline.formatTime(time)].filter(Boolean).join(' · ') || timestamp;
}

function bookingStatus(parent, booking) {
    const [ms, en, tone] = bookingStatuses[booking.status] || [booking.status, booking.status, 'neutral'];
    const tripStage = booking.stage;
    const open = !closedStatuses.includes(booking.status);
    const showStage = open && ['Ready', 'Delivery', ...activeStages].includes(tripStage);
    const reviewEnded = open && booking.licence?.reviewExpired;
    const text = reviewEnded ? t('Tempoh semakan tamat', 'Review window ended')
        : showStage ? label(tripStage) : t(ms, en);
    const status = node('span', text, parent, 'booking-state');
    status.dataset.tone = reviewEnded ? 'attention' : showStage ? 'positive' : tone;
    return status;
}

function bookingDateRange(booking) {
    const format = new Intl.DateTimeFormat(t('ms-MY', 'en-MY'), {
        timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
    });
    const start = new Date(booking.start + 'T00:00:00Z');
    const end = new Date(booking.end + 'T00:00:00Z');
    return start <= end ? format.formatRange(start, end) : t('Semak tarikh sewaan', 'Check rental dates');
}

function paymentSummary(booking, records) {
    const cents = amount => Math.round((Number(amount) || 0) * 100);
    const sum = (status, method) => records
        .filter(item => item.status === status && (!method || item.method === method))
        .reduce((total, item) => total + cents(item.amount), 0);
    const total = cents(booking.total);
    const paid = records ? sum('Approved') : cents(booking.paid_amount);
    const pending = records ? sum('Pending') : cents(booking.pending_amount);
    const cash = records ? sum('Pending', 'Cash') : cents(booking.pending_cash_amount);
    const balance = Math.max(0, total - paid);
    const open = ['Menunggu pengesahan', 'Diluluskan', 'Disahkan'].includes(booking.status)
        && !booking.licence?.reviewExpired;
    const latest = records ? records[0]?.status : booking.latest_payment_status;
    let state = 'waiting';
    if (balance === 0) state = total > 0 ? 'paid' : 'none';
    else if (pending > 0) state = cash === pending ? 'cash' : 'review';
    else if (!open) state = 'closed';
    else if (booking.licence?.canPay) state = latest === 'Rejected' ? 'rejected' : 'due';
    return { state, total, paid, pending, cash, balance };
}

const paymentStates = {
    due: ['Baki perlu dibayar', 'Payment due'],
    rejected: ['Bayaran perlu disemak', 'Payment needs attention'],
    review: ['Bayaran dalam semakan', 'Payment under review'],
    cash: ['Tunai semasa serahan', 'Cash at handover'],
    paid: ['Bayaran penuh disahkan', 'Paid in full'],
    waiting: ['Bayaran belum dibuka', 'Payment awaiting approval'],
    closed: ['Bayaran ditutup', 'Payment closed'],
    none: ['Tiada bayaran diperlukan', 'No payment required']
};

const paymentAvailable = state => state === 'due' || state === 'rejected';

function bookingTask(booking, payment = paymentSummary(booking)) {
    const review = booking.licence;
    if (review?.reviewExpired) return {
        target: 'manage', label: t('Semak pilihan', 'Review options'),
        progress: t('Tempoh semakan tamat', 'Review window ended'),
        message: t('Pilih tarikh sewaan baharu jika anda masih memerlukan kereta.',
            'Choose new rental dates if you still need a car.')
    };
    const needsCorrection = driver => ['Changes required', 'Rejected', 'Expired'].includes(driver.status);
    if (review?.canReplace && (needsCorrection(review) || review.drivers?.some(needsCorrection) || review.reasonCode === 'missing-driver')) return {
        target: 'drivers', label: t('Semak lesen', 'Review licence'),
        progress: t('Lesen perlu disemak', 'Licence review needed'),
        message: t('Semak lesen pemandu untuk meneruskan tempahan ini.', 'Review the driver’s licence to continue this booking.')
    };
    if (review?.evidenceRequired) return {
        target: 'drivers', label: t('Hantar bukti lesen', 'Upload licence evidence'),
        progress: t('Bukti lesen diminta', 'Licence evidence requested'),
        message: t('Muat naik gambar yang diminta dalam bahagian Lesen pemandu.', 'Upload the requested image in Driver licences.')
    };
    if (paymentAvailable(payment.state)) return {
        target: 'payment',
        label: payment.state === 'rejected' ? t('Semak bayaran', 'Review payment')
            : payment.paid ? t('Bayar baki', 'Pay remaining balance') : t('Pilih kaedah bayaran', 'Choose payment method'),
        message: paymentGuidance(booking, payment)
    };
    return null;
}

function bookingGuidance(booking) {
    const stage = booking.stage;
    if (stage === 'Ready' && !isDelivery(booking)) return t('Hadir pada masa pengambilan dengan lesen setiap pemandu untuk semakan staf.',
        'Arrive at the scheduled pickup time with each driver’s licence ready for staff to check.');
    if (['Ready', 'Delivery'].includes(stage)) return t('Temui staf di alamat penghantaran dan sediakan lesen setiap pemandu untuk semakan.',
        'Meet staff at the delivery address with each driver’s licence ready for staff to check.');
    if (['Active', 'Key handed over'].includes(stage) || (!stage && booking.status === 'Sedang disewa')) {
        return t('Pulangkan kereta dan kunci sebelum waktu pulang.', 'Return the vehicle and keys by the return time.');
    }
    if (['Returned', 'Inspection'].includes(stage)) return t('Tunggu pemeriksaan staf.', 'Staff will inspect the vehicle.');
    if (stage === 'Preparing') return t('Roda sedang menyediakan kenderaan anda.', 'Roda is preparing your vehicle.');
    if (booking.status === 'Menunggu pengesahan') return booking.licence?.status === 'Approved'
        ? t('Permintaan tempahan dihantar. Bayaran tersedia di sini selepas Roda meluluskannya.',
            'Booking request submitted. You can pay here once Roda approves it.')
        : t('Permintaan tempahan dihantar. Roda akan menyemak lesen pemandu sebelum meluluskan tempahan. Semak halaman ini untuk kemas kini.',
            'Booking request submitted. Roda will review the drivers’ licences before approving the booking. Check here for updates.');
    return '';
}

function bookingCardName(booking, car) {
    return booking.carName || car?.name || t('Kereta sewa', 'Rental car');
}

function rentalProgress(parent, booking, task) {
    const stage = progressStage(booking);
    const delivery = isDelivery(booking);
    const milestones = [
        [t('Tempah', 'Booking'), ['Submitted', 'Approved', 'Confirmed', 'Preparing']],
        [t('Serahan', 'Handover'), ['Ready', 'Delivery']],
        [t('Sewaan', 'On rent'), ['Key handed over', 'Active']],
        [t('Pulang', 'Return'), ['Returned', 'Inspection']],
        [t('Selesai', 'Complete'), ['Completed']]
    ];
    const current = milestones.findIndex(([, stages]) => stages.includes(stage));
    if (current < 0) return;
    const tracker = node('section', undefined, parent, 'booking-progress');
    if (task) tracker.dataset.attention = '';
    const header = node('div', undefined, tracker, 'booking-progress-header');
    const title = window.rodaCustomerIcon(node('h4', t('Kemajuan sewaan', 'Rental progress'), header), 'pin');
    title.id = 'booking-progress-' + booking.id;
    tracker.setAttribute('aria-labelledby', title.id);
    const currentLabel = stage === 'Submitted' ? t('Menunggu kelulusan', 'Awaiting approval')
        : stage === 'Ready' && delivery ? t('Sedia untuk dihantar', 'Ready for delivery') : progressLabel(stage);
    const now = node('p', task?.progress || currentLabel, header, 'booking-progress-now');
    now.id = title.id + '-status';
    const list = node('ol', undefined, tracker, 'booking-progress-steps');
    list.setAttribute('role', 'list');
    list.setAttribute('aria-describedby', now.id);
    for (const [index, [name]] of milestones.entries()) {
        const step = node('li', undefined, list);
        if (index < current) step.dataset.complete = '';
        if (index === current) step.setAttribute('aria-current', 'step');
        const marker = index < current ? '✓' : index === current && task ? '!' : undefined;
        node('span', marker, step, 'booking-progress-marker').setAttribute('aria-hidden', 'true');
        node('span', name, step);
        if (index < current) node('span', t(', selesai', ', completed'), step, 'booking-visually-hidden');
    }
    if (task) return;
    if (current === 1 || current === 2) {
        const isReturn = current === 2;
        const date = isReturn ? booking.end : booking.start;
        const time = isReturn ? booking.return_time : booking.pickup_time;
        if (!Number.isFinite(Date.parse(date + 'T00:00:00Z'))) return;
        const next = node('dl', undefined, tracker, 'booking-progress-next');
        node('dt', isReturn ? t('Pulangkan sebelum', 'Return by') :
            delivery ? t('Penghantaran', 'Delivery') : t('Ambil kereta', 'Pickup'), next);
        const when = node('time', calendar.format(date) + (time ? ' · ' + time.slice(0, 5) : ''), node('dd', undefined, next));
        when.dateTime = date + (time ? 'T' + time.slice(0, 5) + '+08:00' : '');
    } else {
        const guidance = bookingGuidance(booking) || t('Roda akan mengemas kini status serahan di sini.', 'Roda will update the handover status here.');
        node('p', guidance, tracker, 'booking-progress-next');
    }
}

function bookingCard(parent, { booking, task }, { number, featured = false, history = false, carFor, modelPhotos }) {
    const car = carFor(booking);
    const name = bookingCardName(booking, car);
    const item = node('li', undefined, parent, 'booking-item');
    item.dataset.bookingId = booking.id;
    item.dataset.rank = number === 1 ? 'first' : number <= 3 ? 'next' : 'later';
    if (featured) item.classList.add('booking-feature');
    const tripTask = task?.target === 'payment' ? null : task;
    const track = !history && (Boolean(tripTask) || featured || progressStage(booking) === 'Submitted');
    const overview = featured ? node('div', undefined, item, 'booking-feature-overview') : item;
    const content = node('div', undefined, overview, 'booking-card-content');
    const identity = node('div', undefined, content, 'booking-card-identity');
    const frame = node('div', undefined, featured ? overview : identity, 'booking-card-photo-frame');
    if (featured) overview.prepend(frame);
    const photo = node('img', undefined, frame, 'booking-card-photo');
    photo.alt = '';
    photo.width = 480;
    photo.height = 270;
    photo.loading = featured ? 'eager' : 'lazy';
    photo.decoding = 'async';
    photo.addEventListener('error', () => { photo.src = 'vehicle-placeholder.svg'; }, { once: true });
    photo.src = car?.image || (Object.hasOwn(modelPhotos, name) ? modelPhotos[name] : 'vehicle-placeholder.svg');
    const nameBlock = node('div', undefined, identity, 'booking-card-name');
    const badge = node('span', undefined, nameBlock, 'booking-number');
    const mark = node('span', undefined, badge);
    mark.setAttribute('aria-hidden', 'true');
    node('span', '#', mark, 'booking-number-prefix');
    mark.append(String(number));
    node('span', t('Tempahan ', 'Booking ') + number, badge, 'booking-visually-hidden');
    const heading = node('h3', name, nameBlock, 'booking-car');
    heading.id = 'booking-car-' + booking.id;
    node('p', booking.reference, nameBlock, 'booking-reference');
    if (!track || (task && task.target !== 'manage')) bookingStatus(identity, booking);
    const facts = node('div', undefined, content, 'booking-card-facts');
    node('p', bookingDateRange(booking), facts, 'booking-card-dates');
    if (!history && booking.location) node('p', booking.location, facts, 'booking-card-location');
    const payment = paymentSummary(booking);
    if (!history || payment.state === 'paid') {
        const chip = node('p', undefined, facts, 'booking-card-payment');
        chip.dataset.paymentState = payment.state;
        const amount = paymentAvailable(payment.state) ? payment.balance
            : payment.state === 'cash' || payment.state === 'review' ? payment.pending : 0;
        node('span', t(...paymentStates[payment.state]), chip);
        if (amount) node('strong', money(amount / 100), chip);
    }
    const message = task?.message || (featured && !track ? bookingGuidance(booking) : '');
    if (message) node('p', message, content, 'booking-card-note');
    const action = node('div', undefined, content, 'booking-card-action');
    const button = btn(action, task?.label || t('Lihat butiran', 'View details'), () => {
        openBookingDetails(booking.id, { trigger: button, section: task?.target, heading: name, reference: booking.reference });
    });
    button.classList.add('booking-view-details');
    if (task || featured) button.classList.replace('secondary-button', 'primary-button');
    button.id = 'booking-open-' + booking.id;
    button.setAttribute('aria-describedby', heading.id);
    if (task && task.target !== 'payment') button.dataset.bookingReview = '';
    button.setAttribute('aria-expanded', 'false');
    const arrow = node('span', '↓', button);
    arrow.setAttribute('aria-hidden', 'true');
    if (track) rentalProgress(overview, booking, tripTask);
}

function renderBookingGroup(parent, key, title, entries, options, featured, nextNumber) {
    if (!entries.length) return nextNumber;
    const group = node('section', undefined, parent, 'booking-group');
    group.classList.add('booking-group-' + key);
    const heading = window.rodaCustomerIcon(node('h2', title, group), { active: 'vehicle', attention: 'review', current: 'calendar' }[key]);
    heading.id = 'booking-' + key + '-heading';
    group.setAttribute('aria-labelledby', heading.id);
    const list = node('ul', undefined, group, 'booking-card-list');
    for (const [index, entry] of entries.entries()) {
        bookingCard(list, entry, { ...options, number: nextNumber + index, featured: featured && index === 0 });
    }
    return nextNumber + entries.length;
}

function compareBookingOrder(a, b) {
    return (b.createdAt || '').localeCompare(a.createdAt || '') || String(a.id).localeCompare(String(b.id));
}

function restoreBookingFocus(buttonId, preventScroll = true) {
    const button = $(buttonId);
    const closedHistory = button?.closest('details:not([open])');
    const target = closedHistory?.querySelector('summary') || button || $('booking-page-title');
    target.focus({ preventScroll });
}

window.rodaRenderBookingCards = (bookings, options) => {
    const reviewBox = bookingReview?.box;
    const focusInReview = reviewBox?.contains(document.activeElement) ? document.activeElement : null;
    const focused = focusInReview ? null : document.activeElement.closest('#booking-list button, #booking-list summary');
    if (reviewBox && bookingList.contains(reviewBox)) bookingWorkspace.append(reviewBox);
    const historyOpen = $('booking-history')?.open;
    const browse = $('booking-browse');
    browse.hidden = !bookings?.length;
    bookingList.replaceChildren();
    if (!bookings) return;
    if (!bookings.length) {
        const empty = node('div', undefined, bookingList, 'no-bookings');
        window.rodaCustomerIcon(node('h2', t('Belum ada tempahan', 'No bookings yet'), empty), 'calendar');
        node('p', t('Pilih kereta dan tarikh sewaan untuk mula.', 'Choose a car and rental dates to get started.'), empty);
        const action = btn(empty, t('Lihat kereta', 'Browse cars'), options.browse);
        action.className = 'primary-button';
        action.id = 'booking-empty-browse';
    } else {
        const active = [];
        const history = [];
        for (const booking of bookings) {
            if (closedStatuses.includes(booking.status)) history.push(booking);
            else active.push(booking);
        }
        active.sort((a, b) => a.start.localeCompare(b.start) || compareBookingOrder(a, b));
        const rentals = [];
        const current = [];
        const attention = [];
        for (const booking of active) {
            const task = bookingTask(booking);
            (onTrip(booking) ? rentals : task ? attention : current).push({ booking, task });
        }
        rentals.sort((a, b) => a.booking.end.localeCompare(b.booking.end) || compareBookingOrder(a.booking, b.booking));
        let nextNumber = renderBookingGroup(bookingList, 'active', t('Sewaan semasa', 'Active rentals'), rentals, options, true, 1);
        nextNumber = renderBookingGroup(bookingList, 'attention', t('Perlu tindakan', 'Needs attention'), attention, options, !rentals.length, nextNumber);
        nextNumber = renderBookingGroup(bookingList, 'current', t('Semasa dan akan datang', 'Current and upcoming'), current, options, !rentals.length && !attention.length, nextNumber);
        if (history.length) {
            history.sort((a, b) => b.start.localeCompare(a.start) || compareBookingOrder(a, b));
            const disclosure = node('details', undefined, bookingList, 'booking-history');
            disclosure.id = 'booking-history';
            disclosure.open = !active.length || Boolean(historyOpen);
            disclosure.addEventListener('toggle', () => {
                if (!disclosure.open && disclosure.contains(bookingReview?.box)) closeBookingReview(false, true);
            });
            const summary = node('summary', undefined, disclosure);
            summary.id = 'booking-history-summary';
            window.rodaCustomerIcon(node('span', t('Sejarah tempahan', 'Booking history'), summary), 'history');
            const count = node('span', String(history.length), summary, 'booking-history-count');
            count.setAttribute('aria-label', t('Bilangan rekod: ', 'Records: ') + history.length);
            const list = node('ul', undefined, disclosure, 'booking-history-list');
            for (const [index, booking] of history.entries()) {
                bookingCard(list, { booking }, { ...options, number: nextNumber + index, history: true });
            }
        }
    }
    if (bookingReview) placeBookingReview(focusInReview);
    if (focused) restoreBookingFocus(focused.id);
};
function receiptDownload(parent, payment) {
    if (!window.rodaBookingPayment.hasReceipt(payment)) return;
    const button = btn(parent, t('Muat turun bukti bayaran', 'Download payment proof'), async () => {
        button.disabled = true;
        try {
            await window.rodaBookingPayment.downloadReceipt(payment);
        } catch (error) {
            message.textContent = window.rodaApiMessage(error, t('Bukti bayaran tidak dapat dimuat turun.', 'Could not download the payment proof.'));
        } finally {
            button.disabled = false;
        }
    });
    if (payment.reference) {
        button.setAttribute('aria-label', t('Muat turun bukti bayaran ', 'Download payment proof ') + payment.reference);
    }
    const message = node('p', '', parent);
    message.setAttribute('role', 'status');
}

function paymentGuidance(booking, summary) {
    switch (summary.state) {
        case 'due':
            return summary.paid ? t('Bayar baki sebelum mengambil kereta.', 'Settle the remaining balance before you collect the car.')
                : t('Pilih kaedah bayaran untuk tempahan ini.', 'Choose how you want to pay for this booking.');
        case 'rejected':
            return t('Jika anda sudah membuat pindahan, semak bukti dan hantar resit yang betul dengan rujukan asal.',
                'If you already made the transfer, upload the correct receipt using the original reference.');
        case 'review':
            return t('Roda sedang menyemak bayaran yang dihantar. Tunggu keputusan sebelum membuat bayaran lagi.',
                'Roda is checking your submitted payment. Wait for the review before making another payment.');
        case 'cash':
            return t('Bayar apabila menerima kereta. Staf akan mengesahkan jumlah yang diterima.',
                'Pay when you receive the car. Staff will confirm the amount received.');
        case 'waiting':
            return booking.licence?.status === 'Approved'
                ? t('Bayaran tersedia selepas tempahan diluluskan.', 'Payment opens once your booking is approved.')
                : t('Bayaran tersedia selepas semakan lesen dan kelulusan tempahan.', 'Payment opens after driver licence review and booking approval.');
        default:
            return '';
    }
}

function setBookingSectionOpen(section, open) {
    section.querySelector('.booking-section-toggle').setAttribute('aria-expanded', String(open));
    section.querySelector('.booking-section-body').hidden = !open;
}

function bookingDetailSection(parent, { key, title, context, amount, classes, priority, keepOpen }) {
    const section = node('section', undefined, parent, 'booking-drawer-section ' + classes);
    section.dataset.detailSection = key;
    if (priority) section.dataset.nextAction = '';
    const header = node('div', undefined, section, 'booking-section-header');
    const heading = node('h3', undefined, header);
    const toggle = node('button', undefined, heading, 'booking-section-toggle');
    toggle.type = 'button';
    const icon = { payment: 'payment', drivers: 'licence', activity: 'history', manage: 'settings' }[key];
    const titleNode = window.rodaCustomerIcon(node('span', title, toggle, 'booking-section-title'), icon);
    titleNode.id = 'booking-' + key + '-title';
    section.setAttribute('aria-labelledby', titleNode.id);
    toggle.setAttribute('aria-labelledby', titleNode.id);
    if (context || amount) {
        const meta = node('span', undefined, toggle, 'booking-section-meta');
        meta.id = 'booking-' + key + '-context';
        toggle.setAttribute('aria-describedby', meta.id);
        if (context) node('span', context, meta, 'booking-section-context');
        if (amount) node('strong', amount, meta, 'booking-section-amount');
    }
    const body = node('div', undefined, section, 'booking-section-body');
    body.id = 'booking-' + key + '-body';
    toggle.setAttribute('aria-controls', body.id);
    const choices = bookingReview.openSections;
    setBookingSectionOpen(section, choices.get(key) ?? Boolean(priority || keepOpen));
    toggle.addEventListener('click', () => {
        const open = body.hidden;
        choices.set(key, open);
        if (!open && key === 'drivers') window.rodaLicence.dismissInline(body);
        setBookingSectionOpen(section, open);
    });
    return { section, body };
}

function renderBookingPayment(stack, booking, payments, summary, disclose, fact, refresh, editor, priority) {
    const { state, total, paid, cash, pending, balance } = summary;
    const content = stack.parentElement;
    const breakdown = {
        due: [t('Baki tertunggak', 'Outstanding balance'), balance],
        rejected: [t('Baki tertunggak', 'Outstanding balance'), balance],
        review: [t('Amaun dalam semakan', 'Amount under review'), pending],
        cash: [t('Dibayar semasa serahan', 'Due at handover'), cash],
        paid: [t('Jumlah disahkan', 'Verified amount'), paid]
    };
    const [label, amount] = breakdown[state] || [t('Jumlah sewaan', 'Rental total'), total];
    const { section, body } = bookingDetailSection(stack, {
        key: 'payment', title: t('Bayaran', 'Payment'), context: t(...paymentStates[state]), classes: 'booking-payment',
        amount: amount > 0 ? money(amount / 100) : '', priority, keepOpen: Boolean(editor || bookingReview.paymentNotice)
    });
    section.dataset.paymentState = state;
    const highlight = node('div', undefined, body, 'booking-payment-highlight');
    node('span', label, highlight);
    node('strong', money(amount / 100), highlight);
    const showBreakdown = Boolean(pending || (paid && state !== 'paid'));
    if (showBreakdown) {
        if (total > 0 && (paid || pending)) {
            const bar = node('div', undefined, body, 'booking-payment-progress');
            bar.setAttribute('aria-hidden', 'true');
            node('span', undefined, bar, 'booking-payment-progress-paid').style.width = Math.min(100, paid / total * 100) + '%';
            node('span', undefined, bar, 'booking-payment-progress-pending').style.width = Math.min(100, pending / total * 100) + '%';
        }
        const totals = node('dl', undefined, body, 'booking-payment-breakdown');
        fact(totals, t('Jumlah sewaan', 'Rental total'), money(total / 100));
        fact(totals, t('Disahkan', 'Verified'), money(paid / 100));
        if (paid && pending) fact(totals, t('Baki tertunggak', 'Outstanding balance'), money(balance / 100));
        if (pending && pending < balance) {
            fact(totals, t('Baki selepas pengesahan', 'Left after confirmation'), money((balance - pending) / 100));
        }
    }
    const guidance = paymentGuidance(booking, summary);
    if (guidance) node('p', guidance, body, 'booking-drawer-guidance');
    if (bookingReview.paymentNotice) {
        node('p', t(...bookingReview.paymentNotice), body, 'booking-payment-notice').setAttribute('role', 'status');
    }
    if (paymentAvailable(state)) {
        const actions = node('div', undefined, body, 'booking-payment-action');
        actions.hidden = Boolean(editor);
        const pay = btn(actions, state === 'rejected' ? t('Semak dan hantar semula', 'Review and resubmit')
            : t('Pilih kaedah bayaran', 'Choose payment method'), () => {
            actions.hidden = true;
            window.rodaBookingPayment.openPaymentEditor(body, {
                booking, rejected: payments.find(item => item.status === 'Rejected'),
                onRefresh: notice => {
                    content.querySelector('.booking-payment-editor')?.remove();
                    refresh('payment', notice);
                },
                onClose: () => {
                    const controls = content.querySelector('.booking-payment-action');
                    if (controls) {
                        controls.hidden = false;
                        controls.querySelector('button').focus();
                    } else {
                        focusBookingSection(content, 'payment');
                    }
                }
            });
        });
        pay.className = 'primary-button';
    } else if (['waiting', 'review', 'cash'].includes(state)) {
        const actions = node('div', undefined, body, 'booking-payment-action');
        const refreshButton = btn(actions, t('Muat semula status', 'Refresh status'), async () => {
            refreshButton.disabled = true;
            await refresh('payment');
            refreshButton.disabled = false;
        });
    }
    if (editor) body.append(editor);

    if (payments.length) {
        const history = disclose(body, 'payment', t('Rekod bayaran dan bukti', 'Payment records and proof'), 'booking-drawer-disclosure');
        const states = {
            Pending: ['Dalam semakan', 'Under review'],
            Approved: ['Disahkan', 'Verified'],
            Rejected: ['Ditolak', 'Rejected']
        };
        for (const item of payments) {
            const record = node('div', undefined, history, 'booking-payment-record');
            const info = node('div', undefined, record, 'booking-payment-record-info');
            const method = window.rodaBookingPayment.methodName(item.method);
            node('strong', method + ' · ' + money(item.amount), info);
            const recordStatus = item.status === 'Pending' && item.method === 'Cash'
                ? paymentStates.cash : states[item.status];
            node('span', recordStatus ? t(...recordStatus) : item.status, info);
            if (item.reference && item.method !== 'Cash') {
                node('span', t('Rujukan ', 'Reference ') + item.reference, info, 'booking-payment-reference');
            }
            receiptDownload(record, item);
        }
    }
}

function renderBookingDetails(box, content, booking, data) {
    box.querySelector('.booking-detail-heading').textContent = booking.carName || booking.car_id;
    box.querySelector('.booking-drawer-reference').textContent = booking.reference_code;
    const badge = box.querySelector('.booking-drawer-status');
    badge.replaceChildren();
    bookingStatus(badge, booking);
    const openDisclosures = new Set([...content.querySelectorAll('details[open][data-booking-disclosure]')]
        .map(disclosure => disclosure.dataset.bookingDisclosure));
    const editor = content.querySelector('.booking-payment-editor');
    if (content.querySelector('.licence-inline-editor')) bookingReview.openSections.set('drivers', true);
    const restoreLicenceEditor = window.rodaLicence.preserveInline(content);
    content.replaceChildren();
    function disclose(parent, key, title, classes) {
        const details = node('details', undefined, parent, classes);
        details.dataset.bookingDisclosure = key;
        details.open = openDisclosures.has(key);
        const icon = { payment: 'receipt', progress: 'pin', events: 'history' }[key];
        window.rodaCustomerIcon(node('summary', title, details), icon);
        return details;
    }
    const payments = data.payments.filter(item => String(item.booking_id) === String(booking.id))
        .sort((first, second) => Number(second.id) - Number(first.id));
    const payment = paymentSummary(booking, payments);
    const stage = progressStage(booking);
    const closed = ['Ditolak', 'Dibatalkan'].includes(booking.status);
    const delivery = isDelivery(booking);
    const summary = node('section', undefined, content, 'booking-drawer-summary');
    summary.dataset.detailSection = 'overview';
    const tripHeading = window.rodaCustomerIcon(node('h3', t('Jadual perjalanan', 'Trip schedule'), summary), 'calendar');
    tripHeading.id = 'booking-trip-title';
    summary.setAttribute('aria-labelledby', tripHeading.id);
    const reviewExpired = Boolean(booking.licence?.reviewExpired);
    const task = bookingTask(booking, payment);
    const dates = node('dl', undefined, summary, 'booking-drawer-facts');
    function fact(list, name, value) {
        const group = node('div', undefined, list);
        node('dt', name, group);
        return node('dd', value, group);
    }
    const schedule = [
        [delivery ? t('Penghantaran', 'Delivery') : t('Ambil', 'Pickup'), booking.start_date, booking.pickup_time, delivery ? 'delivery' : 'pickup'],
        [t('Pulang', 'Return'), booking.end_date, booking.return_time, 'return'],
    ];
    for (const [name, date, time, icon] of schedule) {
        const value = fact(dates, name);
        window.rodaCustomerIcon(value.previousElementSibling, icon);
        value.className = 'booking-schedule-value';
        const clock = (time || '10:00').slice(0, 5);
        const when = node('time', undefined, value);
        when.dateTime = date + 'T' + clock + '+08:00';
        node('strong', calendar.format(date), when);
        node('span', window.rodaBookingTimeline.formatTime(clock), when);
    }
    const location = delivery ? booking.delivery_address || booking.location : booking.location;
    if (location) {
        const value = fact(dates, delivery ? t('Alamat penghantaran', 'Delivery address') : t('Lokasi pengambilan', 'Pickup location'), location);
        value.parentElement.classList.add('booking-schedule-location');
        window.rodaCustomerIcon(value.previousElementSibling, 'pin');
    }
    const guidance = closed || reviewExpired ? '' : task ? task.message : bookingGuidance(booking);
    if (guidance) node('p', guidance, summary, 'booking-drawer-guidance');
    if (booking.note) node('p', booking.note, summary, 'booking-drawer-note');
    const refreshDetails = async (focus, notice) => {
        if (!bookingDetailsAreVisible(box) || box.dataset.loading) return;
        bookingReview.paymentNotice = notice;
        window.rodaRefreshBookings(true);
        await loadBookingDetails(box, content, booking.id, focus);
    };
    if (booking.status === 'Menunggu pengesahan' && !task) {
        const actions = node('div', undefined, summary, 'booking-review-actions');
        const check = btn(actions, t('Semak kemas kini', 'Check for updates'), async () => {
            check.disabled = true;
            await refreshDetails('overview');
            check.disabled = false;
        });
    }
    const stack = node('div', undefined, content, 'booking-drawer-stack');
    renderBookingPayment(stack, booking, payments, payment, disclose, fact, refreshDetails, editor, task?.target === 'payment');
    if (booking.licence && (!closed || booking.licence.drivers?.length)) {
        const review = booking.licence;
        const licenceStatus = window.rodaLicence.statusLabel(review.drivers?.[0], {
            status: review.reasonCode === 'missing-driver' ? 'missing' : review.status,
            reasonCode: review.reasonCode, end: booking.end_date
        });
        const { section: drivers, body } = bookingDetailSection(stack, {
            key: 'drivers', title: t('Lesen pemandu', 'Driver licences'), classes: 'booking-drawer-drivers',
            context: task?.target === 'drivers' ? task.progress : licenceStatus,
            priority: task?.target === 'drivers'
        });
        const cards = node('div', undefined, body, 'booking-licence-cards');
        window.rodaLicence.bookingLicence(cards, booking, data, {
            refresh: () => refreshDetails(), prioritiseActions: task?.target === 'drivers'
        });
        for (const record of cards.querySelectorAll('[data-booking-disclosure]')) {
            record.open = openDisclosures.has(record.dataset.bookingDisclosure);
        }
    }

    const events = (data.events || []).filter(item => String(item.booking_id) === String(booking.id));
    if (!closed || events.length) {
        const { body: activity } = bookingDetailSection(stack, {
            key: 'activity', title: t('Aktiviti tempahan', 'Booking activity'), classes: 'booking-drawer-activity'
        });
        if (!closed) {
            const progress = disclose(activity, 'progress', t('Peringkat sewaan', 'Rental milestones'), 'booking-drawer-disclosure');
            const timeline = node('ol', undefined, progress, 'booking-drawer-timeline');
            const stagesForTrip = ['Submitted', 'Approved', 'Confirmed', ...stages.map(item => item === 'Ready' && delivery ? 'Delivery' : item)];
            const current = stagesForTrip.indexOf(stage === 'Ready' && delivery ? 'Delivery' : stage);
            for (const [index, item] of stagesForTrip.entries()) {
                const step = node('li', undefined, timeline);
                node('span', index < current ? '✓' : index === current ? '●' : '○', step).setAttribute('aria-hidden', 'true');
                node('span', progressLabel(item), step);
                if (index === current) step.setAttribute('aria-current', 'step');
            }
        }
        if (events.length) {
            const details = disclose(activity, 'events', t('Sejarah status', 'Status history'), 'booking-drawer-disclosure');
            const list = node('ul', undefined, details, 'booking-activity-list');
            for (const event of [...events].reverse()) {
                const record = node('li', undefined, list, 'booking-drawer-record');
                node('strong', rentalEventLabel(event.stage), record);
                if (event.created_at) node('span', rentalEventTimestamp(event.created_at), record);
                if (event.note) node('p', event.note, record);
            }
        }
    }

    if (booking.status === 'Menunggu pengesahan') {
        const { body: manage } = bookingDetailSection(stack, {
            key: 'manage', title: t('Urus tempahan', 'Manage booking'), classes: 'booking-drawer-manage', priority: reviewExpired
        });
        if (reviewExpired) {
            node('p', task.message, manage, 'booking-drawer-guidance');
        }
        const actions = node('div', undefined, manage, 'booking-review-actions');
        if (reviewExpired) {
            const browse = node('a', t('Pilih tarikh baharu', 'Choose new dates'), actions, 'primary-button');
            browse.href = '#cars';
            browse.addEventListener('click', event => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                window.rodaRebook(String(booking.car_id));
            });
        }
        if (payments.some(item => ['Approved', 'Pending'].includes(item.status))) {
            node('p', t('Hubungi staf untuk membatalkan tempahan ini.', 'Contact staff to cancel this booking.'), manage, 'booking-drawer-guidance');
        } else {
            const message = node('p', '', manage, 'booking-action-message');
            message.setAttribute('role', 'status');
            const cancel = btn(actions, t('Batalkan tempahan', 'Cancel booking'), async () => {
                message.textContent = '';
                box.dataset.cancelling = 'true';
                try {
                    const cancelled = await window.rodaCancelBooking({ id: booking.id, reference: booking.reference_code }, cancel,
                        error => { message.textContent = error; });
                    if (cancelled && bookingDetailsAreVisible(box)) {
                        cancel.disabled = true;
                        await loadBookingDetails(box, content, booking.id, 'overview');
                    }
                } finally {
                    delete box.dataset.cancelling;
                }
            });
            cancel.className = 'danger-button';
            cancel.dataset.cancelBooking = booking.id;
        }
        if (!actions.children.length) actions.remove();
    }

    const priority = stack.querySelector('[data-next-action]');
    if (priority) stack.prepend(priority);
    restoreLicenceEditor();
}

function bookingDetailsAreVisible(box) {
    return box.isConnected && box === bookingReview?.box;
}

function focusBookingSection(content, key, open = true) {
    if (key === 'events') {
        const events = content.querySelector('details[data-booking-disclosure="events"]');
        if (events) {
            bookingReview.openSections.set('activity', true);
            setBookingSectionOpen(events.closest('[data-detail-section]'), true);
            events.open = true;
            const summary = events.firstElementChild;
            summary.focus({ preventScroll: true });
            summary.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            return;
        }
    }
    const section = content.querySelector('[data-detail-section="' + key + '"]');
    const toggle = section?.querySelector('.booking-section-toggle');
    if (toggle && open) {
        bookingReview.openSections.set(key, true);
        setBookingSectionOpen(section, true);
    }
    const target = toggle || content.querySelector('#booking-trip-title');
    if (!target) return;
    if (!toggle) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

async function loadBookingDetails(box, content, id, section) {
    if (!bookingDetailsAreVisible(box) || box.dataset.loading) return;
    box.dataset.loading = 'true';
    const message = box.querySelector('.booking-drawer-message');
    if (!bookingReview.record) message.textContent = t('Memuatkan butiran tempahan…', 'Loading booking details…');
    content.setAttribute('aria-busy', 'true');
    try {
        const data = await window.rodaApi('module-data', { bookingId: id });
        if (!bookingDetailsAreVisible(box)) return;
        const booking = data.bookings.find(item => String(item.id) === String(id));
        if (!booking) throw new Error(t('Tempahan ini tidak tersedia.', 'This booking is unavailable.'));
        const focused = document.activeElement;
        const focusedSection = focused.closest('[data-detail-section]')?.dataset.detailSection;
        const restoreFocus = content.contains(focused);
        renderBookingDetails(box, content, booking, data);
        bookingReview.record = { booking, data };
        message.textContent = '';
        const licenceTrigger = focused.hasAttribute('data-licence-edit') && $(focused.id);
        if (!section && licenceTrigger) licenceTrigger.focus({ preventScroll: true });
        else if (section || (restoreFocus && !focused.closest('.licence-inline-editor')?.isConnected)) {
            focusBookingSection(content, section || focusedSection, Boolean(section) || !focused.matches('.booking-section-toggle'));
        }
    } catch (error) {
        if (!bookingDetailsAreVisible(box)) return;
        message.textContent = window.rodaApiMessage(error, t('Butiran tempahan tidak dapat dimuatkan.', 'Could not load booking details.'));
        if (content.querySelector('.licence-inline-editor')) {
            btn(message, t('Cuba lagi', 'Try again'), () => loadBookingDetails(box, content, id, section));
            return;
        }
        bookingReview.record = null;
        const restoreFocus = content.contains(document.activeElement);
        content.replaceChildren();
        const retry = btn(content, t('Cuba lagi', 'Try again'), () => loadBookingDetails(box, content, id, section));
        if (restoreFocus) retry.focus();
    } finally {
        content.setAttribute('aria-busy', 'false');
        delete box.dataset.loading;
    }
}

function createBookingDetailLayout(box, id, heading, reference = '') {
    box.setAttribute('data-booking-localized', '');
    box.setAttribute('aria-labelledby', 'booking-review-title');
    box.dataset.booking = id;
    const header = node('header', undefined, box, 'booking-drawer-header');
    const name = node('div', undefined, header);
    const title = node('h2', heading || t('Butiran tempahan', 'Booking details'), name, 'booking-detail-heading');
    title.id = 'booking-review-title';
    title.tabIndex = -1;
    const meta = node('div', undefined, name, 'booking-drawer-meta');
    node('p', reference, meta, 'booking-drawer-reference');
    node('div', undefined, meta, 'booking-drawer-status');
    const close = btn(header, t('Tutup', 'Close'), () => closeBookingReview(true));
    close.classList.add('booking-drawer-close');
    const body = node('div', undefined, box, 'booking-drawer-scroll');
    node('p', '', body, 'booking-drawer-message').setAttribute('role', 'status');
    const content = node('div', undefined, body, 'booking-drawer-content');
    return { title, close, content };
}

function placeBookingReview(previousFocus) {
    const { box, triggerId } = bookingReview;
    const trigger = $(triggerId);
    const card = trigger?.closest('.booking-item');
    if (trigger) {
        trigger.setAttribute('aria-expanded', 'true');
        trigger.setAttribute('aria-controls', box.id);
    }
    if (card) card.dataset.reviewing = '';
    const history = card?.closest('details');
    if (history) history.open = true;
    const parent = card || bookingWorkspace;
    const focus = previousFocus || (box.contains(document.activeElement) ? document.activeElement : null);
    if (box.parentElement !== parent) {
        if (card) parent.insertBefore(box, parent.querySelector(':scope > .booking-progress'));
        else parent.prepend(box);
    }
    if (focus?.isConnected) {
        focus.focus({ preventScroll: true });
        if (card && previousFocus) focus.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
}

function closeBookingReview(restoreFocus, updateUrl = restoreFocus) {
    if (!bookingReview) return;
    const { box, triggerId } = bookingReview;
    window.rodaLicence.dismissInline(box);
    bookingReview = null;
    const trigger = $(triggerId);
    if (trigger) {
        trigger.setAttribute('aria-expanded', 'false');
        trigger.removeAttribute('aria-controls');
    }
    trigger?.closest('.booking-item')?.removeAttribute('data-reviewing');
    box.remove();
    if (updateUrl && location.hash === '#booking=' + encodeURIComponent(box.dataset.booking)) {
        history.replaceState(history.state, '', '#bookings');
    }
    if (restoreFocus) restoreBookingFocus(triggerId, false);
}

function openBookingDetails(id, { trigger, section, heading, reference } = {}) {
    id = String(id);
    if (bookingReview?.box.dataset.booking === id) {
        if (trigger) closeBookingReview(true);
        else if (section) {
            bookingReview.requestedSection = section;
            if (bookingReview.record) focusBookingSection(bookingReview.content, section);
            else bookingReview.title.focus({ preventScroll: true });
        }
        return;
    }
    closeBookingReview(false);
    if (trigger) history.replaceState(history.state, '', '#booking=' + encodeURIComponent(id));
    const box = node('section', undefined, null, 'booking-inline-details');
    box.id = 'booking-review-details';
    const layout = createBookingDetailLayout(box, id, heading, reference);
    box.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        closeBookingReview(true);
    });
    bookingReview = { box, ...layout, triggerId: 'booking-open-' + id, requestedSection: section, openSections: new Map() };
    placeBookingReview();
    layout.title.focus({ preventScroll: true });
    layout.title.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const openingScroll = window.scrollY;
    loadBookingDetails(box, layout.content, id).then(() => {
        if (bookingReview?.box !== box || document.activeElement !== layout.title ||
            Math.abs(window.scrollY - openingScroll) > 2) return;
        const requested = bookingReview.requestedSection;
        if (requested && requested !== 'overview' && layout.content.querySelector('#booking-trip-title')) {
            focusBookingSection(layout.content, requested);
        }
    });
}

document.addEventListener('change', event => {
    if (event.target.id !== 'language-toggle') return;
    queueMicrotask(() => {
        if (!bookingReview) return;
        const { box, close, content, record, title } = bookingReview;
        close.textContent = t('Tutup', 'Close');
        if (!record || box.dataset.loading || box.dataset.cancelling) return;
        const focus = document.activeElement;
        const focusInContent = content.contains(focus);
        const focusedSection = focus.closest('[data-detail-section]')?.dataset.detailSection;
        renderBookingDetails(box, content, record.booking, record.data);
        content.querySelector('.booking-payment-editor')?.dispatchEvent(new Event('roda:translate'));
        const licenceTrigger = focus.hasAttribute('data-licence-edit') && $(focus.id);
        if (focusInContent && licenceTrigger) licenceTrigger.focus({ preventScroll: true });
        else if (focusInContent && !focus.isConnected && focusedSection) focusBookingSection(content, focusedSection, false);
        else if (focusInContent) (focus.isConnected ? focus : title).focus({ preventScroll: true });
    });
});

window.rodaOpenBookingDetails = openBookingDetails;
window.rodaCloseBookingDetails = () => closeBookingReview(false);
window.rodaSyncBookingDetails = (previous, latest) => {
    if (!bookingReview?.record) return;
    const { box, content } = bookingReview;
    if (box.dataset.loading || content.querySelector('.booking-payment-editor')) return;
    const id = box.dataset.booking;
    const forReview = items => items.find(booking => String(booking.id) === id);
    if (JSON.stringify(forReview(previous)) !== JSON.stringify(forReview(latest))) {
        bookingReview.paymentNotice = undefined;
        loadBookingDetails(box, content, id);
    }
};
window.addEventListener('roda:logout', window.rodaCloseBookingDetails);

window.addEventListener('roda:licence-updated', () => window.rodaRefreshBookings(true));
window.addEventListener('roda:licence-evidence-updated', () => {
    if (bookingReview?.content.querySelector('.licence-evidence')) bookingReview.openSections.set('drivers', true);
    window.rodaRefreshBookings(true);
});
const alertControl = $('booking-alert-control');
const alertTrigger = $('booking-alert-trigger');
const alerts = $('booking-alerts');
const alertBody = $('booking-alert-body');
const alertTitle = $('booking-alert-title');
const alertCount = $('booking-alert-count');
let alertBookings = null;
let rentalUpdates = [];
let alertError = null;
let alertSnapshot;
let readUpdates = new Set();
const readUpdatesKey = () => 'roda-read-booking-updates:' + window.rodaCurrentUser?.id;

function storedReadUpdates() {
    try {
        const stored = JSON.parse(localStorage.getItem(readUpdatesKey()));
        if (Array.isArray(stored)) return stored.map(String);
    } catch { /* Keep the panel usable with browser storage disabled. */ }
    return [];
}

function markUpdatesRead(updates) {
    const read = new Set([...storedReadUpdates(), ...readUpdates, ...updates.map(event => String(event.id))]);
    readUpdates = new Set(rentalUpdates.map(event => String(event.id)).filter(id => read.has(id)));
    try { localStorage.setItem(readUpdatesKey(), JSON.stringify([...readUpdates])); }
    catch { /* Read state still applies for this session. */ }
}

function bookingAlert(list, booking, { key, section, title, detail, note, unread = false, update }) {
    const item = node('li', undefined, list);
    const link = node('a', undefined, item, 'booking-alert-item');
    link.href = '#booking=' + encodeURIComponent(booking.id);
    link.dataset.alertKey = key;
    if (unread) {
        link.dataset.unread = '';
        node('span', t('Belum dibaca. ', 'Unread. '), link, 'booking-visually-hidden');
    }
    node('strong', title, link);
    node('span', [bookingCardName(booking), booking.reference].filter(Boolean).join(' · '), link);
    node('span', detail, link);
    if (note) node('span', note, link, 'booking-alert-note');
    node('span', '→', link, 'booking-alert-arrow').setAttribute('aria-hidden', 'true');
    link.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (update) markUpdatesRead([update]);
        alerts.hidePopover();
        renderBookingAlerts();
        window.rodaOpenAlertBooking(booking.id, section);
    });
}

function renderBookingAlerts() {
    const byId = new Map((alertBookings || []).map(booking => [String(booking.id), booking]));
    const tasks = (alertBookings || []).filter(booking => !closedStatuses.includes(booking.status))
        .map(booking => ({ booking, task: bookingTask(booking) })).filter(({ task }) => task);
    tasks.sort((a, b) => a.booking.start.localeCompare(b.booking.start) || compareBookingOrder(a.booking, b.booking));
    const updates = rentalUpdates.filter(update => byId.has(String(update.booking_id)));
    const unread = updates.filter(update => !readUpdates.has(String(update.id)));
    const count = tasks.length + unread.length;
    alertCount.hidden = !count;
    alertCount.textContent = count > 9 ? '9+' : String(count);
    const name = t('Makluman tempahan', 'Booking alerts');
    alertTrigger.setAttribute('aria-label', count ? name + ' (' + count + ')' : name);
    if (!alerts.matches(':popover-open')) return;

    const focused = alertBody.contains(document.activeElement) ? document.activeElement : null;
    const scrollTop = alertBody.scrollTop;
    alertBody.replaceChildren();
    if (alertError) {
        const failure = node('div', undefined, alertBody, 'booking-alert-message');
        node('p', window.rodaApiMessage(alertError, t('Makluman tidak dapat dimuatkan.', 'Could not load alerts.')), failure)
            .setAttribute('role', 'status');
        btn(failure, t('Cuba lagi', 'Try again'), () => window.rodaRefreshBookings()).dataset.alertKey = 'retry';
    } else if (!tasks.length && !updates.length) {
        const message = alertBookings
            ? t('Tiada makluman tempahan buat masa ini.', 'You’re all caught up.')
            : t('Memuatkan makluman…', 'Loading alerts…');
        node('p', message, alertBody, 'booking-alert-message').setAttribute('role', 'status');
    }
    if (tasks.length) {
        const group = node('div', undefined, alertBody, 'booking-alert-group');
        window.rodaCustomerIcon(node('h3', t('Perlu tindakan', 'Action needed'), group), 'review');
        const list = node('ul', undefined, group);
        for (const { booking, task } of tasks) {
            bookingAlert(list, booking, {
                key: 'task-' + booking.id, section: task.target, title: task.label, detail: bookingDateRange(booking)
            });
        }
    }
    if (updates.length) {
        const group = node('div', undefined, alertBody, 'booking-alert-group');
        const heading = node('div', undefined, group, 'booking-alert-group-heading');
        window.rodaCustomerIcon(node('h3', t('Kemas kini sewaan', 'Rental updates'), heading), 'history');
        if (unread.length) {
            const markAll = btn(heading, t('Tandakan semua sebagai dibaca', 'Mark all as read'), () => {
                markUpdatesRead(updates);
                renderBookingAlerts();
            });
            markAll.className = 'booking-alert-mark';
            markAll.dataset.alertKey = 'mark-read';
        }
        const list = node('ul', undefined, group);
        for (const update of updates) {
            bookingAlert(list, byId.get(String(update.booking_id)), {
                key: 'update-' + update.id,
                section: ['Payment verified', 'Payment declined', 'Diluluskan'].includes(update.stage) ? 'payment' : 'events',
                title: rentalEventLabel(update.stage),
                detail: rentalEventTimestamp(update.created_at), note: update.note,
                unread: !readUpdates.has(String(update.id)), update
            });
        }
    }
    alertBody.scrollTop = scrollTop;
    if (focused) {
        const target = [...alertBody.querySelectorAll('[data-alert-key]')]
            .find(control => control.dataset.alertKey === focused.dataset.alertKey);
        (target || alertTitle).focus({ preventScroll: true });
    }
}

window.rodaUpdateBookingAlerts = (bookings, updates, error) => {
    if (bookings) {
        const snapshot = JSON.stringify([bookings, updates]);
        if (snapshot === alertSnapshot && !alertError) return;
        alertSnapshot = snapshot;
        alertBookings = bookings;
        rentalUpdates = Array.isArray(updates) ? updates : [];
    }
    alertError = error;
    renderBookingAlerts();
};

function positionBookingAlerts() {
    const trigger = alertTrigger.getBoundingClientRect();
    alerts.style.setProperty('--alert-top', trigger.bottom + 9 + 'px');
    alerts.style.setProperty('--alert-right', Math.max(12, document.documentElement.clientWidth - trigger.right) + 'px');
}

alerts.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') positionBookingAlerts();
});
alerts.addEventListener('toggle', event => {
    alertTrigger.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState !== 'open') return;
    alertBody.scrollTop = 0;
    renderBookingAlerts();
    window.rodaRefreshBookings();
});
window.addEventListener('resize', () => {
    if (alerts.matches(':popover-open')) positionBookingAlerts();
});
function placeBookingAlerts() {
    alertControl.hidden = !window.rodaCurrentUser;
    if (alertControl.hidden) return;
    const anchor = $(document.body.dataset.layout === 'site' ? 'site-my-bookings' : 'logout-button');
    if (alertControl.nextElementSibling === anchor) return;
    if (alerts.matches(':popover-open')) alerts.hidePopover();
    anchor.before(alertControl);
}
window.addEventListener('roda:layout-changed', placeBookingAlerts);
window.addEventListener('storage', event => {
    if (event.key !== readUpdatesKey()) return;
    readUpdates = new Set(storedReadUpdates());
    renderBookingAlerts();
});
function resetBookingAlerts() {
    if (alerts.matches(':popover-open')) alerts.hidePopover();
    placeBookingAlerts();
    alertSnapshot = alertBookings = alertError = null;
    rentalUpdates = [];
    alertBody.replaceChildren();
    readUpdates = new Set(window.rodaCurrentUser ? storedReadUpdates() : []);
    renderBookingAlerts();
}
window.addEventListener('roda:authenticated', resetBookingAlerts);
window.addEventListener('roda:logout', resetBookingAlerts);
document.addEventListener('change', event => {
    if (event.target.id === 'language-toggle') queueMicrotask(renderBookingAlerts);
});
resetBookingAlerts();
document.dispatchEvent(new Event('roda:bookings-ui-ready'));
})();

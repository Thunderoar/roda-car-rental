(() => {
    'use strict';
    const malaysia = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const dayMs = 86400000;
    const asDate = value => new Date(`${value}T00:00:00Z`);
    const toISO = date => date.toISOString().slice(0, 10);
    const shift = (day, difference) => toISO(new Date(asDate(day).getTime() + difference * dayMs));
    const days = (start, end) => (asDate(end) - asDate(start)) / dayMs;
    const today = () => {
        const parts = Object.fromEntries(malaysia.formatToParts(new Date()).map(part => [part.type, part.value]));
        return `${parts.year}-${parts.month}-${parts.day}`;
    };
    const billingDays = (start, end) => {
        const length = days(start, end);
        return length === 0 ? 1 : length;
    };
    // Same-day rentals occupy their pickup date. Other rentals keep an exclusive return date.
    const overlaps = (start, end, bookings) => bookings.some(booking =>
        (start < booking.end || (booking.start === booking.end && start === booking.end))
        && (end > booking.start || (start === end && end === booking.start)));
    const unavailableStatuses = ['Dibatalkan', 'Ditolak', 'Selesai'];
    const forCar = (availability, id) => availability.filter(booking => String(booking.carId) === String(id) && !unavailableStatuses.includes(booking.status));
    const valid = (start, end, bookings) => {
        const length = billingDays(start, end);
        return start >= today() && length >= 1 && length <= 255 && !overlaps(start, end, bookings);
    };
    const english = () => document.documentElement.lang === 'en';
    const t = (ms, en) => english() ? en : ms;
    function shortDuration(start, end) {
        if (start === end) return t('Hari sama', 'Same day');
        const length = billingDays(start, end);
        return `${length} ${t('hari', length === 1 ? 'day' : 'days')}`;
    }
    function format(day, options = { dateStyle:'medium' }) {
        return new Intl.DateTimeFormat(t('ms-MY','en-MY'), { ...options, timeZone:'UTC' }).format(asDate(day));
    }
    const monthOf = day => asDate(`${day.slice(0, 7)}-01`);
    const dialog = document.createElement('dialog');
    dialog.id = 'booking-calendar';
    dialog.className = 'availability-dialog booking-editor-panel';
    dialog.setAttribute('aria-labelledby', 'booking-calendar-title');
    dialog.innerHTML = `
        <button class="icon-button booking-calendar-close" type="button">×</button>
        <h2 id="booking-calendar-title"></h2>
        <p class="calendar-car"></p>
        <div class="calendar-navigation">
            <div class="calendar-bar">
                <button class="secondary-button" type="button" data-month="-12">«</button>
                <button class="secondary-button" type="button" data-month="-1">‹</button>
                <button class="calendar-month-trigger" type="button" aria-expanded="false" aria-controls="calendar-month-picker">
                    <strong id="booking-calendar-month" aria-live="polite"></strong>
                </button>
                <button class="secondary-button" type="button" data-month="1">›</button>
                <button class="secondary-button" type="button" data-month="12">»</button>
            </div>
            <div id="calendar-month-picker" hidden>
                <div class="calendar-year-bar">
                    <button class="secondary-button" type="button" data-year="-1">‹</button>
                    <strong id="calendar-picker-year" aria-live="polite"></strong>
                    <button class="secondary-button" type="button" data-year="1">›</button>
                </div>
                <div class="calendar-page-clip">
                    <div class="calendar-month-options" role="group" aria-labelledby="calendar-picker-year"></div>
                </div>
            </div>
        </div>
        <div class="booking-calendar-dates">
            <div class="calendar-page-clip">
                <div class="journey-calendar" role="group" aria-labelledby="booking-calendar-month"></div>
            </div>
        </div>
        <div class="booking-calendar-footer">
            <div class="booking-calendar-feedback" role="status" aria-live="polite" aria-atomic="true">
                <p class="calendar-hint">
                    <strong class="calendar-instruction"></strong>
                    <span class="calendar-pickup" hidden></span>
                </p>
                <div class="booking-calendar-summary" hidden>
                    <div class="calendar-trip-dates">
                        <button class="calendar-trip-date" type="button" data-trip-date="start" aria-pressed="false" disabled>
                            <span class="calendar-trip-date-label"><span class="calendar-trip-date-name"></span><span class="calendar-trip-edit-icon" aria-hidden="true">✎</span></span>
                            <time></time><span class="calendar-trip-weekday"></span>
                        </button>
                        <span class="calendar-trip-arrow" aria-hidden="true">→</span>
                        <span class="calendar-range-duration" hidden></span>
                        <button class="calendar-trip-date" type="button" data-trip-date="end" aria-pressed="false" disabled>
                            <span class="calendar-trip-date-label"><span class="calendar-trip-date-name"></span><span class="calendar-trip-edit-icon" aria-hidden="true">✎</span></span>
                            <time></time><span class="calendar-trip-weekday"></span>
                        </button>
                    </div>
                    <div class="calendar-trip-controls" hidden>
                        <p class="calendar-trip-edit-hint"></p>
                        <button class="calendar-trip-reset" type="button"></button>
                    </div>
                    <dl class="calendar-trip-estimate" hidden>
                        <div>
                            <dt class="calendar-trip-length-label"></dt>
                            <dd class="calendar-trip-length"></dd>
                        </div>
                        <div>
                            <dt class="calendar-trip-estimate-label"></dt>
                            <dd class="calendar-trip-price"></dd>
                            <dd class="calendar-available-names" hidden></dd>
                        </div>
                    </dl>
                </div>
            </div>
            <button class="secondary-button booking-calendar-retry" type="button" hidden></button>
            <button class="primary-button booking-calendar-next" type="button" hidden disabled></button>
        </div>`;
    document.body.append(dialog);
    const get = selector => dialog.querySelector(selector);
    const dates = get('.booking-calendar-dates');
    const grid = get('.journey-calendar');
    const monthLabel = get('#booking-calendar-month');
    const monthTrigger = get('.calendar-month-trigger');
    const navigation = dialog.querySelectorAll('[data-month]');
    const footer = get('.booking-calendar-footer');
    const feedback = get('.booking-calendar-feedback');
    const hint = get('.calendar-hint');
    const instruction = get('.calendar-instruction');
    const pickup = get('.calendar-pickup');
    const summary = get('.booking-calendar-summary');
    const tripDates = summary.querySelectorAll('[data-trip-date]');
    const tripControls = get('.calendar-trip-controls');
    const tripEditHint = get('.calendar-trip-edit-hint');
    const tripReset = get('.calendar-trip-reset');
    const estimate = get('.calendar-trip-estimate');
    const next = get('.booking-calendar-next');
    const retry = get('.booking-calendar-retry');
    const nextMonth = get('[data-month="1"]');
    const closeButton = get('.booking-calendar-close');
    const monthPicker = get('#calendar-month-picker');
    const yearLabel = get('#calendar-picker-year');
    const monthOptions = get('.calendar-month-options');
    const previousYear = get('[data-year="-1"]');
    const nextYear = get('[data-year="1"]');
    const dateMotion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let footerAnimations = [];
    let navigationAnimations = [];
    let active = null;
    let pickerYear;
    let dockedEditor = null;
    const dockResize = new ResizeObserver(() => {
        if (!dockedEditor) return;
        const { dock, panel, checkout } = dockedEditor;
        const sharedHeight = Math.min(panel.offsetHeight, checkout.offsetHeight);
        dock.style.setProperty('--booking-editor-link-center', `${sharedHeight / 2}px`);
    });
    function attachEditor(dock, panel, button) {
        const checkout = dock.querySelector('.modal');
        dockedEditor = { dock, panel, button, checkout };
        dock.append(panel);
        dock.classList.add('has-booking-editor');
        button.setAttribute('aria-expanded', 'true');
        dockResize.observe(panel, { box: 'border-box' });
        dockResize.observe(checkout, { box: 'border-box' });
    }
    function detachEditor(panel) {
        if (dockedEditor?.panel !== panel) return;
        const { dock, button } = dockedEditor;
        dockedEditor = null;
        dockResize.disconnect();
        dock.style.removeProperty('--booking-editor-link-center');
        dock.classList.remove('has-booking-editor');
        button.setAttribute('aria-expanded', 'false');
    }

    function stopFooterTransition() {
        for (const animation of footerAnimations) animation.cancel();
        footerAnimations = [];
    }
    function animateFooter(previousHeight) {
        const height = footer.getBoundingClientRect().height;
        const timing = { duration: 260, easing: 'cubic-bezier(.22, .65, .3, 1)' };
        if (Math.abs(previousHeight - height) > 1) {
            footerAnimations.push(footer.animate([
                { blockSize: `${previousHeight}px`, overflow: 'clip' },
                { blockSize: `${height}px`, overflow: 'clip' }
            ], timing));
        }
        const entrance = [{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }];
        footerAnimations.push(feedback.animate(entrance, timing));
        if (!next.hidden) footerAnimations.push(next.animate(entrance, timing));
    }
    function stopNavigationTransition() {
        for (const animation of navigationAnimations) animation.cancel();
        navigationAnimations = [];
    }
    function animateNavigation(direction, label, content) {
        stopNavigationTransition();
        if (!direction || !dateMotion.matches) return;
        const timing = { duration: 210, easing: 'cubic-bezier(.22, .65, .3, 1)' };
        navigationAnimations = [[label, 4], [content, 12]].map(([element, distance]) => element.animate([
            { opacity: .58, transform: `translateX(${direction * distance}px)` },
            { opacity: 1, transform: 'none' }
        ], timing));
    }
    function finish(selection, restoreFocus = true) {
        const { resolve, dock, trigger } = active;
        const focusWasInside = dialog.contains(document.activeElement);
        active = null;
        stopFooterTransition();
        stopNavigationTransition();
        hint.classList.remove('calendar-prompt-nudge');
        closeMonthPicker();
        dialog.close();
        if (dock) {
            detachEditor(dialog);
            document.body.append(dialog);
            if (restoreFocus && focusWasInside) {
                const target = trigger.getClientRects().length ? trigger : dock.querySelector('.checkout-step:not([hidden]) h3');
                target?.focus();
            }
        }
        resolve(selection);
    }
    function hasValidRange(flow) {
        return Boolean((flow.planner || flow.vehicle) && valid(flow.start, flow.end, flow.bookings));
    }
    function dateTarget(day, flow, complete) {
        if (flow.planner && flow.editing === 'start') return 'start';
        if (complete) return flow.editing;
        return !flow.end && flow.start && day >= flow.start ? 'end' : 'start';
    }
    function canSelect(day, flow, complete = false) {
        if (!(flow.planner || flow.vehicle) || day < today() || day > '9999-12-31') return false;
        if (dateTarget(day, flow, complete) === 'end') return valid(flow.start, day, flow.bookings);
        if (flow.planner) return true;
        return !overlaps(day, shift(day, 1), flow.bookings);
    }
    function renderSummary(flow, available) {
        summary.hidden = !flow.start || !flow.end;
        estimate.hidden = !available;
        tripControls.hidden = !available;
        const showDuration = Boolean(flow.planner && available);
        const duration = get('.calendar-range-duration');
        duration.hidden = !showDuration;
        get('.calendar-trip-arrow').hidden = showDuration;
        const durationText = showDuration ? shortDuration(flow.start, flow.end) : '';
        if (duration.textContent !== durationText) duration.textContent = durationText;
        if (summary.hidden) return;

        for (const control of tripDates) {
            const endpoint = control.dataset.tripDate;
            const value = flow[endpoint];
            const date = control.querySelector('time');
            date.dateTime = value;
            date.textContent = format(value);
            control.querySelector('.calendar-trip-weekday').textContent = format(value, { weekday: 'long' });
            control.disabled = !available;
            control.setAttribute('aria-pressed', String(available && flow.editing === endpoint));
            if (available) {
                const action = endpoint === 'start' ? t('Ubah tarikh ambil', 'Change pickup date') : t('Ubah tarikh pulang', 'Change return date');
                control.setAttribute('aria-label', `${action}, ${date.textContent}`);
            } else {
                control.removeAttribute('aria-label');
            }
        }
        if (!available) return;

        tripEditHint.textContent = flow.editing === 'start' ? t('Pilih tarikh ambil baharu.', 'Choose a new pickup date.')
            : t('Pilih tarikh pulang baharu.', 'Choose a new return date.');
        const length = billingDays(flow.start, flow.end);
        const price = get('.calendar-trip-price');
        const names = get('.calendar-available-names');
        if (flow.planner) {
            const availability = flow.planner.availability(flow.start, flow.end);
            const count = availability?.count ?? null;
            price.textContent = count === null ? t('Belum disahkan', 'Unconfirmed')
                : t(`${count} kereta`, `${count} ${count === 1 ? 'car' : 'cars'}`);
            const models = availability?.names || '';
            if (names.textContent !== models) names.textContent = models;
            names.hidden = !models;
        } else {
            names.hidden = true;
            const currency = new Intl.NumberFormat(t('ms-MY', 'en-MY'), { style: 'currency', currency: 'MYR' });
            price.textContent = currency.format(length * flow.vehicle.price);
            get('.calendar-trip-length').textContent = flow.start === flow.end ? t('Sewaan hari yang sama', 'Same-day rental')
                : `${length} ${t('hari', length === 1 ? 'day' : 'days')}`;
        }
    }
    function renderMonth({ month, ready, preferredDay, focusDay }, describe) {
        const first = toISO(month);
        const last = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
        const current = today();
        const label = format(first, { month: 'long', year: 'numeric' });
        const jumpLabel = t('Pilih bulan dan tahun', 'Choose month and year');
        monthLabel.textContent = label;
        monthTrigger.disabled = !ready;
        monthTrigger.setAttribute('aria-label', `${jumpLabel}, ${label}`);
        monthTrigger.title = jumpLabel;
        for (const button of navigation) {
            const step = Number(button.dataset.month);
            const digits = Math.abs(step) === 12 ? 4 : 7;
            button.disabled = step < 0 ? first.slice(0, digits) <= current.slice(0, digits)
                : !ready || (step === 12 ? month.getUTCFullYear() === 9999 : first.slice(0, 7) === '9999-12');
        }
        grid.replaceChildren();
        for (const label of t(['Isn','Sel','Rab','Kha','Jum','Sab','Ahd'],['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])) {
            const weekday = document.createElement('small');
            weekday.textContent = label;
            grid.append(weekday);
        }
        for (let index = 0; index < (month.getUTCDay() + 6) % 7; index++) {
            const empty = document.createElement('span');
            empty.setAttribute('aria-hidden','true');
            grid.append(empty);
        }
        let firstEnabled;
        let focusTarget;
        for (let index = 0; index < last; index++) {
            const day = shift(first,index);
            const { pickable, selected, inRange, description } = describe(day);
            const dayButton = document.createElement('button');
            dayButton.type = 'button';
            dayButton.dataset.day = day;
            dayButton.textContent = String(index+1);
            dayButton.disabled = !pickable;
            dayButton.tabIndex = -1;
            if (selected) dayButton.classList.add('selected');
            else if (inRange) dayButton.classList.add('in-range');
            dayButton.setAttribute('aria-label', `${format(day, {dateStyle:'full'})}, ${description}`);
            dayButton.setAttribute('aria-pressed', String(selected));
            if (day === current) dayButton.setAttribute('aria-current','date');
            if (pickable) {
                firstEnabled ||= dayButton;
                if (day === preferredDay) focusTarget = dayButton;
            }
            grid.append(dayButton);
        }
        const focusable = focusTarget || firstEnabled;
        if (focusable) {
            focusable.tabIndex = 0;
            if (focusDay) focusable.focus();
        }
    }
    function render(focusDay) {
        const flow = active;
        const ready = Boolean(flow.planner || flow.vehicle);
        const ok = hasValidRange(flow);
        retry.hidden = !flow.failed;
        next.hidden = !flow.planner && !ok;
        next.disabled = !flow.planner && !ok;
        const invalidRange = ready && flow.start && flow.end && !ok;
        const choosingReturn = Boolean(ready && flow.start && !flow.end && (!flow.planner || flow.editing !== 'start'));
        const showDatePrompt = ready && !flow.failed && !flow.message && !invalidRange;
        hint.hidden = Boolean(ok);
        hint.dataset.step = showDatePrompt ? (choosingReturn ? 'return' : 'pickup') : 'notice';
        instruction.textContent = flow.failed ? (flow.message || t('Ketersediaan tidak dapat dimuatkan.','Availability could not be loaded.'))
            : !ready ? t('Memuatkan ketersediaan…','Loading availability…')
            : flow.message || (invalidRange ? t('Tarikh ini bertindih dengan tempahan lain. Pilih tarikh baharu.','These dates are no longer available. Choose a new range.')
                : choosingReturn ? t('Pilih tarikh pulang. Pilih tarikh yang sama untuk pulang pada hari ambil.', 'Choose your return date. Select the pickup date again for a same-day return.') : t('Pilih tarikh ambil.', 'Choose your pickup date.'));
        pickup.hidden = !choosingReturn;
        pickup.textContent = choosingReturn ? `${t('Tarikh ambil','Pickup')} · ${format(flow.start)}` : '';
        renderSummary(flow, ok);
        const preferredDay = focusDay || (ok ? flow[flow.editing] : flow.start);
        renderMonth({ month: flow.month, ready, preferredDay, focusDay }, day => {
            const pickable = canSelect(day, flow, ok);
            const selected = day === flow.start || day === flow.end;
            const occupied = !flow.planner && overlaps(day, shift(day, 1), flow.bookings);
            const inRange = flow.end && day > flow.start && day < flow.end;
            const description = selected ? (day === flow.start && day === flow.end ? t('Tarikh ambil dan pulang', 'Pickup and return date')
                : day === flow.start ? t('Tarikh ambil', 'Pickup date') : t('Tarikh pulang', 'Return date'))
                : flow.planner && inRange ? t('Dalam tempoh sewaan', 'Within your rental period')
                : pickable ? (flow.planner ? t('Boleh dipilih', 'Selectable')
                    : occupied ? t('Tersedia untuk pulang', 'Available for return') : t('Tersedia', 'Available'))
                : t('Tidak tersedia', 'Unavailable');
            return { pickable, selected, description, inRange };
        });
    }
    async function load(flow) {
        flow.failed = false;
        render();
        try {
            const data = await window.rodaApi('fleet');
            if (active !== flow) return;
            flow.vehicle = data.vehicles.find(car => String(car.id) === String(flow.car.id) && car.status === 'Available' && !Number(car.archived));
            if (!flow.vehicle) {
                flow.failed = true;
                flow.message = t('Kereta ini tidak lagi tersedia.','This car is no longer available.');
            } else {
                flow.bookings = forCar(data.availability || [],flow.car.id);
                if (flow.start && !flow.end && !canSelect(flow.start,flow)) flow.start = '';
            }
        } catch (error) {
            if (active !== flow) return;
            flow.failed = true;
        }
        render();
        if (hint.dataset.step === 'pickup' && !hint.hidden) hint.classList.add('calendar-prompt-nudge');
    }
    function renderDateChange(focusDay) {
        const previousHeight = dateMotion.matches ? footer.getBoundingClientRect().height : 0;
        stopFooterTransition();
        render(focusDay);
        if (dateMotion.matches) animateFooter(previousHeight);
    }
    grid.addEventListener('click', event => {
        const button = event.target.closest('[data-day]');
        if (!button || button.disabled || !active) return;
        hint.classList.remove('calendar-prompt-nudge');
        const day = button.dataset.day;
        const complete = hasValidRange(active);
        if (!canSelect(day, active, complete)) {
            render();
            return;
        }
        const endpoint = dateTarget(day, active, complete);
        if (active[endpoint] === day && !active.message && (complete || !active.end)
            && !(active.planner && endpoint === 'start' && !active.end)) return;
        active[endpoint] = day;
        if (endpoint === 'start' && (!complete || !hasValidRange(active))) active.end = '';
        if (!complete || !active.end || (endpoint === 'start' && !active.planner)) {
            active.editing = 'end';
        }
        active.message = '';
        renderDateChange(day);
        active.onDraftChange?.({ start: active.start, end: active.end });
    });
    for (const control of tripDates) {
        control.addEventListener('click', () => {
            if (!active || control.disabled) return;
            const endpoint = control.dataset.tripDate;
            active.editing = endpoint;
            const day = active[endpoint];
            active.month = monthOf(day);
            renderDateChange(day);
        });
    }
    tripReset.addEventListener('click', () => {
        if (!active) return;
        active.start = '';
        active.end = '';
        active.editing = 'end';
        active.message = '';
        renderDateChange();
        active.onDraftChange?.({ start: active.start, end: active.end });
        (grid.querySelector('[tabindex="0"]') || nextMonth).focus();
    });
    grid.addEventListener('keydown', event => {
        const amount = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
        const day = event.target.dataset.day;
        if (!amount || !day) return;
        event.preventDefault();
        let target = shift(day, amount);
        while (target.slice(0, 7) === day.slice(0, 7)) {
            const button = grid.querySelector(`[data-day="${target}"]`);
            if (button && !button.disabled) {
                event.target.tabIndex = -1;
                button.tabIndex = 0;
                button.focus();
                break;
            }
            target = shift(target, Math.sign(amount));
        }
    });
    function navigateToMonth(target) {
        const direction = Math.sign(target - active.month);
        active.month = target;
        render();
        dates.scrollTop = 0;
        animateNavigation(direction, monthLabel, grid);
    }
    for (const button of navigation) {
        button.addEventListener('click', () => {
            if (!active || button.disabled) return;
            const target = new Date(active.month);
            target.setUTCMonth(target.getUTCMonth() + Number(button.dataset.month));
            const minimum = monthOf(today());
            navigateToMonth(target < minimum ? minimum : target);
            if (button.disabled) monthTrigger.focus();
        });
    }
    function labelNavigation() {
        const labels = {
            '-12': t('Tahun sebelumnya', 'Previous year'),
            '-1': t('Bulan sebelumnya', 'Previous month'),
            '1': t('Bulan seterusnya', 'Next month'),
            '12': t('Tahun seterusnya', 'Next year')
        };
        for (const button of navigation) {
            button.setAttribute('aria-label', labels[button.dataset.month]);
            button.title = labels[button.dataset.month];
        }
        previousYear.setAttribute('aria-label', labels['-12']);
        nextYear.setAttribute('aria-label', labels['12']);
    }
    function renderMonthOptions() {
        const minimum = monthOf(today());
        yearLabel.textContent = String(pickerYear);
        previousYear.disabled = pickerYear <= minimum.getUTCFullYear();
        nextYear.disabled = pickerYear >= 9999;
        monthOptions.replaceChildren();
        for (let index = 0; index < 12; index++) {
            const date = new Date(Date.UTC(pickerYear, index, 1));
            const day = toISO(date);
            const button = document.createElement('button');
            button.className = 'secondary-button';
            button.type = 'button';
            button.dataset.jumpMonth = day;
            button.disabled = date < minimum;
            button.textContent = format(day, { month: 'short' });
            button.setAttribute('aria-label', format(day, { month: 'long' }));
            if (date.getTime() === active.month.getTime()) button.setAttribute('aria-current', 'date');
            monthOptions.append(button);
        }
    }
    function closeMonthPicker() {
        if (monthPicker.hidden) return;
        const restoreFocus = monthPicker.contains(document.activeElement);
        stopNavigationTransition();
        monthPicker.hidden = true;
        monthTrigger.setAttribute('aria-expanded', 'false');
        if (restoreFocus) monthTrigger.focus();
    }
    monthTrigger.addEventListener('click', () => {
        if (!active) return;
        if (!monthPicker.hidden) {
            closeMonthPicker();
            return;
        }
        stopNavigationTransition();
        pickerYear = active.month.getUTCFullYear();
        renderMonthOptions();
        monthPicker.hidden = false;
        monthTrigger.setAttribute('aria-expanded', 'true');
        monthOptions.querySelector('[aria-current="date"]:enabled')?.focus();
    });
    for (const button of [previousYear, nextYear]) {
        button.addEventListener('click', () => {
            const direction = Number(button.dataset.year);
            pickerYear += direction;
            renderMonthOptions();
            animateNavigation(direction, yearLabel, monthOptions);
            if (button.disabled) (button === previousYear ? nextYear : previousYear).focus();
        });
    }
    monthOptions.addEventListener('click', event => {
        const button = event.target.closest('[data-jump-month]');
        if (!active || !button || button.disabled) return;
        closeMonthPicker();
        navigateToMonth(asDate(button.dataset.jumpMonth));
        (grid.querySelector('[tabindex="0"]') || monthTrigger).focus();
    });
    function outsideMonthPicker(event) {
        const path = event.composedPath();
        return !path.includes(monthPicker) && !path.includes(monthTrigger);
    }
    dialog.addEventListener('click', event => {
        if (outsideMonthPicker(event)) closeMonthPicker();
    });
    dialog.addEventListener('focusin', event => {
        // A tap on blank space can focus the calendar dialog itself.
        if (event.target !== dialog && event.target.matches(':focus-visible') && outsideMonthPicker(event)) closeMonthPicker();
    });
    next.addEventListener('click', () => {
        if (active && !next.disabled) finish({ start: active.start, end: active.end });
    });
    next.addEventListener('focus', stopFooterTransition);
    dateMotion.addEventListener('change', stopFooterTransition);
    dateMotion.addEventListener('change', stopNavigationTransition);
    retry.addEventListener('click', () => load(active));
    closeButton.addEventListener('click', () => finish(null));
    function cancel(event) {
        event.preventDefault();
        if (!monthPicker.hidden) closeMonthPicker();
        else finish(null);
    }
    dialog.addEventListener('cancel', cancel);
    dialog.addEventListener('keydown', event => {
        if (active?.dock && event.key === 'Escape') cancel(event);
    });

    function choose(car, { start = '', end = '', message = '', dock = null, onDraftChange, planner = null, editing = 'end' } = {}) {
        if (active) return Promise.resolve(null);
        return new Promise(resolve => {
            const selectedDay = (planner && editing === 'start' ? start : end) || start;
            const day = selectedDay >= today() ? selectedDay : today();
            const trigger = document.activeElement;
            active = { car, start, end, message, dock, trigger, onDraftChange, planner, editing, month: monthOf(day), resolve, bookings: [] };
            get('#booking-calendar-title').textContent = dock ? t('Ubah tarikh sewaan', 'Change rental dates') : t('Pilih tarikh sewaan', 'Choose rental dates');
            get('.calendar-car').textContent = planner
                ? t('Senarai kereta dikemas kini apabila tarikh berubah.', 'The car list updates as you change dates.') : car.name;
            get('[data-trip-date="start"] .calendar-trip-date-name').textContent = t('Tarikh ambil', 'Pickup date');
            get('[data-trip-date="end"] .calendar-trip-date-name').textContent = t('Tarikh pulang', 'Return date');
            tripReset.textContent = t('Mula semula', 'Start over');
            get('.calendar-trip-estimate-label').textContent = planner
                ? t('Kereta tersedia', 'Cars available') : t('Anggaran sewaan', 'Estimated total');
            const lengthLabel = get('.calendar-trip-length-label');
            lengthLabel.parentElement.hidden = Boolean(planner);
            lengthLabel.textContent = planner ? '' : t('Tempoh sewaan', 'Rental duration');
            if (planner) get('.calendar-trip-length').textContent = '';
            closeButton.setAttribute('aria-label',t('Tutup kalendar','Close calendar'));
            labelNavigation();
            retry.textContent = t('Cuba lagi','Try again');
            next.textContent = planner ? t('Selesai', 'Done')
                : dock ? t('Gunakan tarikh', 'Apply dates') : t('Teruskan ke tempahan', 'Continue to booking');
            dates.scrollTop = 0;
            if (dock) attachEditor(dock, dialog, dock.querySelector('#change-booking-dates'));
            if (planner) render();
            else load(active);
            if (dock) {
                dialog.show();
                closeButton.focus({ preventScroll: true });
                dialog.scrollIntoView({ block: 'nearest' });
            } else {
                dialog.showModal();
            }
        });
    }
    function dismissDocked() {
        if (!active?.dock) return false;
        finish(null, false);
        return true;
    }
    function refreshPlanner() {
        if (active?.planner && hasValidRange(active)) renderSummary(active, true);
    }
    window.rodaCalendar = { choose, refreshPlanner, attachEditor, detachEditor, dismissDocked, days, billingDays, shortDuration, forCar, format, overlaps, shift, today, valid };
})();

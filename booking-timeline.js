(function () {
    'use strict';

    const calendar = window.rodaCalendar;
    const booking = document.getElementById('booking-form');
    const duration = document.getElementById('booking-dates-duration');
    const previewBadge = document.getElementById('booking-dates-preview');
    const sameDayHint = document.getElementById('booking-same-day-hint');
    const stops = ['pickup', 'return'].map(endpoint => ({
        field: document.getElementById(`booking-${endpoint}-time`),
        slider: document.getElementById(`booking-${endpoint}-clock`),
        date: document.getElementById(`booking-${endpoint}-display`),
        empty: document.getElementById(`booking-${endpoint}-empty`),
        weekday: document.getElementById(`booking-${endpoint}-weekday`)
    }));
    const minutesPerDay = 1440;
    const malaysiaTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur', hourCycle: 'h23', hour: '2-digit', minute: '2-digit'
    });
    const timeParts = [
        { unit: 'day', minutes: minutesPerDay },
        { unit: 'hour', minutes: 60 },
        { unit: 'minute', minutes: 1 }
    ];
    const formatters = Object.fromEntries(['ms', 'en'].map(language => [
        language,
        {
            clock: new Intl.DateTimeFormat(`${language}-MY`, {
                hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC'
            }),
            duration: timeParts.map(({ unit }) => new Intl.NumberFormat(`${language}-MY`, {
                style: 'unit', unit, unitDisplay: 'long'
            }))
        }
    ]));
    const locale = () => document.documentElement.lang === 'en' ? 'en' : 'ms';
    const pad = value => String(value).padStart(2, '0');
    const timeValue = minute => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
    const toMinutes = time => time ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) : NaN;
    let dates = { start: '', end: '' };
    let showingDraft = false;

    function formatTime(time) {
        const minute = toMinutes(time);
        return Number.isFinite(minute) ? formatters[locale()].clock
            .format(new Date(Date.UTC(1970, 0, 1, 0, minute))).toUpperCase() : '';
    }

    function updateDuration() {
        const [pickup, returning] = stops.map(stop => toMinutes(stop.field.value));
        const elapsed = calendar.days(dates.start, dates.end) * minutesPerDay + returning - pickup;
        const parts = [];
        if (elapsed > 0) {
            let remaining = elapsed;
            for (const [index, part] of timeParts.entries()) {
                const count = Math.floor(remaining / part.minutes);
                if (count) parts.push(formatters[locale()].duration[index].format(count));
                remaining %= part.minutes;
            }
        }
        duration.value = parts.join(' · ') || '—';
    }

    function pickupTimePassed(day, time) {
        return Boolean(time && day === calendar.today() && time <= malaysiaTime.format(new Date()));
    }

    function validateTimes() {
        const { start, end, pickupTime, returnTime } = booking.elements;
        const sameDay = Boolean(start.value && start.value === end.value);
        const returnTooEarly = sameDay && pickupTime.value && returnTime.value && returnTime.value <= pickupTime.value;
        const pickupPassed = pickupTimePassed(start.value, pickupTime.value);
        const english = locale() === 'en';
        sameDayHint.hidden = !sameDay;
        pickupTime.setCustomValidity(pickupPassed ? (english ? 'Choose a pickup time later than now.' : 'Pilih waktu ambil selepas waktu sekarang.') : '');
        returnTime.setCustomValidity(returnTooEarly ? (english ? 'Choose a return time later than pickup.' : 'Pilih waktu pulang selepas waktu ambil.') : '');
    }

    function renderDates(range, preview = false) {
        dates = range;
        showingDraft = preview;
        for (const [index, day] of [range.start, range.end].entries()) {
            const stop = stops[index];
            stop.date.dateTime = day;
            stop.date.textContent = day ? calendar.format(day) : '';
            stop.date.hidden = !day;
            stop.empty.hidden = Boolean(day);
            stop.weekday.textContent = day ? calendar.format(day, { weekday: 'long' }) : '';
            stop.weekday.hidden = !day;
        }
        previewBadge.hidden = !preview;
        validateTimes();
        updateDuration();
    }

    function syncClock({ field, slider }) {
        if (field.value) slider.value = toMinutes(field.value);
        const minute = Number(slider.value);
        slider.style.setProperty('--booking-time-fill', `${minute / Number(slider.max) * 100}%`);
        slider.setAttribute('aria-valuetext', formatTime(timeValue(minute)));
    }

    for (const stop of stops) {
        const update = () => {
            syncClock(stop);
            validateTimes();
            updateDuration();
        };
        stop.field.addEventListener('input', update);
        stop.field.addEventListener('change', update);
        stop.slider.addEventListener('input', () => {
            stop.field.value = timeValue(Number(stop.slider.value));
            update();
        });
    }

    function sync() {
        stops.forEach(syncClock);
        renderDates(dates, showingDraft);
    }
    booking.addEventListener('reset', () => queueMicrotask(sync));
    document.addEventListener('change', event => {
        if (event.target.id === 'language-toggle') queueMicrotask(sync);
    });
    document.addEventListener('DOMContentLoaded', sync, { once: true });
    window.rodaBookingTimeline = { renderDates, formatTime, validateTimes, pickupTimePassed };
})();

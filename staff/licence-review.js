'use strict';

function openLicenceReview(summary, refreshBooking, bookingId = summary.bookingId, showNext) {
    const trigger = document.activeElement;
    const dialog = staffDialog(t('Semakan lesen memandu', 'Driving licence review'), 'licence');
    dialog.classList.add('licence-dialog');
    const heading = dialog.querySelector('h2');
    heading.tabIndex = -1;
    const content = el('div', undefined, dialog);
    content.className = 'licence-dialog-content';
    let openingBooking = false;
    heading.focus();

    dialog.addEventListener('close', () => {
        if (openingBooking) return;
        const replacement = Array.from(root.querySelectorAll('[data-licence-review]'))
            .find(control => control.dataset.licenceReview === String(summary.revision));
        const parentDialog = [...document.querySelectorAll('dialog[open]')].at(-1);
        const nestedReplacement = parentDialog && [...parentDialog.querySelectorAll('[data-driver-revision]')]
            .find(control => control.dataset.driverRevision === String(summary.revision));
        const fallback = parentDialog
            ? nestedReplacement || parentDialog.querySelector('[role="tab"][aria-selected="true"]')
            : replacement || root.querySelector('.licence-controls input') || $('page-title');
        (trigger?.isConnected ? trigger : fallback)?.focus();
    });

    async function loadDetails(message = '', refreshQueue = false) {
        content.replaceChildren();
        // Keep focus in the dialog while a previous form is replaced.
        heading.focus();
        const feedback = staffStatus(content);
        staffFeedback(feedback, t('Memuatkan butiran lesen…', 'Loading licence details…'));
        try {
            if (refreshQueue && !await load()) throw Error(msg.textContent);
            if (refreshQueue) refreshBooking?.();
            if (!dialog.open) return;
            const { verification } = await api('staff-verify-details', { revision: summary.revision });
            if (!dialog.open) return;
            staffFeedback(feedback, message);
            const linked = bookingId ? [staffBooking(bookingId)].filter(Boolean) : data.allBookings.filter(booking =>
                !closedBookingStates.includes(booking.status) && booking.licence?.drivers.some(driver =>
                    String(driver.revision) === String(summary.revision)));
            const booking = linked.length === 1 ? linked[0] : null;
            const payments = registerPaymentIndex(data.allPayments);
            const work = item => bookingWork(item, payments.get(String(item.id)));
            const open = (item, target) => {
                openingBooking = true;
                dialog.close();
                if (showNext) showNext();
                else bookingDetails(item, trigger, undefined, target);
            };
            if (!verification.reviewable) {
                for (const item of linked) {
                    const next = work(item);
                    const title = (next.target ? t('Seterusnya', 'Next') + ' · ' + next.label
                        : t('Kembali ke tempahan', 'Return to booking')) + (linked.length > 1 ? ' · ' + item.reference_code : '');
                    button(content, title, () => open(item, next.target), 'primary-button');
                }
            }
            const showBooking = booking && !refreshBooking && verification.reviewable ? () => open(booking, 'licences') : null;
            renderLicenceReview(dialog, content, verification, booking, showBooking, loadDetails);
        } catch (error) {
            if (!dialog.open) return;
            staffFeedback(feedback, [message, error.message].filter(Boolean).join(' '), true);
            const retry = button(content, t('Cuba lagi', 'Try again'), () => loadDetails(message, refreshQueue));
            retry.focus();
        }
    }

    loadDetails();
}

function licenceReviewPanel(parent, key, title, icon) {
    const panel = el('section', undefined, parent);
    panel.className = 'licence-dialog-panel';
    panel.dataset.licenceSection = key;
    const titleId = 'licence-section-' + key;
    iconLabel(el('h3', title, panel), icon).id = titleId;
    panel.setAttribute('aria-labelledby', titleId);
    return panel;
}

function renderLicenceReview(dialog, content, review, booking, showBooking, reload) {
    const state = licenceReviewStatus(review);
    const name = review.driverName || review.customerName;
    const driver = booking?.licence?.drivers?.find(item => Number(item.revision) === Number(review.revision));
    const driverPanel = licenceReviewPanel(content, 'driver', t('Pemandu', 'Driver'), 'driver');
    const identity = el('div', undefined, driverPanel);
    identity.className = 'licence-dialog-identity';
    if (review.profilePhoto) {
        const photo = el('img', undefined, identity);
        photo.className = 'licence-staff-portrait';
        photo.src = review.profilePhoto;
        photo.alt = t('Gambar profil akaun pelanggan', 'Customer account profile photo');
    }
    const person = el('div', undefined, identity);
    el('strong', name, person);
    el('p', [licenceRole(driver?.role || review.role), booking?.reference_code].filter(Boolean).join(' · '), person);
    if (review.customerName && review.customerName !== name) el('p', review.customerName, person);
    badge(identity, licenceStatus(state), state);
    if (review.superseded) badge(identity, t('Telah digantikan', 'Superseded'), 'Action required');

    const layout = el('div', undefined, content);
    layout.className = 'licence-dialog-grid';
    const record = el('div', undefined, layout);
    record.className = 'licence-dialog-stack';
    const facts = licenceReviewPanel(record, 'details', t('Butiran lesen dihantar', 'Submitted licence details'), 'licence');
    const number = el('div', undefined, facts);
    number.className = 'licence-number';
    const display = el('div', undefined, number);
    el('span', t('Nombor lesen', 'Licence number'), display);
    const value = el('strong', review.licenceMasked || '—', display);
    if (review.licence) {
        const reveal = button(number, t('Papar nombor', 'Show number'), () => {
            const visible = reveal.getAttribute('aria-pressed') !== 'true';
            value.textContent = visible ? review.licence : review.licenceMasked;
            reveal.setAttribute('aria-pressed', String(visible));
            reveal.textContent = visible ? t('Sembunyikan nombor', 'Hide number') : t('Papar nombor', 'Show number');
        });
        reveal.setAttribute('aria-pressed', 'false');
    }
    staffFields(facts, [
        [t('Negara pengeluar', 'Issuing country'), review.country],
        [t('Kelas lesen', 'Licence class'), review.licenceClass],
        [t('Jenis lesen', 'Licence type'), staffLabel(licenceTypes, review.licenceType)],
        [t('Tarikh tamat', 'Expiry date'), review.expiry && dateLabel(review.expiry)],
        [t('Dihantar', 'Submitted'), staffDateTime(review.submittedAt)]
    ]);
    if (review.legacyStatus) el('p', t('Status dalam sistem lama', 'Previous system status') + ' · ' + licenceStatus(review.legacyStatus), facts);
    licencePhotoComparison(dialog, facts, review);

    if (booking) renderLicenceBookingContext(record, booking, driver, showBooking);
    else el('p', t('Kelayakan untuk setiap sewaan disemak dalam tempahan berkenaan.',
        'Eligibility for each rental is checked on its booking.'), facts);

    renderLicenceEvidence(dialog, record, review, reload);

    const decisionColumn = el('div', undefined, layout);
    decisionColumn.className = 'licence-dialog-stack';
    const decision = review.reviewable
        ? licenceReviewPanel(decisionColumn, 'decision', t('Buat keputusan', 'Review decision'), 'review')
        : licenceReviewPanel(decisionColumn, 'outcome', t('Hasil semakan', 'Review outcome'), 'history');
    if (review.reviewable) {
        renderLicenceDecision(dialog, decision, review, reload);
        const heading = decision.querySelector('h3');
        heading.tabIndex = -1;
        button(person, t('Ke keputusan', 'Go to decision'), () => heading.focus());
    }
    else renderLicenceOutcome(decision, review, state);
}

function renderLicenceBookingContext(parent, booking, driver, showBooking) {
    const context = licenceReviewPanel(parent, 'booking', t('Kelayakan untuk sewaan ini', 'Eligibility for this rental'), 'shield');
    el('strong', (booking.carName || booking.car_id) + ' · ' + booking.reference_code, context);
    staffFields(context, [
        [t('Transmisi', 'Transmission'), booking.transmission],
        [t('Lesen perlu sah hingga', 'Licence needed through'), dateLabel(booking.end_date)]
    ]);
    const expired = booking.licence?.reviewExpired;
    const state = expired ? 'Expired' : driver?.status || 'Action required';
    badge(context, state === 'Approved' ? t('Layak untuk sewaan ini', 'Eligible for this rental') : licenceStatus(state), state);
    const code = expired ? 'review-deadline' : driver?.reasonCode;
    const reason = code && Object.hasOwn(licenceReasons, code) ? t(...licenceReasons[code]) : driver?.reason;
    if (reason) el('p', reason, context);
    if (showBooking) button(context, t('Buka tempahan', 'Open booking'), showBooking);
}

function renderLicenceOutcome(panel, review, state) {
    badge(panel, licenceStatus(state), state);
    if (review.superseded) el('p', t('Penghantaran ini telah digantikan oleh semakan lebih baharu.',
        'A newer submission replaced this revision.'), panel);
    if (review.reviewedAt) staffFields(panel, [
        [t('Disemak pada', 'Reviewed at'), staffDateTime(review.reviewedAt)],
        [t('Disemak oleh', 'Reviewed by'), review.reviewedBy],
        [t('Kaedah semakan', 'Review method'), staffLabel(licenceMethods, review.method)]
    ]);
    if (review.reason) {
        const note = bookingContentBlock(panel, t('Sebab diberikan kepada pelanggan', 'Reason shared with customer'), 'message');
        el('p', review.reason, note);
    }
    if (review.status === 'Approved') el('p', t('Semak kelayakan tempahan dan padankan identiti semasa serahan.',
        'Check booking eligibility and match the driver’s identity at handover.'), panel);
}

function renderLicenceDecision(dialog, panel, review, reload) {
    const policy = data.licencePolicy || {};
    if (review.approvalBlock) {
        const code = review.approvalBlock.reasonCode;
        const message = code === 'expiry' ? t('Lesen ini telah tamat tempoh.', 'This licence has expired.')
            : Object.hasOwn(licenceReasons, code) ? t(...licenceReasons[code]) : review.approvalBlock.reason;
        const block = el('p', t('Kelulusan tidak tersedia. ', 'Approval unavailable. ') + message, panel);
        block.className = 'licence-approval-block';
    }
    const requiresPolicyReason = (review.country && review.country !== 'MY' && policy.foreign === 'review')
        || (review.licenceType === 'Probationary' && policy.probationary === 'review');

    const form = el('form', undefined, panel);
    form.className = 'staff-form';
    const choices = el('fieldset', undefined, form);
    choices.className = 'licence-decision-options';
    el('legend', t('Pilih tindakan', 'Choose an outcome'), choices);
    for (const [key, label, hint] of [
        ['Approved', t('Luluskan lesen', 'Approve licence'), t('Sahkan butiran lesen yang telah disemak.', 'Accept the licence details you verified.')],
        ['Changes required', t('Minta pembetulan', 'Request a correction'), t('Beritahu pelanggan perkara yang perlu dibetulkan.', 'Tell the customer what to correct.')],
        ['Rejected', t('Tolak lesen', 'Reject licence'), t('Nyatakan syarat yang tidak dipenuhi.', 'Explain which requirement was not met.')]
    ]) {
        const choice = el('label', undefined, choices);
        const radio = el('input', undefined, choice);
        radio.type = 'radio';
        radio.name = 'decision';
        radio.value = key;
        radio.required = true;
        radio.disabled = key === 'Approved' && Boolean(review.approvalBlock);
        const copy = el('span', undefined, choice);
        el('strong', label, copy);
        el('small', hint, copy);
    }

    const updateMethod = renderLicenceMethods(dialog, form, review, policy);
    const reasonLabel = el('label', undefined, form);
    const reasonTitle = el('span', undefined, reasonLabel);
    const reason = el('textarea', undefined, reasonLabel);
    reason.rows = 3;
    reason.maxLength = 500;
    const hint = el('small', t('Pelanggan boleh membaca sebab ini.', 'The customer can read this reason.'), form);
    hint.className = 'licence-reason-hint';
    hint.id = 'licence-reason-hint';
    reason.setAttribute('aria-describedby', hint.id);
    const feedback = staffStatus(form);
    const save = el('button', t('Simpan keputusan', 'Save decision'), form);
    save.className = 'primary-button';

    function updateDecision() {
        const choice = new FormData(form).get('decision');
        const approving = choice === 'Approved';
        reason.required = Boolean(choice && (!approving || requiresPolicyReason));
        hint.hidden = reasonLabel.hidden = !reason.required;
        reasonTitle.textContent = approving
            ? t('Sebab lesen layak di bawah polisi pengendali', 'Why this licence qualifies under operator policy')
            : t('Sebab untuk pelanggan', 'Reason for customer');
        updateMethod(approving);
    }

    choices.onchange = updateDecision;
    updateDecision();
    form.onsubmit = event => {
        event.preventDefault();
        saveLicenceReview(dialog, save, feedback, 'staff-verify', {
            revision: review.revision, status: form.elements.decision.value, method: form.elements.method.value,
            reason: reason.required ? reason.value.replace(/\s+/g, ' ').trim() : ''
        }, reload, reason);
    };
}

function renderLicenceMethods(dialog, form, review, policy) {
    const fieldset = el('fieldset', undefined, form);
    fieldset.className = 'licence-methods';
    const legend = el('legend', undefined, fieldset);
    iconLabel(el('span', t('Kaedah semakan', 'Review method'), legend), 'shield');
    const cards = el('div', undefined, fieldset);
    cards.className = 'licence-method-grid';
    const photoEnabled = policy.remoteEvidence === 'on-request';
    const photoReady = photoEnabled && review.hasEvidence;
    const photoStatus = !photoEnabled ? t('Dimatikan oleh polisi pengendali.', 'Disabled by operator policy.')
        : photoReady ? t('Foto sedia disemak', 'Photo ready to review')
        : review.evidenceRequested ? t('Menunggu foto daripada pelanggan.', 'Waiting for the customer’s photo.')
        : t('Foto perlu diminta dahulu.', 'Request a photo first.');
    const malaysiaOnly = t('Untuk lesen keluaran Malaysia.', 'For Malaysian-issued licences.');
    const detailsOnly = t('Untuk pembetulan atau penolakan.', 'For corrections or rejections.');
    let detailsRadio;
    let detailsHint;
    for (const [key, description, disabled, status] of [
        ['Physical', t('Padankan nama, nombor, kelas dan tarikh tamat pada kad asal.', 'Match the name, number, class and expiry on the original card.'), false],
        ['MyJPJ', t('Padankan butiran dengan lesen dalam aplikasi MyJPJ pemandu.', 'Match the details in the driver’s live MyJPJ app.'), review.country !== 'MY', review.country !== 'MY' ? malaysiaOnly : ''],
        ['Remote evidence', t('Padankan butiran dengan foto lesen yang diminta.', 'Match the details against the requested licence photo.'), !photoReady, photoStatus],
        ['Manual review', t('Semak butiran yang diisi dalam penghantaran.', 'Check the details entered in the submission.'), false, detailsOnly]
    ]) {
        const card = el('label', undefined, cards);
        card.className = 'licence-method-card';
        const radio = el('input', undefined, card);
        radio.type = 'radio';
        radio.name = 'method';
        radio.value = key;
        radio.required = true;
        radio.disabled = disabled;
        const copy = el('span', undefined, card);
        const title = el('strong', staffLabel(licenceMethods, key), copy);
        title.id = 'licence-method-title-' + cards.childElementCount;
        const hint = el('small', description, copy);
        hint.id = title.id + '-hint';
        radio.setAttribute('aria-labelledby', title.id);
        radio.setAttribute('aria-describedby', hint.id);
        if (status) {
            const note = el('small', status, copy);
            note.id = title.id + '-status';
            note.className = 'licence-method-status';
            if (key === 'Remote evidence' && photoReady) note.dataset.tone = 'success';
            radio.setAttribute('aria-describedby', hint.id + ' ' + note.id);
            if (key === 'Manual review') {
                detailsRadio = radio;
                detailsHint = note;
            }
        }
    }
    if (photoEnabled) {
        const label = photoReady ? t('Pergi ke foto lesen', 'Go to licence photo')
            : review.evidenceRequested ? t('Pergi ke permintaan foto', 'Go to photo request')
            : t('Pergi ke borang permintaan foto', 'Go to photo request form');
        button(fieldset, label, () => {
            dialog.querySelector('[data-licence-section="evidence"] :is(button, textarea)')?.focus();
        });
    }
    return approving => {
        if (approving && detailsRadio.checked) detailsRadio.checked = false;
        detailsRadio.disabled = approving;
        detailsHint.textContent = approving ? t('Pilih kaedah pengesahan untuk kelulusan.', 'Choose a verification method for approval.') : detailsOnly;
    };
}

function renderLicenceEvidence(dialog, parent, review, reload) {
    const enabled = data.licencePolicy?.remoteEvidence === 'on-request';
    if (!review.reviewable && !review.hasEvidence && !review.evidenceRequested) return;

    const article = licenceReviewPanel(parent, 'evidence', t('Bukti lesen', 'Licence evidence'), 'image');
    if (!enabled) {
        el('p', t('Gunakan lesen fizikal asal atau paparan langsung MyJPJ yang berkenaan.',
            'Use the original physical licence or live MyJPJ where applicable.'), article);
        return;
    }
    if (review.evidenceReason) el('p', review.evidenceReason, article);
    if (review.hasEvidence) {
        badge(article, t('Foto diterima', 'Photo received'), 'Approved');
        const preview = el('div', undefined, article);
        const feedback = staffStatus(article);
        preview.className = 'licence-evidence-preview';
        const openLabel = t('Lihat bukti', 'View evidence');
        let stopComparison;
        const view = button(article, openLabel, async () => {
            if (preview.hasChildNodes()) {
                stopComparison?.();
                preview.replaceChildren();
                view.textContent = openLabel;
                view.setAttribute('aria-expanded', 'false');
                return;
            }
            view.disabled = true;
            staffFeedback(feedback, t('Memuatkan bukti…', 'Loading evidence…'));
            try {
                const proof = await api('staff-verify-evidence-view', { revision: review.revision });
                if (!dialog.open) return;
                if (typeof proof.image !== 'string' || !proof.image.startsWith('data:image/jpeg;base64,')) {
                    throw Error(t('Bukti ini tidak dapat dipaparkan.', 'This evidence could not be displayed.'));
                }
                const image = el('img', undefined, preview);
                image.alt = t('Bukti lesen yang dihantar oleh pelanggan', 'Licence evidence submitted by the customer');
                image.className = 'staff-evidence-image';
                image.src = proof.image;
                if (proof.expiresAt) el('p', t('Bukti tersedia sehingga ', 'Evidence available until ') + staffDateTime(proof.expiresAt), preview);
                stopComparison = licencePhotoComparison(dialog, preview, review, () => fetch(image.src).then(response => response.blob()));
                view.textContent = t('Sembunyikan bukti', 'Hide evidence');
                view.setAttribute('aria-expanded', 'true');
                staffFeedback(feedback);
            } catch (error) {
                staffFeedback(feedback, error.message, true);
            } finally {
                view.disabled = false;
            }
        });
        view.setAttribute('aria-expanded', 'false');
        return;
    }
    if (!review.reviewable) return;
    if (review.evidenceRequested) el('p', t('Menunggu pelanggan menghantar bukti.', 'Waiting for the customer to submit evidence.'), article);
    if (!review.evidenceRequested) el('p', t('Minta foto jika anda memerlukannya untuk semakan ini.',
        'Request a photo if you need it for this review.'), article);
    const form = el('form', undefined, article);
    form.className = 'staff-form';
    const label = el('label', t('Sebab bukti diperlukan', 'Why evidence is needed'), form);
    const reason = el('textarea', undefined, label);
    reason.required = true;
    reason.rows = 2;
    reason.maxLength = 500;
    reason.value = review.evidenceReason || '';
    const feedback = staffStatus(form);
    const save = el('button', review.evidenceRequested ? t('Kemas kini permintaan', 'Update evidence request') : t('Minta bukti', 'Request evidence'), form);
    save.className = 'primary-button';
    form.onsubmit = event => {
        event.preventDefault();
        return saveLicenceReview(dialog, save, feedback, 'staff-verify-evidence-request', { revision: review.revision, reason: reason.value.replace(/\s+/g, ' ').trim() }, reload, reason);
    };
}

function licencePhotoComparison(dialog, parent, review, getEvidence) {
    const result = el('div', undefined, parent);
    result.className = 'licence-photo-comparison';
    const status = staffStatus(result);
    const input = getEvidence ? null : el('input', undefined, parent);
    if (input) {
        input.type = 'file';
        input.accept = 'image/jpeg,image/png,image/webp';
        input.hidden = true;
        input.addEventListener('change', () => {
            const photo = input.files[0];
            input.value = '';
            if (photo) read(photo);
        });
    }
    const title = getEvidence ? t('Bandingkan teks foto', 'Compare photo text') : t('Bandingkan foto daripada peranti', 'Compare photo from device');
    let controller;
    const compare = button(parent, title, () => input ? input.click() : read());
    parent.insertBefore(compare, result);

    async function read(file) {
        if (compare.disabled) return;
        compare.disabled = true;
        result.replaceChildren(status);
        staffFeedback(status, t('Membaca foto dalam pelayar ini…', 'Reading the photo in this browser…'));
        controller = new AbortController();
        const abort = () => controller.abort();
        dialog.addEventListener('close', abort, { once: true });
        try {
            const { readLicencePhoto } = await import('../licence-scan.js?v=5');
            const photo = file || await getEvidence();
            const fields = await readLicencePhoto(photo, { signal: controller.signal });
            if (!result.isConnected || !dialog.open) return;
            if (!Object.keys(fields).length) {
                staffFeedback(status, t('Tiada medan dikenal pasti. Semak foto secara manual.', 'No fields were identified. Check the photo manually.'));
                return;
            }
            staffFeedback(status, t('Semak setiap padanan pada foto sebelum membuat keputusan.', 'Check each match against the photo before making a decision.'));
            const list = el('dl', undefined, result);
            for (const [key, label] of [
                ['driverName', t('Nama', 'Name')], ['licence', t('Nombor lesen', 'Licence number')], ['expiry', t('Tarikh tamat', 'Expiry')],
                ['country', t('Negara pengeluar', 'Issuing country')], ['licenceClass', t('Kelas lesen', 'Licence class')],
                ['licenceType', t('Jenis lesen', 'Licence type')]
            ]) {
                const row = el('div', undefined, list);
                el('dt', label, row);
                const detail = el('dd', undefined, row);
                const value = fields[key];
                if (!value) {
                    el('span', t('Tidak dapat dibaca', 'Unreadable'), detail);
                    continue;
                }
                const normalise = item => {
                    const text = String(item || '').normalize('NFKC').toUpperCase().trim();
                    if (key === 'licence') return text.replace(/[\s-]+/g, '');
                    if (key === 'licenceClass') return [...new Set(text.match(/[A-Z0-9]+/g))].sort().join(' ');
                    return text.replace(/\s+/g, ' ');
                };
                const match = normalise(value) === normalise(review[key]);
                const display = item => key === 'expiry' ? dateLabel(item) : key === 'licenceType' ? staffLabel(licenceTypes, item) : item || '—';
                const picked = key === 'licence' ? '••••' + (value.length > 4 ? value.slice(-4) : '') : display(value);
                el('strong', picked, detail);
                badge(detail, match ? t('Sepadan', 'Matches') : t('Semak perbezaan', 'Review difference'), match ? 'Approved' : 'Action required');
                if (!match) el('p', t('Dihantar: ', 'Submitted: ') + (key === 'licence' ? review.licenceMasked : display(review[key])), row);
            }
        } catch {
            if (result.isConnected && dialog.open && !controller.signal.aborted) staffFeedback(status, t('Foto tidak dapat dibaca. Semak secara manual.', 'The photo could not be read. Check it manually.'), true);
        } finally {
            dialog.removeEventListener('close', abort);
            compare.disabled = false;
        }
    }
    return () => controller?.abort();
}

async function saveLicenceReview(dialog, submit, feedback, action, payload, reload, reasonField) {
    if (dialog.dataset.saving) return;
    if ((reasonField.required && !payload.reason) || new TextEncoder().encode(payload.reason).length > 500) {
        staffFeedback(feedback, payload.reason ? t('Pendekkan sebab yang dimasukkan.', 'Shorten the reason you entered.')
            : t('Masukkan sebab untuk pelanggan.', 'Enter a reason for the customer.'), true);
        reasonField.focus();
        return;
    }
    dialog.dataset.saving = 'true';
    submit.disabled = true;
    staffFeedback(feedback, t('Menyimpan…', 'Saving…'));
    try {
        await api(action, payload);
        const message = action === 'staff-verify'
            ? t('Keputusan lesen disimpan.', 'Licence decision saved.')
            : t('Permintaan bukti disimpan.', 'Evidence request saved.');
        await reload(message, true);
    } catch (error) {
        if (!dialog.open) return;
        if (['licence.review_changed', 'licence.revision_missing'].includes(error.code) || error.status === 404) {
            await reload(t('Rekod telah berubah. Semak penghantaran terkini sebelum meneruskan.',
                'The record changed. Review the latest submission before continuing.'), true);
            return;
        }
        staffFeedback(feedback, Object.hasOwn(licenceReasons, error.code) ? t(...licenceReasons[error.code]) : error.message, true);
        submit.disabled = false;
        feedback.tabIndex = -1;
        feedback.focus();
    } finally {
        delete dialog.dataset.saving;
    }
}

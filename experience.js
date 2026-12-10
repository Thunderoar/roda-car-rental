(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const english = () => localStorage.getItem('roda-language') === 'en';
    const t = (ms, en) => english() ? en : ms;
    const labels = {
        missing: ['Belum dihantar', 'Not submitted'],
        pending: ['Dalam semakan', 'Under review'],
        verified: ['Disahkan', 'Verified'],
        action: ['Tindakan diperlukan', 'Action needed'],
        ineligible: ['Tidak layak', 'Not eligible'],
        expired: ['Tamat tempoh', 'Expired'],
        coverage: ['Lesen tidak meliputi perjalanan', 'Licence does not cover the trip']
    };

    function add(parent, tag, content, className) {
        const element = document.createElement(tag);
        if (content) element.textContent = content;
        if (className) element.className = className;
        parent.append(element);
        return element;
    }

    function action(parent, text, onClick, className = 'secondary-button') {
        const button = add(parent, 'button', text, className);
        button.type = 'button';
        button.addEventListener('click', onClick);
        return button;
    }

    const malaysianCalendar = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit' });
    function today() {
        const parts = Object.fromEntries(malaysianCalendar.formatToParts(new Date()).map(({ type, value }) => [type, value]));
        return [parts.year, parts.month, parts.day].join('-');
    }

    function formatDate(value) {
        if (!value) return '';
        const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
        const date = new Date(dateOnly ? value + 'T00:00:00+08:00' : value.replace(' ', 'T') + (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? '+08:00' : ''));
        if (!Number.isFinite(date.getTime())) return value;
        return new Intl.DateTimeFormat(english() ? 'en-MY' : 'ms-MY', {
            dateStyle: 'medium', ...(dateOnly ? {} : { timeStyle: 'short' }), timeZone: 'Asia/Kuala_Lumpur'
        }).format(date);
    }

    function expirySoon(expiry) {
        const remaining = (Date.parse(expiry) - Date.parse(today())) / 86400000;
        return remaining >= 0 && remaining <= 30;
    }

    function state(driver, trip = {}) {
        const raw = String(trip.status || driver?.status || '').toLowerCase().replace(/[_-]/g, ' ');
        if (['needs coverage', 'coverage required', 'coverage'].includes(raw)) return 'coverage';
        if (trip.reasonCode === 'review-deadline' || (driver?.expiry && driver.expiry < today())) return 'expired';
        if (['rejected', 'ineligible', 'not eligible'].includes(raw)) return 'ineligible';
        if (driver?.expiry && trip.end && driver.expiry < trip.end) return 'coverage';
        if (raw === 'expired') return 'expired';
        if (!driver && ['', 'missing'].includes(raw)) return 'missing';
        if (['changes required', 'action needed', 'action required'].includes(raw)) return 'action';
        if (driver && !trip.status) {
            if (!driver.country || !driver.licenceType || !driver.licenceClass) return 'action';
            const policy = trip.policy || {};
            if (driver.licenceType === 'Learner'
                || (driver.country !== 'MY' && policy.foreign === 'deny')
                || (driver.licenceType === 'Probationary' && policy.probationary === 'deny')) return 'ineligible';
            if (driver.country === 'MY') {
                const classes = driver.licenceClass.toUpperCase().split(/[^A-Z0-9]+/);
                if (!classes.includes('D') && (trip.manual || !classes.includes('DA'))) return 'ineligible';
            }
        }
        if (['approved', 'verified'].includes(raw)) return 'verified';
        if (raw === 'missing') return 'missing';
        return 'pending';
    }

    function nextStep(key, trip) {
        switch (key) {
            case 'missing':
                return t('Tambah lesen pemandu utama untuk dihantar kepada staf Roda.', 'Add the primary driver’s licence for Roda staff to review.');
            case 'pending':
                return trip.end
                    ? t('Hubungi Roda untuk mengatur semakan semua lesen sebelum waktu ambil.', 'Contact Roda to arrange a review of all driver licences before pickup.')
                    : t('Staf Roda sedang menyemak lesen anda. Semak halaman ini untuk keputusan.', 'Roda staff are reviewing your licence. Check this page for the outcome.');
            case 'verified':
                return trip.end
                    ? t('Lesen yang disahkan meliputi tarikh pulang yang dipilih.', 'The verified licence covers the selected return date.')
                    : t('Butiran lesen ini telah disemak oleh staf Roda.', 'Roda staff reviewed these licence details.');
            case 'action':
                return t('Semak maklum balas staf, kemas kini butiran lesen dan hantar semula.', 'Read the staff feedback, update the licence details and resubmit.');
            case 'ineligible':
                if (trip.driver?.licenceType === 'Learner' || trip.reasonCode === 'learner') {
                    return t('Lesen belajar tidak layak untuk sewaan. Gunakan lesen yang layak.', 'A learner licence is ineligible for rental. Use an eligible licence.');
                }
                if (trip.manual && trip.driver?.country === 'MY' && trip.driver?.licenceClass?.includes('DA')) {
                    return t('Lesen kelas DA meliputi kereta automatik. Pilih kereta automatik atau gunakan lesen kelas yang sesuai.', 'Class DA covers automatic cars. Choose an automatic car or use a licence in an appropriate class.');
                }
                return t('Semak kelas dan jenis lesen anda atau hubungi Roda untuk pilihan seterusnya.', 'Check your licence class and type or contact Roda for your options.');
            case 'expired':
                if (trip.reasonCode === 'review-deadline') {
                    return t('Tempoh semakan berakhir pada waktu pengambilan. Pilih tarikh sewaan baharu.', 'The review window ended at pickup time. Choose new rental dates.');
                }
                return t('Perbaharui lesen dan hantar butiran baharu kepada staf Roda.', 'Renew your licence and submit the updated details to Roda staff.');
            default:
                return t('Perbaharui lesen dan hantar butiran baharu, atau pilih tarikh pulang dalam tempoh sah lesen.', 'Renew and submit your updated licence, or choose a return date within its validity.');
        }
    }

    function handoverText(driver) {
        return driver?.country && driver.country !== 'MY'
            ? t('Semasa serahan, bawa lesen asal dan sebarang dokumen sokongan yang diminta oleh staf.', 'At handover, bring the original licence and any supporting documents requested by staff.')
            : t('Semasa serahan, tunjukkan lesen fizikal asal atau lesen digital secara langsung dalam MyJPJ apabila diterima oleh staf. Staf akan mengesahkan identiti dan kelas lesen sebelum menyerahkan kunci.', 'At handover, show the original physical licence or the live digital licence in MyJPJ where accepted by staff. Staff check your identity and licence class before handing over the keys.');
    }

    function privacy(parent) {
        const disclosure = add(parent, 'details', '', 'licence-privacy');
        window.rodaCustomerIcon(add(disclosure, 'summary', t('Privasi dan bantuan lesen', 'Licence privacy and help')), 'shield');
        add(disclosure, 'p', t(
            'Roda menggunakan butiran lesen untuk menyemak kelayakan sewaan dan mengesahkan pemandu sebelum serahan. Nombor lesen dipaparkan bertopeng dalam ringkasan. Anda boleh membuka butiran penuh melalui editor. Staf Roda yang diberi kuasa boleh mengakses maklumat untuk semakan.',
            'Roda uses licence details to check rental eligibility and verify drivers before handover. The licence number is masked in summaries. You can open your full details in the editor. Authorised Roda staff can access the information for review.'
        ));
        const link = add(disclosure, 'a', t('Hubungi Roda untuk bantuan atau permintaan data peribadi', 'Contact Roda for help or a personal data request'));
        link.href = document.querySelector('.help-box a[href^="tel:"]')?.href || '#licence-summary';
    }

    function fact(list, title, value, isDate = false) {
        if (!value) return;
        const row = add(list, 'div');
        add(row, 'dt', title);
        const detail = add(row, 'dd');
        if (isDate) add(detail, 'time', formatDate(value)).dateTime = value.replace(' ', 'T');
        else detail.textContent = value;
    }

    function evidenceForm(parent, driver) {
        const area = add(parent, 'div', '', 'licence-evidence');
        const hint = add(area, 'p');
        hint.textContent = driver.hasEvidence
            ? t('Bukti telah dihantar kepada staf Roda.', 'Your evidence was sent to Roda staff.')
            : t('Staf Roda meminta imej sokongan untuk semakan lesen ini.', 'Roda staff requested a supporting image for this licence review.');
        if (driver.evidenceReason) add(area, 'p', driver.evidenceReason);
        add(area, 'p', t('Roda menggunakan gambar ini untuk semakan tersebut. Gambar boleh diakses sehingga tujuh hari dan dipadam apabila staf selesai membuat semakan.',
            'Roda uses the photo for this review. It is available for up to seven days and removed when staff finish the review.'), 'licence-hint');
        if (driver.hasEvidence) return;
        const field = add(area, 'label', t('Gambar yang diminta (JPEG, PNG atau WebP, maksimum 1.5 MB)', 'Requested image (JPEG, PNG or WebP, maximum 1.5 MB)'));
        const input = add(field, 'input');
        input.type = 'file';
        input.accept = 'image/jpeg,image/png,image/webp';
        const message = add(area, 'p');
        message.setAttribute('role', 'status');
        const submit = action(area, t('Hantar bukti diminta', 'Send requested evidence'), async () => {
            const file = input.files[0];
            if (!file || !file.size || file.size > 1500000 || !input.accept.split(',').includes(file.type)) {
                message.textContent = t('Pilih gambar JPEG, PNG atau WebP yang tidak melebihi 1.5 MB.', 'Choose a JPEG, PNG or WebP image no larger than 1.5 MB.');
                return;
            }
            submit.disabled = true;
            message.textContent = t('Sedang menghantar bukti…', 'Sending evidence…');
            const source = URL.createObjectURL(file);
            try {
                const image = new Image();
                image.src = source;
                await image.decode();
                const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                const context = canvas.getContext('2d');
                context.fillStyle = '#fff';
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.drawImage(image, 0, 0, canvas.width, canvas.height);
                const result = await window.rodaApi('verify-evidence-submit', {
                    revision: driver.revision,
                    image: canvas.toDataURL('image/jpeg', 0.85)
                });
                input.value = '';
                message.textContent = t('Bukti telah dihantar.', 'Evidence sent.');
                const current = result.verification || { ...driver, hasEvidence: true };
                window.dispatchEvent(new CustomEvent('roda:licence-evidence-updated', { detail: current }));
                hint.textContent = t('Bukti telah dihantar kepada staf Roda.', 'Your evidence was sent to Roda staff.');
                field.remove();
                submit.remove();
            } catch (error) {
                message.textContent = window.rodaApiMessage(error, t('Bukti tidak dapat dihantar.', 'Could not send evidence.'), t(
                    'Penghantaran bukti belum dapat disahkan. Semak status lesen anda sebelum menghantar semula.',
                    'The evidence submission could not be confirmed. Check your licence status before submitting again.'
                ));
            } finally {
                URL.revokeObjectURL(source);
                submit.disabled = false;
            }
        });
    }

    function statusCard(parent, driver, settings = {}) {
        const { end, manual, reason, reasonCode, title, compact, edit, editKey, handoverCheckedAt, reviewDeadline, recordKey } = settings;
        const card = add(parent, 'section', '', 'licence-card' + (compact ? ' licence-card-compact' : ''));
        card.dataset.licenceComponent = '';
        const heading = window.rodaCustomerIcon(add(card, settings.headingTag || 'h3', title || t('Lesen memandu', 'Driving licence')), 'licence');
        heading.tabIndex = -1;
        const key = state(driver, settings);
        const chip = add(card, 'span', t(...labels[key]), 'licence-status');
        chip.dataset.state = key;
        const facts = add(card, 'dl', '', 'licence-facts');
        fact(facts, t('Pemandu', 'Driver'), driver?.driverName);
        if (!recordKey) {
            fact(facts, t('Nombor lesen', 'Licence number'), driver?.licenceMasked);
            fact(facts, t('Kelas lesen', 'Licence class'), driver?.licenceClass);
        }
        fact(facts, t('Sah hingga', 'Valid until'), driver?.expiry, true);
        if (recordKey) fact(facts, t('Semakan sebelum', 'Review deadline'), reviewDeadline, true);
        const recordFacts = recordKey ? document.createElement('dl') : facts;
        if (recordKey) {
            recordFacts.className = 'licence-facts';
            fact(recordFacts, t('Nombor lesen', 'Licence number'), driver?.licenceMasked);
            fact(recordFacts, t('Kelas lesen', 'Licence class'), driver?.licenceClass);
        }
        fact(recordFacts, t('Dihantar', 'Submitted'), driver?.submittedAt, true);
        fact(recordFacts, t('Disemak', 'Reviewed'), driver?.reviewedAt, true);
        fact(recordFacts, t('Disemak oleh', 'Reviewed by'), driver?.reviewedBy);
        if (!recordKey) fact(facts, t('Semakan sebelum', 'Review deadline'), reviewDeadline, true);
        fact(recordFacts, t('Lesen disemak semasa serahan', 'Licence checked at handover'), handoverCheckedAt, true);
        if (!facts.children.length) facts.remove();
        const feedback = reason || driver?.reason;
        if (feedback && ['action', 'ineligible'].includes(key) && (!reasonCode || ['changes-required', 'rejected'].includes(reasonCode))) {
            add(card, 'p', t('Maklum balas staf', 'Staff feedback'), 'licence-feedback-label');
            add(card, 'p', feedback);
        }
        if (!settings.readOnly && !(recordKey && key === 'verified')) {
            const message = reasonCode === 'missing-driver'
                ? t('Pautkan lesen pemandu utama kepada tempahan ini dalam butiran tempahan.', 'Attach the primary driver’s licence in the booking details.')
                : reasonCode === 'booking-approval' ? t('Lesen telah disahkan. Tunggu staf meluluskan tempahan sebelum membuat bayaran.', 'Your licence is verified. Wait for staff to approve the booking before paying.')
                    : nextStep(key, { end, manual, driver, reasonCode });
            add(card, 'p', message, 'licence-next');
        }
        if (!settings.readOnly && driver?.expiry && expirySoon(driver.expiry)) {
            add(card, 'p', t('Lesen ini akan tamat dalam masa 30 hari.', 'This licence expires within 30 days.'));
        }
        if (edit) {
            const actions = add(card, 'div', '', settings.prioritiseActions ? 'booking-review-actions' : 'licence-card-actions');
            const button = action(actions, key === 'missing' ? t('Tambah lesen', 'Add licence') : t('Lihat atau kemas kini butiran', 'View or update details'),
                edit, settings.prioritiseActions ? 'primary-button' : 'secondary-button');
            if (editKey) markInlineTrigger(button, editKey);
            if (settings.prioritiseActions) heading.after(actions);
        }
        if (settings.policy?.remoteEvidence === 'on-request' && driver?.evidenceRequested && driver.status === 'Pending' && !driver.superseded) {
            evidenceForm(card, driver);
        }
        const handover = settings.showHandover && !handoverCheckedAt;
        let record = card;
        if (recordKey && (recordFacts.children.length || handover)) {
            record = add(card, 'details', '', 'booking-drawer-disclosure booking-licence-record');
            record.dataset.bookingDisclosure = recordKey;
            window.rodaCustomerIcon(add(record, 'summary', t('Rekod lesen', 'Licence record')), 'history');
            if (recordFacts.children.length) record.append(recordFacts);
        }
        if (handover) add(record, 'p', handoverText(driver), 'licence-handover');
        if (settings.showPrivacy) privacy(card);
        return { card, key, heading };
    }

    const typeOptions = [
        ['Full', 'Lesen penuh', 'Full licence'],
        ['Probationary', 'Lesen percubaan', 'Probationary licence'],
        ['Learner', 'Lesen belajar', 'Learner licence'],
        ['Other', 'Jenis lain', 'Other type']
    ];
    const approvalTerms = {
        review: ['Lesen jenis ini akan disemak oleh staf.', 'Staff will review this licence type.'],
        allow: ['Lesen jenis ini boleh dipertimbangkan untuk sewaan.', 'This licence type may qualify for rental.'],
        deny: ['Lesen jenis ini tidak layak di bawah polisi sewaan Roda.', 'This licence type is ineligible under Roda’s rental policy.']
    };

    let editSession = null;

    function markInlineTrigger(button, key) {
        button.id = 'licence-edit-' + key;
        button.dataset.licenceEdit = '';
        button.setAttribute('aria-expanded', 'false');
    }

    function placeInlineEditor(session, trigger) {
        session.trigger = trigger;
        trigger.setAttribute('aria-expanded', 'true');
        trigger.setAttribute('aria-controls', session.editor.id);
        trigger.parentElement.after(session.editor);
    }

    function preserveInline(scope) {
        const session = editSession;
        if (!session || session.dock || !scope.contains(session.editor)) return () => {};
        const focus = session.editor.contains(document.activeElement) ? document.activeElement : null;
        return () => {
            if (editSession !== session) return;
            const trigger = $(session.trigger.id);
            if (!scope.contains(trigger)) {
                closeEditor(false);
                return;
            }
            placeInlineEditor(session, trigger);
            focus?.focus({ preventScroll: true });
        };
    }

    function dismissInline(scope) {
        if (editSession && !editSession.dock && scope.contains(editSession.editor)) closeEditor(false);
    }

    function closeEditor(restoreFocus = true) {
        const session = editSession;
        if (!session) return;
        editSession = null;
        const { editor, trigger } = session;
        session.scanning?.abort();
        if (session.scanUrl) URL.revokeObjectURL(session.scanUrl);
        if (session.dock) {
            editor.close();
            window.rodaCalendar.detachEditor(editor);
        }
        trigger.setAttribute('aria-expanded', 'false');
        trigger.removeAttribute('aria-controls');
        editor.remove();
        editor.replaceChildren();
        if (restoreFocus && trigger.isConnected) {
            trigger.focus({ preventScroll: true });
            if (!session.dock) trigger.scrollIntoView({ block: 'nearest' });
        }
    }

    function dismissDocked(restoreFocus = false) {
        if (!editSession?.dock) return false;
        if (!restoreFocus || !editSession.saving) closeEditor(restoreFocus);
        return true;
    }

    function profilePortrait(parent) {
        const panel = add(parent, 'div', '', 'licence-portrait');
        const portrait = add(panel, 'span', '', 'licence-avatar');
        const copy = add(panel, 'div');
        add(copy, 'strong', t('Gambar profil', 'Profile photo'));
        add(copy, 'p', t('Staf Roda boleh melihat gambar profil akaun semasa semakan lesen.', 'Roda staff can see your account profile photo during licence review.'));
        const change = action(copy, t('Pilih gambar', 'Choose photo'), () => $('profile-image-input').click());
        change.dataset.licenceAvatarChange = '';
        const remove = action(copy, t('Buang gambar', 'Remove photo'), () => window.rodaSaveProfilePhoto(''));
        remove.dataset.licenceAvatarRemove = '';
        portrait.dataset.licenceAvatar = '';
        syncProfilePortrait(panel);
    }

    function syncProfilePortrait(scope = document) {
        const image = $('profile-avatar-button').querySelector('img');
        for (const portrait of scope.querySelectorAll('[data-licence-avatar]')) {
            portrait.replaceChildren(image ? image.cloneNode() : (window.rodaCurrentUser?.name?.trim().charAt(0).toUpperCase() || 'R'));
        }
        for (const change of scope.querySelectorAll('[data-licence-avatar-change]')) {
            change.textContent = image ? t('Tukar gambar', 'Change photo') : t('Pilih gambar', 'Choose photo');
        }
        for (const remove of scope.querySelectorAll('[data-licence-avatar-remove]')) remove.hidden = !image;
    }

    window.addEventListener('roda:profile-photo-updated', () => syncProfilePortrait());

    function renderLicenceScan(parent, session, fields, applyFields) {
        const region = add(parent, 'section', '', 'licence-scan');
        const title = add(region, 'h4', t('Isi daripada foto lesen', 'Fill from a licence photo'));
        title.id = 'licence-scan-title';
        region.setAttribute('aria-labelledby', title.id);
        add(region, 'p', t('Pilih foto yang jelas dengan semua tepi kad kelihatan. Foto ini dibaca dalam pelayar anda.',
            'Use a clear photo with all four edges visible. Your browser reads the photo on this device.'));
        const controls = add(region, 'div', '', 'licence-scan-actions');
        const input = add(controls, 'input');
        input.type = 'file';
        input.accept = 'image/jpeg,image/png,image/webp';
        input.hidden = true;
        const choose = action(controls, t('Pilih foto lesen', 'Choose licence photo'), () => input.click());
        choose.id = 'licence-editor-photo';
        const rotate = action(controls, t('Putar foto', 'Rotate photo'), () => {
            session.scanRotation = ((session.scanRotation || 0) + 90) % 360;
            clearResult();
            drawPhoto();
        });
        const scan = action(controls, t('Baca foto', 'Read photo'), read, 'primary-button');
        const remove = action(controls, t('Buang foto', 'Remove photo'), () => {
            setPhoto(null);
            choose.focus();
        });
        remove.setAttribute('aria-label', t('Buang foto lesen', 'Remove licence photo'));
        const viewport = add(region, 'div', '', 'licence-scan-preview');
        const preview = add(viewport, 'img');
        preview.alt = t('Pratonton foto lesen yang dipilih', 'Preview of the selected licence photo');
        const status = add(region, 'p', '', 'licence-scan-status');
        status.setAttribute('role', 'status');
        const result = add(region, 'div');

        function clearResult() {
            session.scanning?.abort();
            session.scanning = null;
            session.scanResult = null;
            result.replaceChildren();
            status.textContent = '';
            scan.disabled = false;
        }
        function setPhoto(file) {
            clearResult();
            if (session.scanUrl) URL.revokeObjectURL(session.scanUrl);
            session.scanPhoto = file;
            session.scanUrl = file ? URL.createObjectURL(file) : '';
            session.scanRotation = 0;
            drawPhoto();
        }
        function drawPhoto() {
            if (session.scanUrl) preview.src = session.scanUrl;
            else preview.removeAttribute('src');
            const angle = session.scanRotation || 0;
            viewport.dataset.sideways = String(angle % 180 !== 0);
            preview.style.rotate = angle + 'deg';
            viewport.hidden = rotate.hidden = scan.hidden = remove.hidden = !session.scanPhoto;
            choose.textContent = session.scanPhoto ? t('Ganti foto', 'Replace photo') : t('Pilih foto lesen', 'Choose licence photo');
            controls.dataset.hasPhoto = String(Boolean(session.scanPhoto));
        }
        input.addEventListener('change', () => {
            const file = input.files[0];
            input.value = '';
            if (!file) return;
            if (file.size > 16 * 1024 * 1024 || (file.type && !/^image\/(jpeg|png|webp)$/.test(file.type))) {
                status.textContent = t('Pilih JPEG, PNG atau WebP sehingga 16 MB.', 'Choose a JPEG, PNG or WebP photo up to 16 MB.');
                return;
            }
            setPhoto(file);
        });
        async function read() {
            if (session.saving || !session.scanPhoto) return;
            clearResult();
            const controller = new AbortController();
            session.scanning = controller;
            scan.disabled = true;
            status.textContent = t('Menyediakan pembaca foto…', 'Preparing the photo reader…');
            const reading = t('Membaca foto', 'Reading photo');
            try {
                const { readLicencePhoto } = await import('./licence-scan.js?v=5');
                const found = await readLicencePhoto(session.scanPhoto, {
                    signal: controller.signal, rotation: session.scanRotation,
                    onProgress: fraction => {
                        if (!controller.signal.aborted) status.textContent = reading + ' · ' + Math.round(fraction * 100) + '%';
                    }
                });
                if (controller.signal.aborted) return;
                session.scanResult = found;
                drawResult();
            } catch {
                if (!controller.signal.aborted) status.textContent = t('Foto tidak dapat dibaca. Cuba foto lain atau taip butiran secara manual.',
                    'The photo could not be read. Try another photo or enter the details manually.');
            } finally {
                if (session.scanning === controller) {
                    session.scanning = null;
                    scan.disabled = false;
                }
            }
        }
        function drawResult() {
            if (!session.scanResult) return;
            const found = Object.entries(session.scanResult);
            if (!found.length) {
                status.textContent = t('Tiada medan yang dapat dikenal pasti. Cuba foto yang lebih jelas atau isi secara manual.',
                    'No fields could be identified. Try a clearer photo or enter the details manually.');
                return;
            }
            status.textContent = t('Semak cadangan pada foto, pilih medan untuk disalin dan isi medan kosong secara manual.', 'Check the suggestions against the photo, choose which fields to copy, and fill in any blanks manually.');
            const options = add(result, 'fieldset', '', 'licence-scan-results');
            add(options, 'legend', t('Cadangan daripada foto', 'Suggestions from photo'));
            const selected = new Map();
            for (const [name, value] of found) {
                const option = add(options, 'label');
                const check = add(option, 'input');
                check.type = 'checkbox';
                check.checked = !fields[name].current() || fields[name].current() === value;
                selected.set(name, check);
                const copy = add(option, 'span');
                add(copy, 'strong', fields[name].label);
                add(copy, 'span', fields[name].display?.(value) || value);
                if (name === 'expiry' && value < today()) add(copy, 'small', t('Tarikh ini telah berlalu.', 'This date has passed.'), 'licence-scan-expired');
            }
            const apply = action(result, t('Salin medan dipilih', 'Copy selected fields'), () => {
                if (session.saving) return;
                applyFields(Object.fromEntries(found.filter(([name]) => selected.get(name).checked)));
                status.textContent = t('Cadangan disalin. Semak semua butiran sebelum menyimpan.', 'Suggestions copied. Check all details before saving.');
            });
            const toggleApply = () => { apply.disabled = ![...selected.values()].some(check => check.checked); };
            options.addEventListener('change', toggleApply);
            toggleApply();
        }
        drawPhoto();
        drawResult();
    }

    function renderEditor(session, preserve = false) {
        const { editor } = session;
        const focused = editor.contains(document.activeElement) ? document.activeElement : null;
        const privacyOpen = editor.querySelector('.licence-privacy')?.open;
        const old = session.form;
        const draft = preserve && old ? Object.fromEntries([...old.elements].filter(element => element.name).map(element => [element.name, element.value])) : session.draft;
        session.scanning?.abort();
        session.scanning = null;
        editor.replaceChildren();
        session.form = null;
        const header = add(editor, 'header', '', 'booking-car-editor-header');
        const heading = window.rodaCustomerIcon(add(header, session.dock ? 'h2' : session.booking ? 'h5' : 'h3', session.title()), 'licence');
        heading.id = 'licence-editor-title';
        heading.tabIndex = -1;
        const dismiss = action(header, session.dock ? '×' : t('Tutup', 'Close'), () => closeEditor(), session.dock ? 'icon-button' : 'secondary-button');
        dismiss.id = 'licence-editor-close';
        dismiss.setAttribute('aria-label', t('Tutup editor lesen', 'Close licence editor'));
        dismiss.disabled = session.saving;
        if (session.booking && session.mode === 'primary') {
            add(editor, 'p', t('Simpan perubahan, kemudian pautkan lesen ini pada tempahan.',
                'Save your changes, then attach this licence to the booking.'), 'licence-hint');
        }
        const message = add(editor, 'p', session.notice?.() || '', 'licence-editor-message');
        message.setAttribute('role', 'status');
        const restoreFocus = () => {
            if (focused) ($(focused.id) || heading).focus({ preventScroll: true });
        };
        if (!draft) {
            if (session.loadFailed) {
                const retry = action(editor, t('Cuba lagi', 'Try again'), () => loadEditor(session));
                retry.id = 'licence-editor-retry';
            }
            restoreFocus();
            return;
        }
        const form = add(editor, 'form');
        session.form = form;
        if (session.mode === 'primary' && !session.dock && !session.booking) profilePortrait(form);
        const fields = add(form, 'div', '', 'form-grid');
        const fieldLabels = {};
        const field = (name, label, attributes = {}, options) => {
            fieldLabels[name] = label;
            const row = add(fields, 'div', '', 'form-field');
            const labelNode = add(row, 'label', label);
            const fieldNode = add(row, options ? 'select' : 'input');
            fieldNode.id = 'licence-editor-' + name;
            fieldNode.name = name;
            labelNode.htmlFor = fieldNode.id;
            Object.assign(fieldNode, attributes);
            if (options) {
                for (const [value, ms, en] of options) fieldNode.add(new Option(t(ms, en), value));
            }
            fieldNode.value = draft[name] ?? '';
            return fieldNode;
        };
        const driverName = field('driverName', t('Nama seperti pada lesen', 'Name as shown on the licence'), { required: true, maxLength: 120, autocomplete: 'off' });
        driverName.autofocus = Boolean(session.dock);
        const licence = field('licence', t('Nombor lesen', 'Licence number'), { required: true, maxLength: 80, autocomplete: 'off', spellcheck: false });
        const expiry = field('expiry', t('Tarikh tamat lesen', 'Licence expiry date'), { type: 'date', required: true });
        const jurisdiction = field('jurisdiction', t('Tempat lesen dikeluarkan', 'Where the licence was issued'), { required: true }, [
            ['', 'Pilih tempat', 'Choose where'], ['MY', 'Malaysia', 'Malaysia'], ['foreign', 'Luar Malaysia', 'Outside Malaysia']
        ]);
        jurisdiction.value = draft.jurisdiction || (draft.country ? (draft.country === 'MY' ? 'MY' : 'foreign') : '');
        const country = field('country', t('Kod negara pengeluar (dua huruf)', 'Issuing country code (two letters)'), {
            maxLength: 2, pattern: '[A-Za-z]{2}', placeholder: 'SG', autocomplete: 'off'
        });
        const type = field('licenceType', t('Jenis lesen', 'Licence type'), { required: true }, [['', 'Pilih jenis lesen', 'Choose a licence type'], ...typeOptions]);
        const localClass = field('localClass', t('Kelas lesen Malaysia', 'Malaysian licence class'), {}, [
            ['', 'Pilih kelas', 'Choose a class'], ['D', 'D · Manual dan automatik', 'D · Manual and automatic'],
            ['DA', 'DA · Automatik', 'DA · Automatic'], ['Other', 'Kelas lain', 'Other class']
        ]);
        localClass.value = draft.localClass || (['D', 'DA', ''].includes(draft.licenceClass || '') ? draft.licenceClass || '' : 'Other');
        const licenceClass = field('licenceClass', t('Kelas seperti pada lesen', 'Class as shown on the licence'), { maxLength: 24, autocomplete: 'off' });
        const policyHint = add(form, 'p', '', 'licence-hint');

        function showField(input, show, required = show) {
            input.closest('.form-field').hidden = !show;
            input.disabled = !show;
            input.required = required;
        }

        function updateFields() {
            const foreign = jurisdiction.value === 'foreign';
            const local = jurisdiction.value === 'MY';
            showField(type, local || foreign);
            showField(country, foreign);
            showField(localClass, local);
            showField(licenceClass, foreign || (local && localClass.value === 'Other'));
            const decision = foreign ? session.policy.foreign : type.value === 'Probationary' ? session.policy.probationary : '';
            policyHint.textContent = type.value === 'Learner' ? t('Lesen belajar tidak layak untuk sewaan.', 'A learner driving licence is ineligible for rental.')
                : decision && approvalTerms[decision] ? t(...approvalTerms[decision]) : '';
            policyHint.hidden = !policyHint.textContent;
        }

        for (const select of [jurisdiction, type, localClass]) select.addEventListener('change', updateFields);
        updateFields();
        const scanArea = document.createElement('div');
        fields.before(scanArea);
        const currentClass = () => jurisdiction.value === 'MY' && ['D', 'DA'].includes(localClass.value) ? localClass.value : licenceClass.value;
        renderLicenceScan(scanArea, session, {
            driverName: { label: fieldLabels.driverName, current: () => driverName.value.trim() },
            licence: { label: fieldLabels.licence, current: () => licence.value.trim() },
            expiry: { label: fieldLabels.expiry, current: () => expiry.value, display: formatDate },
            country: { label: t('Negara pengeluar', 'Issuing country'), current: () => jurisdiction.value === 'MY' ? 'MY' : country.value.trim().toUpperCase() },
            licenceClass: { label: t('Kelas lesen', 'Licence class'), current: currentClass },
            licenceType: { label: fieldLabels.licenceType, current: () => type.value, display: value => [...type.options].find(option => option.value === value)?.text }
        }, suggestions => {
            const category = suggestions.licenceClass || currentClass();
            for (const input of [driverName, licence, expiry, type]) {
                if (suggestions[input.name]) input.value = suggestions[input.name];
            }
            if (suggestions.country) {
                jurisdiction.value = suggestions.country === 'MY' ? 'MY' : 'foreign';
                country.value = suggestions.country === 'MY' ? '' : suggestions.country;
            }
            if (suggestions.licenceClass || suggestions.country) {
                localClass.value = ['D', 'DA', ''].includes(category) ? category : 'Other';
                licenceClass.value = category;
            }
            updateFields();
        });
        privacy(form);
        const privacyDetails = form.querySelector('.licence-privacy');
        privacyDetails.open = Boolean(privacyOpen);
        privacyDetails.querySelector('summary').id = 'licence-editor-privacy';
        const controls = add(form, 'div', '', 'licence-editor-actions');
        const cancel = action(controls, t('Batal', 'Cancel'), () => closeEditor());
        cancel.id = 'licence-editor-cancel';
        const submit = add(controls, 'button', session.dock && session.mode === 'additional' ? t('Guna pemandu ini', 'Use this driver')
            : t('Simpan butiran', 'Save details'), 'primary-button');
        submit.id = 'licence-editor-save';
        submit.type = 'submit';
        cancel.disabled = submit.disabled = session.saving;
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (session.saving) return;
            const values = Object.fromEntries(new FormData(form));
            const details = {
                driverName: values.driverName.trim(),
                licence: values.licence.trim(),
                expiry: values.expiry,
                country: jurisdiction.value === 'MY' ? 'MY' : country.value.trim().toUpperCase(),
                licenceClass: (localClass.disabled || localClass.value === 'Other' ? licenceClass.value : localClass.value).trim(),
                licenceType: type.value
            };
            if (!details.driverName || !details.licence || !details.licenceClass || (jurisdiction.value === 'foreign' && details.country === 'MY')) {
                session.notice = () => t('Semak nama, nombor lesen, negara pengeluar dan kelas lesen.', 'Check the driver name, licence number, issuing country and licence class.');
                message.textContent = session.notice();
                return;
            }
            session.saving = true;
            dismiss.disabled = cancel.disabled = submit.disabled = true;
            session.notice = () => t('Sedang menyimpan…', 'Saving…');
            message.textContent = session.notice();
            try {
                const result = await session.save(details);
                if (session === editSession) {
                    closeEditor();
                    session.saved(result);
                }
            } catch (error) {
                if (session !== editSession) return;
                session.notice = () => error.localMessage || window.rodaApiMessage(error, t('Butiran tidak dapat disimpan.', 'Could not save the details.'), t(
                    'Kemas kini belum dapat disahkan. Semak status lesen sebelum menyimpan semula.',
                    'The update could not be confirmed. Check your licence status before saving again.'
                ));
                message.textContent = session.notice();
                const currentMessage = editor.querySelector('[role="status"]');
                if (currentMessage !== message) currentMessage.textContent = session.notice();
            } finally {
                session.saving = false;
                for (const button of editor.querySelectorAll('header button, .licence-editor-actions button')) button.disabled = false;
            }
        });
        restoreFocus();
    }

    function openEditor({ trigger, summary, policy = {}, mode = 'primary', draft = {}, onSave, onSaved, name = '' }) {
        if (editSession?.saving) return;
        if (editSession?.trigger === trigger) {
            closeEditor();
            return;
        }
        const dock = trigger.closest('#booking-modal .booking-modal-layout');
        const booking = trigger.closest('.booking-inline-details');
        if (!dock && !trigger.hasAttribute('data-licence-edit')) return;
        closeEditor(false);
        if (dock) window.rodaCloseBookingEditors();
        const editor = document.createElement(dock ? 'dialog' : 'section');
        editor.id = 'licence-editor';
        editor.className = dock ? 'journey-dialog licence-editor booking-editor-panel' : 'licence-inline-editor';
        editor.dataset.licenceComponent = '';
        editor.setAttribute('aria-labelledby', 'licence-editor-title');
        const session = {
            editor, trigger, policy, mode, dock, booking, summary, name,
            title: () => mode === 'additional' ? t('Butiran pemandu tambahan', 'Additional driver details')
                : booking ? t('Butiran lesen profil', 'Profile licence details')
                    : t('Butiran lesen memandu', 'Driving licence details'),
            draft: summary ? null : { driverName: name, ...draft },
            save: mode === 'additional' ? onSave : details => window.rodaApi('verify-submit', { ...details, revision: summary?.revision }),
            saved: result => {
                if (mode === 'primary') {
                    onSaved?.(result.verification);
                    window.dispatchEvent(new CustomEvent('roda:licence-updated', { detail: result.verification }));
                } else onSaved?.();
            }
        };
        editSession = session;
        const cancel = event => {
            event.preventDefault();
            if (!session.saving) closeEditor();
        };
        editor.addEventListener('cancel', cancel);
        editor.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !event.defaultPrevented) cancel(event);
        });
        if (summary) loadEditor(session);
        else renderEditor(session);
        if (dock) {
            trigger.setAttribute('aria-controls', editor.id);
            window.rodaCalendar.attachEditor(dock, editor, trigger);
            editor.show();
            editor.scrollIntoView({ block: 'nearest' });
        } else {
            placeInlineEditor(session, trigger);
            const heading = $('licence-editor-title');
            heading.focus({ preventScroll: true });
            heading.scrollIntoView({ block: 'nearest' });
        }
    }

    async function loadEditor(session) {
        session.loadFailed = false;
        session.notice = () => t('Memuatkan butiran peribadi…', 'Loading private details…');
        renderEditor(session);
        try {
            const result = await window.rodaApi('verify-details', { revision: session.summary.revision });
            if (session !== editSession) return;
            session.draft = { driverName: session.name, ...result.verification };
            session.notice = null;
            renderEditor(session);
            if (session.dock) session.form.elements.driverName.focus({ preventScroll: true });
        } catch (error) {
            if (session !== editSession) return;
            session.loadFailed = true;
            session.notice = () => window.rodaApiMessage(error, t('Butiran lesen tidak dapat dimuatkan.', 'Could not load licence details.'));
            renderEditor(session);
        }
    }

    const profile = $('licence-summary');
    let profileRequest;
    let profileData;
    let profileError;

    function drawProfile() {
        const restoreInline = preserveInline(profile);
        const focused = profile.contains(document.activeElement) && document.activeElement.hasAttribute('data-licence-edit');
        profile.replaceChildren();
        if (profileData) {
            const { verification, licencePolicy } = profileData;
            statusCard(profile, verification, {
                headingTag: 'h2', showPrivacy: true, showHandover: true, policy: licencePolicy,
                editKey: 'profile',
                edit: event => openEditor({
                    trigger: event.currentTarget, summary: verification, policy: licencePolicy,
                    name: window.rodaCurrentUser?.name
                })
            });
        }
        if (profileError) {
            add(profile, 'p', window.rodaApiMessage(profileError)).setAttribute('role', 'status');
            action(profile, t('Cuba lagi', 'Try again'), window.rodaDetails);
        } else if (!profileData && profileRequest) {
            add(profile, 'p', t('Memuatkan status lesen…', 'Loading licence status…')).setAttribute('role', 'status');
        }
        restoreInline();
        if (focused) $('licence-edit-profile')?.focus({ preventScroll: true });
    }

    window.rodaDetails = function () {
        const user = window.rodaCurrentUser;
        if (!$('profile-view').classList.contains('active') || !user) return;
        if (profileRequest) return profileRequest;
        let changed = Boolean(profileError);
        profileError = null;
        const request = (async () => {
            try {
                const data = await window.rodaApi('licence-profile');
                if (profileRequest === request && user === window.rodaCurrentUser && JSON.stringify(data) !== JSON.stringify(profileData)) {
                    profileData = data;
                    changed = true;
                }
            } catch (error) {
                if (profileRequest === request && user === window.rodaCurrentUser) profileError = error;
            } finally {
                if (profileRequest === request) {
                    profileRequest = null;
                    if (user === window.rodaCurrentUser && (changed || profileError)) drawProfile();
                }
            }
        })();
        profileRequest = request;
        if (!profileData) drawProfile();
        return request;
    };

    window.addEventListener('roda:licence-updated', event => {
        profileRequest = null;
        profileError = null;
        if (!profileData) {
            window.rodaDetails();
            return;
        }
        profileData.verification = event.detail;
        drawProfile();
    });
    function resetProfile() {
        profileRequest = profileData = profileError = null;
        profile.replaceChildren();
        closeEditor();
    }
    window.addEventListener('roda:logout', resetProfile);
    window.addEventListener('roda:authenticated', () => {
        resetProfile();
        window.rodaDetails();
    });
    $('language-toggle').addEventListener('change', () => queueMicrotask(() => {
        drawProfile();
        if (editSession) renderEditor(editSession, true);
    }));

    function bookingLicence(parent, booking, data, { compact = false, refresh, prioritiseActions = false } = {}) {
        const review = booking.licence;
        if (!review) return;
        const terminal = ['Dibatalkan', 'Ditolak', 'Selesai'].includes(booking.status);
        const driver = review.drivers?.[0];
        const trip = { end: booking.end_date, manual: booking.transmission === 'Manual' };
        const { card } = statusCard(parent, driver, {
            ...trip, headingTag: 'h4', title: t('Pemandu utama', 'Primary driver'), recordKey: 'licence-primary',
            status: review.status, reason: review.reason, reasonCode: review.reasonCode,
            reviewDeadline: review.reviewDeadline, compact, readOnly: terminal, prioritiseActions,
            showHandover: !compact && !terminal, handoverCheckedAt: review.handoverCheckedAt,
            policy: compact || Number(driver?.revision) !== Number(data.verification?.revision) ? {} : data.licencePolicy
        });
        if (compact) return;
        const needsCorrection = summary => ['Changes required', 'Rejected', 'Expired'].includes(summary?.status);
        for (const extra of review.drivers?.slice(1) || []) {
            const additional = statusCard(parent, extra, {
                ...trip, headingTag: 'h4', title: t('Pemandu tambahan', 'Additional driver'), compact: true,
                recordKey: 'licence-extra-' + extra.slot, readOnly: terminal,
                status: extra.status, reasonCode: extra.reasonCode, policy: data.licencePolicy, prioritiseActions,
                editKey: 'booking-driver-' + extra.slot,
                edit: !terminal && review.canReplace ? event => openEditor({
                    trigger: event.currentTarget, summary: extra, policy: data.licencePolicy, mode: 'additional',
                    onSave: async details => {
                        await window.rodaApi('booking-licence-update', {
                            id: booking.id, revision: extra.revision, driverChange: { slot: extra.slot, details }
                        });
                    },
                    onSaved: refresh
                }) : undefined
            });
            if (prioritiseActions && driver && !needsCorrection(driver) && needsCorrection(extra)) {
                parent.insertBefore(additional.card, card);
            }
        }
        if (terminal || !review.canReplace) return;
        const { verification, licencePolicy } = data;
        const actions = add(card, 'div', '', 'booking-review-actions');
        const profileActionText = current => current
            ? t('Lihat atau kemas kini lesen profil', 'View or update your profile licence')
            : t('Tambah lesen dalam profil', 'Add a licence to your profile');
        const editProfile = action(actions, profileActionText(verification), event => openEditor({
            trigger: event.currentTarget, summary: data.verification, policy: licencePolicy, name: window.rodaCurrentUser?.name,
            onSaved: updated => {
                data.verification = updated;
                editProfile.textContent = profileActionText(updated);
                message.textContent = t('Butiran lesen profil disimpan.', 'Profile licence details saved.');
                syncAttach();
            }
        }));
        markInlineTrigger(editProfile, 'booking-profile');
        const message = add(card, 'p');
        message.setAttribute('role', 'status');
        const replace = action(actions, t('Guna lesen profil terkini untuk tempahan ini', 'Use the current profile licence for this booking'), async () => {
            replace.disabled = true;
            try {
                await window.rodaApi('booking-licence-update', { id: booking.id, revision: data.verification.revision });
                message.textContent = t('Lesen tempahan telah dikemas kini.', 'The booking licence was updated.');
                await refresh?.();
            } catch (error) {
                message.textContent = window.rodaApiMessage(error, t('Lesen tempahan tidak dapat dikemas kini.', 'Could not update the booking licence.'), t(
                    'Kemas kini belum dapat disahkan. Buka semula tempahan untuk menyemak status lesen.',
                    'The update could not be confirmed. Reopen the booking to check the licence status.'
                ));
                replace.disabled = false;
            }
        });
        if (prioritiseActions) actions.prepend(replace);
        const record = card.querySelector('.booking-licence-record');
        if (record) record.before(actions, message);
        function syncAttach() {
            const current = data.verification;
            replace.hidden = !current || current.revision === driver?.revision;
            replace.disabled = !!current && !['pending', 'verified'].includes(state(current, { ...trip, policy: licencePolicy }));
            if (prioritiseActions) {
                const canAttach = !replace.hidden && !replace.disabled;
                replace.className = canAttach ? 'primary-button' : 'secondary-button';
                editProfile.className = canAttach ? 'secondary-button' : 'primary-button';
            }
        }
        syncAttach();
    }

    const statusLabel = (driver, trip) => t(...labels[state(driver, trip)]);
    window.rodaLicence = { statusCard, state, statusLabel, openEditor, dismissDocked, dismissInline, preserveInline, handoverText, action, bookingLicence };
})();

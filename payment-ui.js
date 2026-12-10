(() => {
    'use strict';

    const english = () => localStorage.getItem('roda-language') === 'en';
    const t = (ms, en) => english() ? en : ms;
    const methodNames = { Cash: ['Tunai', 'Cash'], Bank: ['Pindahan bank', 'Bank transfer'], QR: ['DuitNow QR', 'DuitNow QR'] };
    const receiptTypes = ['image/png', 'image/jpeg'];
    const qrSource = data => /^data:image\/(?:png|jpeg);base64,/i.test(data?.qr || '') ? data.qr : '';
    const readReceipt = async file => {
        if (!file || !file.size || file.size > 2000000 || !receiptTypes.includes(file.type)) {
            throw new Error(t('Muat naik resit PNG atau JPEG (maksimum 2 MB).', 'Upload a PNG or JPEG receipt (maximum 2 MB).'));
        }
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error(t('Resit tidak dapat dibaca.', 'The receipt could not be read.')));
            reader.readAsDataURL(file);
        });
    };

    function hasReceipt(payment) {
        return Boolean(payment.receipt || Number(payment.has_receipt));
    }

    async function downloadReceipt(payment) {
        const receipt = payment.receipt || (await window.rodaApi('payment-receipt', { id: payment.id })).receipt;
        if (!/^data:image\/(?:png|jpeg);base64,/i.test(receipt || '')) {
            throw new Error(t('Bukti bayaran tidak dapat dimuat turun.', 'Could not download the payment proof.'));
        }
        const link = document.createElement('a');
        link.href = receipt;
        link.download = 'payment-proof-' + payment.id + (/^data:image\/jpeg/i.test(receipt) ? '.jpg' : '.png');
        link.click();
    }

    function openPaymentEditor(parent, { booking, rejected, onRefresh, onClose }) {
        const root = document.createElement('div');
        root.className = 'booking-payment-editor';
        parent.append(root);
        const texts = new Map();
        function add(tag, container, label, className) {
            const element = document.createElement(tag);
            if (className) element.className = className;
            if (label) {
                texts.set(element, label);
                element.textContent = t(...label);
            }
            container.append(element);
            return element;
        }
        function button(container, label, click) {
            const element = add('button', container, label, 'secondary-button');
            element.type = 'button';
            element.addEventListener('click', click);
            return element;
        }
        const money = cents => 'RM ' + (cents / 100).toFixed(2);
        const heading = window.rodaCustomerIcon(add('h4', root, ['Atur bayaran', 'Arrange payment']), 'payment');
        heading.tabIndex = -1;
        const message = add('p', root, null, 'booking-payment-message');
        message.setAttribute('role', 'status');
        const body = add('div', root);
        const actions = add('div', root, null, 'booking-payment-editor-actions');
        const close = button(actions, ['Kembali ke ringkasan', 'Back to summary'], () => {
            root.remove();
            onClose();
        });
        const refreshText = ['Semak rekod bayaran', 'Check payment records'];
        let notice;
        let draw;
        function show(label, error = false) {
            notice = label;
            message.textContent = label ? t(...label) : '';
            message.toggleAttribute('data-error', error);
        }
        root.addEventListener('roda:translate', () => {
            for (const [element, label] of texts) element.textContent = t(...label);
            show(notice, message.hasAttribute('data-error'));
            draw?.();
        });

        function checkRecords(text) {
            show(text);
            const check = button(actions, refreshText, () => onRefresh());
            check.focus();
        }

        function renderForm({ methods, quote, qr: qrImage, bank: bankDetails }) {
            const form = add('form', body);
            form.id = 'booking-payment-form';
            function section(title, icon) {
                const panel = add('section', form, null, 'booking-payment-step');
                window.rodaCustomerIcon(add('h5', panel, title), icon);
                return panel;
            }
            const choice = section(['1. Kaedah dan amaun', '1. Method and amount'], 'payment');
            const fields = add('div', choice, null, 'booking-payment-fields');
            function field(container, label, tag) {
                const wrapper = add('label', container);
                add('span', wrapper, label);
                return add(tag, wrapper);
            }
            const method = field(fields, ['Kaedah bayaran', 'Payment method'], 'select');
            method.required = true;
            const placeholder = add('option', method, ['Pilih kaedah', 'Choose a method']);
            placeholder.value = '';
            placeholder.disabled = true;
            for (const name of methods) add('option', method, methodNames[name]).value = name;
            const previousAmount = Math.round(Number(rejected?.amount) * 100);
            const retryTransfer = rejected?.method !== 'Cash' && methods.includes(rejected?.method)
                && (previousAmount === quote.balanceCents || previousAmount === quote.depositCents);
            const defaultMethod = methods.includes('QR') ? 'QR' : methods.length === 1 ? methods[0] : '';
            method.value = retryTransfer ? rejected.method : defaultMethod;
            const plan = field(fields, ['Amaun', 'Amount'], 'select');
            const balanceOption = add('option', plan);
            balanceOption.value = 'balance';
            const depositOption = add('option', plan);
            depositOption.value = 'deposit';
            plan.value = retryTransfer && previousAmount === quote.depositCents ? 'deposit' : 'balance';
            const instructions = section(['2. Buat bayaran', '2. Make the payment'], 'qr');
            const instructionHeading = instructions.querySelector('h5');
            const amountPanel = add('div', choice, null, 'booking-payment-send-amount');
            const amountLabel = add('span', amountPanel);
            const displayedAmount = add('strong', amountPanel);
            const copyResult = add('span', amountPanel, null, 'booking-payment-inline-status');
            copyResult.setAttribute('role', 'status');
            const copy = button(amountPanel, ['Salin amaun', 'Copy amount'], async () => {
                try {
                    await navigator.clipboard.writeText((amount() / 100).toFixed(2));
                    copyResult.textContent = t('Amaun disalin.', 'Amount copied.');
                } catch {
                    copyResult.textContent = t('Masukkan amaun yang tertera.', 'Enter the amount shown.');
                }
            });
            const transfer = add('div', instructions, null, 'booking-payment-instructions');
            const qrBox = add('div', transfer, null, 'booking-payment-qr-box');
            const qr = add('img', qrBox, null, 'booking-payment-qr');
            qr.width = qr.height = 232;
            const guidance = add('div', transfer);
            const instruction = add('p', guidance);
            const bank = add('p', guidance, null, 'booking-payment-bank');
            bank.textContent = bankDetails;
            const download = add('a', guidance, ['Simpan imej QR', 'Download QR image'], 'secondary-button booking-payment-download');
            if (qrSource({ qr: qrImage })) {
                download.href = qrImage;
                download.download = /^data:image\/jpeg/i.test(qrImage) ? 'roda-duitnow-qr.jpg' : 'roda-duitnow-qr.png';
            }
            const proof = section(['3. Hantar bukti', '3. Submit proof'], 'receipt');
            add('p', proof, ['Gunakan rujukan transaksi daripada resit. Roda akan menyemak bayaran sebelum mengemas kini baki.',
                'Use the transaction reference on your receipt. Roda will verify the payment before updating your balance.']);
            const proofFields = add('div', proof, null, 'booking-payment-fields');
            const reference = field(proofFields, ['Rujukan transaksi', 'Transaction reference'], 'input');
            reference.maxLength = 100;
            reference.autocomplete = 'off';
            const receipt = field(proofFields, ['Resit PNG atau JPEG (maks. 2 MB)', 'PNG or JPEG receipt (max 2 MB)'], 'input');
            receipt.type = 'file';
            receipt.accept = receiptTypes.join(',');
            const preview = add('div', proof, null, 'booking-receipt-preview');
            const receiptImage = add('img', preview);
            const previewError = add('p', proof, null, 'booking-payment-inline-status');
            previewError.setAttribute('role', 'status');
            preview.hidden = true;
            receipt.onchange = async () => {
                preview.hidden = true;
                previewError.textContent = '';
                receipt.setCustomValidity('');
                const file = receipt.files[0];
                if (!file) return;
                try {
                    const source = await readReceipt(file);
                    if (receipt.files[0] !== file) return;
                    receiptImage.src = source;
                    preview.hidden = false;
                } catch (error) {
                    if (receipt.files[0] !== file) return;
                    receipt.setCustomValidity(error.message);
                    previewError.textContent = error.message;
                }
            };
            receiptImage.onerror = () => {
                if (preview.hidden) return;
                preview.hidden = true;
                const error = t('Imej resit tidak dapat dibaca.', 'The receipt image could not be opened.');
                receipt.setCustomValidity(error);
                previewError.textContent = error;
            };
            const submit = add('button', actions, null, 'primary-button');
            close.before(submit);
            submit.type = 'submit';
            submit.setAttribute('form', form.id);
            let locked = false;
            let sending = false;
            let qrUnavailable = false;
            let suggestedReference = '';
            const amount = () => plan.value === 'deposit' ? quote.depositCents : quote.balanceCents;
            draw = () => {
                const cash = method.value === 'Cash';
                const selected = Boolean(method.value);
                const electronic = selected && !cash;
                balanceOption.textContent = t('Baki penuh', 'Full balance');
                depositOption.textContent = t('Deposit 20%', '20% deposit');
                depositOption.hidden = depositOption.disabled = !electronic || !quote.depositCents;
                if (depositOption.disabled) plan.value = 'balance';
                plan.disabled = depositOption.disabled || sending || locked;
                method.disabled = sending || locked;
                proof.hidden = !electronic || locked;
                for (const input of [reference, receipt]) {
                    input.required = electronic;
                    input.disabled = !electronic || sending || locked;
                }
                instructions.hidden = !selected || locked;
                amountPanel.hidden = !selected || locked;
                const usingQR = method.value === 'QR';
                window.rodaCustomerIcon(instructionHeading, { QR: 'qr', Bank: 'bank', Cash: 'cash' }[method.value] || 'payment');
                bank.hidden = method.value !== 'Bank';
                qrBox.hidden = download.hidden = !usingQR || qrUnavailable;
                transfer.classList.toggle('has-qr', usingQR && !qrUnavailable);
                copy.hidden = cash;
                amountLabel.textContent = cash ? t('Dibayar semasa serahan', 'Due at handover') : t('Amaun tepat', 'Exact amount');
                displayedAmount.textContent = money(amount());
                qr.alt = t('Kod bayaran DuitNow QR Roda', 'Roda DuitNow QR payment code');
                receiptImage.alt = t('Pratonton resit pilihan anda', 'Preview of your selected receipt');
                instruction.textContent = cash
                    ? t('Bayar semasa menerima kereta. Roda akan mengesahkan wang tunai yang diterima.',
                        'Pay when you receive the car. Roda will record the cash received.')
                    : usingQR && qrUnavailable ? t('Imej QR tidak dapat dipaparkan. Pilih kaedah lain atau hantar resit asal jika anda sudah membuat pindahan dengan kod ini.',
                        'The QR image could not load. Choose another method or submit the original receipt if you already transferred using this code.')
                    : usingQR ? t('Imbas dengan aplikasi bank atau e-dompet. Jika menggunakan telefon yang sama, simpan imej dan bukanya dalam pengimbas QR aplikasi jika disokong. Semak penerima dan amaun sebelum membayar.',
                        'Scan with your banking or e-wallet app. On the same phone, save the image and open it in the app’s QR scanner if supported. Check the recipient and exact amount before paying.')
                    : t('Pindahkan amaun tepat ke akaun ini dan semak penerima sebelum membayar.',
                        'Transfer the exact amount to this account and check the recipient before paying.');
                if (rejected && electronic) instruction.textContent += ' ' + t('Sudah membuat pindahan? Gunakan resit asal.', 'Already transferred? Use the original receipt.');
                submit.disabled = !selected || sending || locked;
                submit.textContent = sending ? t('Menghantar…', 'Submitting…')
                    : cash ? t('Atur bayaran tunai', 'Arrange cash payment') : t('Hantar bukti bayaran', 'Submit payment proof');
            };
            function updateChoice() {
                draw();
                if (!reference.value || reference.value === suggestedReference) {
                    suggestedReference = rejected?.method === method.value && Math.round(Number(rejected.amount) * 100) === amount()
                        ? rejected.reference || '' : '';
                    reference.value = suggestedReference;
                }
                receipt.value = '';
                receipt.setCustomValidity('');
                preview.hidden = true;
                previewError.textContent = copyResult.textContent = '';
                show();
            }
            method.addEventListener('change', updateChoice);
            plan.addEventListener('change', updateChoice);
            qr.onerror = () => { qrUnavailable = true; draw(); };
            if (download.hasAttribute('href')) qr.src = qrImage;
            updateChoice();
            form.addEventListener('submit', async event => {
                event.preventDefault();
                if (submit.disabled) return;
                const payload = {
                    id: booking.id, amount: (amount() / 100).toFixed(2), plan: plan.value,
                    method: method.value, reference: reference.value.trim()
                };
                sending = close.disabled = true;
                draw();
                try {
                    if (payload.method !== 'Cash') {
                        if (!payload.reference) throw new Error(t('Masukkan rujukan transaksi.', 'Enter the transaction reference.'));
                        payload.receipt = await readReceipt(receipt.files[0]);
                    }
                    if (!root.isConnected) return;
                    await window.rodaApi('pay-submit', payload);
                } catch (error) {
                    if (!root.isConnected) return;
                    if (error.ambiguous || ['payment.changed', 'licence.payment_locked'].includes(error.code)) {
                        locked = true;
                        checkRecords(error.ambiguous
                            ? ['Penghantaran belum dapat disahkan. Semak rekod sebelum membuat bayaran lagi.',
                                'Submission could not be confirmed. Check your records before paying again.']
                            : ['Status atau amaun bayaran telah berubah. Semak rekod untuk meneruskan.',
                                'The payment status or amount changed. Check your records to continue.']);
                    } else if (error.code === 'payment.reference_used') {
                        show(['Rujukan ini telah digunakan. Semak rujukan dan rekod bayaran anda.',
                            'This reference was already used. Check your reference and payment records.'], true);
                        reference.focus();
                    } else {
                        const errorMessage = window.rodaApiMessage(error);
                        show([errorMessage, errorMessage], true);
                    }
                    return;
                } finally {
                    sending = close.disabled = false;
                    draw();
                }
                if (root.isConnected) {
                    onRefresh(payload.method === 'Cash'
                        ? ['Bayaran tunai diatur untuk waktu serahan.', 'Cash payment arranged for handover.']
                        : ['Bukti bayaran dihantar untuk semakan Roda.', 'Payment proof submitted for Roda to review.']);
                }
            });
        }

        async function loadOptions() {
            show(['Memuatkan kaedah bayaran…', 'Loading payment methods…']);
            try {
                const options = await window.rodaApi('payment-options', { id: booking.id });
                if (!root.isConnected) return;
                if (!options.canPay || !options.quote?.balanceCents) {
                    checkRecords(['Status bayaran telah berubah.', 'The payment status has changed.']);
                    return;
                }
                const methods = options.methods.filter(name => Object.hasOwn(methodNames, name)
                    && (name !== 'QR' || qrSource(options)));
                if (!methods.length) {
                    show(['Tiada kaedah bayaran tersedia. Hubungi Roda.', 'No payment method is available. Contact Roda.']);
                    return;
                }
                show();
                renderForm({ ...options, methods });
            } catch (error) {
                if (!root.isConnected) return;
                show(['Kaedah bayaran tidak dapat dimuatkan.', 'Could not load payment methods.']);
                const retry = button(actions, ['Cuba lagi', 'Try again'], () => {
                    texts.delete(retry);
                    retry.remove();
                    heading.focus();
                    loadOptions();
                });
            }
        }
        heading.focus();
        loadOptions();
        return root;
    }

    window.rodaBookingPayment = {
        hasReceipt, downloadReceipt, openPaymentEditor,
        methodName: method => Object.hasOwn(methodNames, method) ? t(...methodNames[method]) : t('Bayaran', 'Payment')
    };

    function initCheckout() {
        const $ = id => document.getElementById(id);
        const form = $('booking-form');
        const { statusCard, state, openEditor, action } = window.rodaLicence;
        const driverStep = $('checkout-drivers-step');
        const driverSection = $('checkout-driver-section');
        const loadStatus = $('checkout-details-status');
        const retry = $('checkout-details-retry');
        let session;

        function driverState() {
            if (!session) return 'idle';
            if (session.loading) return 'loading';
            if (session.failed) return 'error';
            const trip = { ...window.rodaCheckoutContext(), policy: session.data.licencePolicy };
            const primary = state(session.data.verification, trip);
            if (!['verified', 'pending'].includes(primary)) return 'blocked';
            if (!session.additional) return primary;
            return state(session.additional, trip) === 'pending' ? 'pending' : 'blocked';
        }

        function drawCheckout() {
            drawDrivers();
            const status = driverState();
            driverSection.hidden = !session?.data;
            $('checkout-driver-review').hidden = status !== 'pending';
            $('checkout-driver-review-note').textContent = t(
                'Anda boleh menghantar permintaan sekarang. Staf akan menyemak semua lesen sebelum meluluskan tempahan.',
                'You can submit your request now. Staff will review all driver licences before approving the booking.'
            );
            loadStatus.hidden = status !== 'loading' && status !== 'error';
            $('checkout-details-message').textContent = status === 'loading'
                ? t('Memuatkan status lesen…', 'Loading licence status…')
                : status === 'error' ? window.rodaApiMessage(session.failed, t('Status lesen tidak dapat dimuatkan.', 'Could not load licence status.')) : '';
            retry.hidden = status !== 'error';
            driverStep.dataset.driverState = status;
            form.dispatchEvent(new Event('roda:checkout-driver-state'));
        }

        function drawDrivers() {
            const primary = $('checkout-primary-driver');
            const extra = $('checkout-additional-driver');
            primary.replaceChildren();
            extra.replaceChildren();
            if (!session?.data) return;
            const current = session;
            const { verification, licencePolicy } = current.data;
            const trip = { ...window.rodaCheckoutContext(), policy: licencePolicy };
            statusCard(primary, verification, {
                ...trip, headingTag: 'h4', title: t('Pemandu utama', 'Primary driver'),
                showPrivacy: true, showHandover: true, policy: licencePolicy,
                edit: event => openEditor({
                    trigger: event.currentTarget, summary: verification, policy: licencePolicy,
                    name: window.rodaCurrentUser?.name
                })
            });

            const addDriver = event => openEditor({
                trigger: event.currentTarget, mode: 'additional', draft: current.additional, policy: licencePolicy,
                onSave: details => {
                    if (current !== session) return;
                    if (details.licenceType === 'Learner'
                        || (details.licenceType === 'Probationary' && licencePolicy?.probationary === 'deny')
                        || (details.country !== 'MY' && licencePolicy?.foreign === 'deny')) {
                        throw Object.assign(new Error(), {
                            localMessage: t('Jenis lesen pemandu tambahan tidak layak di bawah polisi Roda.', 'The additional driver’s licence type is ineligible under Roda’s policy.')
                        });
                    }
                    current.additional = details;
                    drawCheckout();
                }
            });
            if (current.additional) {
                const { licence, ...summary } = current.additional;
                summary.licenceMasked = '••••' + (licence.length > 4 ? licence.slice(-4) : '');
                const { card } = statusCard(extra, summary, {
                    ...trip, title: t('Pemandu tambahan', 'Additional driver'), headingTag: 'h4',
                    readOnly: state(summary, trip) === 'pending', status: 'Pending', showHandover: true
                });
                const badge = card.querySelector('.licence-status');
                if (badge.dataset.state === 'pending') badge.textContent = t('Draf · dihantar bersama tempahan', 'Draft · submitted with the booking');
                action(card, t('Ubah pemandu', 'Edit driver'), addDriver);
                action(card, t('Buang pemandu tambahan', 'Remove additional driver'), () => {
                    current.additional = null;
                    drawCheckout();
                    extra.querySelector('button')?.focus();
                });
            } else {
                action(extra, t('Tambah pemandu lain', 'Add another driver'), addDriver);
            }
        }

        async function load() {
            const current = session = { loading: true, additional: session?.additional };
            drawCheckout();
            try {
                current.data = await window.rodaApi('licence-profile');
            } catch (error) {
                current.failed = error;
            }
            if (current !== session) return;
            current.loading = false;
            const restoreFocus = loadStatus.contains(document.activeElement);
            drawCheckout();
            if (restoreFocus && loadStatus.hidden) $('checkout-licence-title').focus({ preventScroll: true });
        }

        function close() {
            session = null;
            drawCheckout();
        }

        retry.addEventListener('click', () => {
            $('checkout-details-title').focus({ preventScroll: true });
            load();
        });
        form.addEventListener('roda:booking-quote-changed', drawCheckout);
        window.addEventListener('roda:licence-updated', event => {
            if (!session?.data) return;
            session.data.verification = event.detail;
            drawCheckout();
        });
        $('language-toggle').addEventListener('change', () => queueMicrotask(drawCheckout));
        window.rodaCheckoutClose = close;
        window.rodaCheckoutLoad = load;
        window.rodaCheckoutDriverNames = () => [session?.data?.verification?.driverName, session?.additional?.driverName];
        window.rodaCheckoutPayload = () => {
            if (!['verified', 'pending'].includes(driverState())) {
                throw new Error(t('Semak status lesen sebelum menghantar tempahan.', 'Check your licence status before submitting the booking.'));
            }
            const payload = { licenceRevision: session.data.verification.revision, payAfterApproval: true };
            if (session.additional) payload.additionalDrivers = [session.additional];
            return payload;
        };
        drawCheckout();
    }

    initCheckout();
})();

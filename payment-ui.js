(() => {
    'use strict';

    const english = () => localStorage.getItem('roda-language') === 'en';
    const t = (ms, en) => english() ? en : ms;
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

    function initCheckout() {
        const form = document.getElementById('booking-form');
        const method = document.getElementById('checkout-method');
        if (!form || !method) return;

        const fields = document.getElementById('checkout-qr');
        const note = document.getElementById('checkout-note');
        const bank = document.getElementById('checkout-bank');
        const showQr = document.getElementById('checkout-show-qr');
        const dialog = document.getElementById('checkout-qr-dialog');
        const image = document.getElementById('checkout-image');
        const amount = document.getElementById('checkout-qr-amount');
        const price = document.getElementById('price-breakdown');
        const paymentPlan = form.elements.paymentPlan;
        const { licence, expiry, reference, receipt } = form.elements;
        let version = 0;
        let data = null;
        let loading = false;
        let errorMessage = '';

        function paymentAmountText() {
            const total = Number(price.dataset.total);
            if (!Number.isFinite(total)) return price.innerText;
            return 'RM ' + (total * (paymentPlan?.value === 'deposit' ? 0.2 : 1)).toFixed(2);
        }

        function update() {
            const cash = method.value === 'Cash';
            const isQr = method.value === 'QR';
            const isBank = method.value === 'Bank';
            const qr = qrSource(data);
            if (paymentPlan) {
                paymentPlan.disabled = cash;
                if (cash) paymentPlan.value = 'full';
            }
            fields.hidden = cash;
            fields.style.display = cash ? 'none' : '';
            showQr.hidden = !isQr;
            showQr.style.display = isQr ? '' : 'none';
            showQr.disabled = !qr;
            bank.hidden = !isBank || !data?.bank;
            bank.textContent = isBank ? data?.bank || '' : '';
            reference.required = receipt.required = !cash;
            reference.disabled = receipt.disabled = cash;

            if (loading) {
                note.textContent = t('Memuatkan maklumat pembayaran…', 'Loading payment information…');
            } else if (errorMessage) {
                note.textContent = errorMessage;
            } else if (cash) {
                note.textContent = t('Bayar jumlah penuh semasa pengambilan kereta.', 'Pay the full amount at pickup.');
            } else if ((isQr && !qr) || (isBank && !data?.bank)) {
                note.textContent = t('Kaedah ini belum tersedia. Pilih kaedah lain.', 'This method is unavailable. Choose another payment method.');
            } else {
                note.textContent = paymentPlan?.value === 'deposit'
                    ? t('Bayar deposit 20% dan muat naik resit.', 'Pay the 20% deposit and upload your receipt.')
                    : t('Bayar jumlah penuh dan muat naik resit.', 'Pay the full amount and upload your receipt.');
            }
            if (dialog.open) amount.textContent = paymentAmountText();
        }

        function openQr() {
            if (method.value !== 'QR' || !qrSource(data) || dialog.open) return;
            amount.textContent = paymentAmountText();
            dialog.showModal();
            document.getElementById('checkout-close-qr').focus();
        }

        function close() {
            version++;
            data = null;
            loading = false;
            errorMessage = '';
            if (dialog.open) dialog.close();
            image.removeAttribute('src');
            amount.textContent = '';
            method.value = 'Cash';
            for (const input of [licence, expiry, reference, receipt]) input.value = '';
            update();
        }

        method.addEventListener('change', () => {
            if (method.value !== 'QR' && dialog.open) dialog.close();
            update();
            openQr();
        });
        paymentPlan?.addEventListener('change', update);
        showQr.addEventListener('click', openQr);
        document.getElementById('checkout-close-qr').addEventListener('click', () => dialog.close());
        document.getElementById('language-toggle').addEventListener('change', () => queueMicrotask(update));

        window.rodaCheckoutClose = close;
        window.rodaCheckoutLoad = async () => {
            close();
            const request = version;
            loading = true;
            update();
            try {
                const result = await window.rodaApi('module-data');
                if (request !== version) return;
                data = result;
                const qr = qrSource(data);
                if (qr) image.src = qr;
                licence.value ||= data.verification?.licence || '';
                expiry.value ||= data.verification?.expiry || '';
            } catch (error) {
                if (request !== version) return;
                errorMessage = error.message;
            }
            loading = false;
            update();
            openQr();
        };
        window.rodaCheckoutPayload = async values => {
            if (!data) {
                throw new Error(errorMessage || t('Maklumat pembayaran belum tersedia.', 'Payment information is unavailable.'));
            }
            const request = version;
            const selected = values.get('method');
            const payment = { licence: values.get('licence'), expiry: values.get('expiry'), method: selected, paymentPlan: values.get('paymentPlan') || 'full', reference: '', receipt: '' };
            if (selected === 'Cash') return payment;

            const available = selected === 'QR' ? qrSource(data) : selected === 'Bank' && data.bank;
            if (!available) {
                throw new Error(t('Kaedah ini belum tersedia. Pilih kaedah lain.', 'This method is unavailable. Choose another payment method.'));
            }
            payment.reference = values.get('reference')?.trim() || '';
            if (!payment.reference) throw new Error(t('Masukkan rujukan pembayaran.', 'Enter the payment reference.'));
            payment.receipt = await readReceipt(values.get('receipt'));
            if (request !== version) {
                throw new DOMException(t('Tempahan ditutup.', 'Checkout was closed.'), 'AbortError');
            }
            return payment;
        };
        window.addEventListener('roda:logout', close);
        update();
    }

    function initPaymentPortal() {
        const root = document.getElementById('payment-content');
        const message = document.getElementById('payment-message');
        if (!root || !message) return;

        const translations = new Map();
        const statusNames = {
            Pending: ['Menunggu', 'Pending'],
            Approved: ['Diluluskan', 'Approved'],
            Rejected: ['Ditolak', 'Rejected'],
            'Menunggu pengesahan': ['Menunggu pengesahan', 'Awaiting verification'],
            Diluluskan: ['Diluluskan', 'Approved'],
            Disahkan: ['Disahkan', 'Confirmed'],
            'Sedang disewa': ['Sedang disewa', 'Ongoing'],
            Selesai: ['Selesai', 'Completed'],
            Dibatalkan: ['Dibatalkan', 'Cancelled'],
            Ditolak: ['Ditolak', 'Rejected']
        };
        const methodNames = { Cash: ['Tunai', 'Cash'], Bank: ['Pindahan bank', 'Bank transfer'], QR: ['DuitNow QR', 'DuitNow QR'] };
        let version = 0;
        let busy = false;
        let notice = () => '';
        const money = amount => 'RM ' + Number(amount).toFixed(2);
        const status = value => Object.hasOwn(statusNames, value) ? t(...statusNames[value]) : value;
        const methodName = value => Object.hasOwn(methodNames, value) ? t(...methodNames[value]) : value;

        function element(tag, parent, content) {
            const node = document.createElement(tag);
            if (typeof content === 'function') {
                translations.set(node, content);
                node.textContent = content();
            } else if (content !== undefined) {
                node.textContent = content;
            }
            parent.append(node);
            return node;
        }

        function section(title) {
            const card = element('section', root);
            card.className = 'payment-card';
            element('h2', card, title);
            return card;
        }

        function labelField(form, label, tag = 'input') {
            const field = element('label', form);
            element('span', field, label);
            return element(tag, field);
        }

        function input(form, label, type, value = '') {
            const field = labelField(form, label);
            field.type = type;
            field.value = value;
            field.required = true;
            return field;
        }

        function showNotice(content) {
            notice = content;
            message.textContent = notice();
        }

        function close() {
            version++;
            busy = false;
            translations.clear();
            root.replaceChildren();
            showNotice(() => '');
        }

        function submitForm(form, label, action, getPayload) {
            const button = element('button', form, label);
            button.type = 'submit';
            button.className = 'primary-button';
            form.addEventListener('submit', async event => {
                event.preventDefault();
                if (busy) return;
                const request = version;
                busy = true;
                button.disabled = true;
                showNotice(() => t('Sedang menghantar…', 'Submitting…'));
                try {
                    const payload = await getPayload();
                    if (request !== version) return;
                    await window.rodaApi(action, payload);
                    if (request !== version) return;
                    await load(() => t('Berjaya disimpan.', 'Saved successfully.'));
                } catch (error) {
                    if (request === version) showNotice(() => error.message);
                } finally {
                    if (request === version) {
                        busy = false;
                        button.disabled = false;
                    }
                }
            });
        }

        function renderVerification(verification) {
            const card = section(() => t('Pengesahan pelanggan', 'Customer verification'));
            element('p', card, () => verification?.status ? status(verification.status) : t('Belum dihantar', 'Not submitted'));
            const form = element('form', card);
            const licence = input(form, () => t('Nombor lesen', 'Licence number'), 'text', verification?.licence);
            licence.maxLength = 80;
            const expiry = input(form, () => t('Tarikh tamat', 'Expiry date'), 'date', verification?.expiry);
            submitForm(form, () => t('Hantar pengesahan', 'Submit verification'), 'verify-submit', () => ({
                licence: licence.value.trim(), expiry: expiry.value
            }));
        }

        function renderFollowUp(article, booking, remaining, qr) {
            const form = element('form', article);
            const method = labelField(form, () => t('Kaedah pembayaran', 'Payment method'), 'select');
            if (qr) element('option', method, () => methodName('QR')).value = 'QR';
            element('option', method, () => methodName('Cash')).value = 'Cash';
            const amount = input(form, () => t('Amaun (RM)', 'Amount (RM)'), 'number', remaining);
            amount.min = '0.01';
            amount.max = remaining;
            amount.step = '0.01';
            const reference = input(form, () => t('Rujukan pembayaran', 'Payment reference'), 'text');
            reference.maxLength = 100;
            const receipt = input(form, () => t('Resit pembayaran', 'Payment receipt'), 'file');
            receipt.accept = receiptTypes.join(',');
            const image = element('img', form);
            image.alt = 'QR';
            image.width = 180;
            if (qr) image.src = qr;

            function updateMethod() {
                const cash = method.value === 'Cash';
                for (const field of [reference, receipt]) {
                    field.parentElement.hidden = cash;
                    field.parentElement.style.display = cash ? 'none' : '';
                    field.required = !cash;
                    field.disabled = cash;
                }
                image.hidden = cash;
            }
            method.addEventListener('change', updateMethod);
            updateMethod();
            submitForm(form, () => t('Hantar bayaran', 'Submit payment'), 'pay-submit', async () => {
                const payload = { id: booking.id, amount: amount.value, method: method.value, reference: '', receipt: '' };
                if (payload.method === 'QR') {
                    payload.reference = reference.value.trim();
                    if (!payload.reference) throw new Error(t('Masukkan rujukan pembayaran.', 'Enter the payment reference.'));
                    payload.receipt = await readReceipt(receipt.files[0]);
                }
                return payload;
            });
        }

        function renderBookings(data) {
            const card = section(() => t('Pembayaran dan tempahan', 'Payments and bookings'));
            if (!data.bookings.length) {
                element('p', card, () => t('Tiada tempahan lagi.', 'No bookings yet.'));
                return;
            }
            for (const booking of data.bookings) {
                const article = element('article', card);
                element('h3', article, booking.reference_code);
                element('p', article, () => [booking.carName || booking.car_id, money(booking.total), status(booking.status)].join(' · '));

                const location = data.locations.find(item => item.car_id === booking.car_id);
                if (location?.address) {
                    const link = element('a', article, () => t('Lokasi pengambilan', 'Pickup location') + ' · ' + location.address);
                    link.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location.address);
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                }

                const payments = data.payments.filter(payment => payment.booking_id === booking.id);
                let reserved = 0;
                for (const payment of payments) {
                    element('p', article, () => [money(payment.amount), payment.method && methodName(payment.method), payment.reference, status(payment.status)].filter(Boolean).join(' · '));
                    if (payment.status === 'Pending' || payment.status === 'Approved') {
                        reserved += Math.round(Number(payment.amount) * 100);
                    }
                }
                const remaining = Math.round(Number(booking.total) * 100) - reserved;
                if (booking.status === 'Diluluskan' && remaining > 0) {
                    renderFollowUp(article, booking, (remaining / 100).toFixed(2), qrSource(data));
                }
            }
        }

        async function load(onSuccess = () => '') {
            close();
            const request = version;
            showNotice(() => t('Memuatkan maklumat…', 'Loading information…'));
            try {
                const data = await window.rodaApi('module-data');
                if (request !== version) return;
                renderVerification(data.verification);
                renderBookings(data);
                showNotice(onSuccess);
            } catch (error) {
                if (request !== version) return;
                translations.clear();
                root.replaceChildren();
                showNotice(() => error.message);
            }
        }

        window.rodaPaymentLoad = () => load();
        window.rodaPaymentClose = close;
        document.getElementById('language-toggle').addEventListener('change', () => queueMicrotask(() => {
            for (const [node, content] of translations) node.textContent = content();
            message.textContent = notice();
        }));
        window.addEventListener('roda:logout', close);
    }

    initCheckout();
    initPaymentPortal();
})();

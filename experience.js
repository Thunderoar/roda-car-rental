(() => {
    const summary = document.getElementById('licence-summary');
    const t = (ms, en) => localStorage.getItem('roda-language') === 'en' ? en : ms;
    let request = 0;

    window.rodaDetails = async function () {
        const current = ++request;
        if (!window.rodaCurrentUser)
            return;
        try {
            const { verification } = await window.rodaApi('module-data');
            if (current !== request)
                return;
            const status = verification?.licence
                ? [verification.licence, verification.expiry, verification.status].join(' · ')
                : t('Belum dihantar', 'Not submitted');
            summary.textContent = t('Lesen memandu: ', 'Driving licence: ') + status;
        } catch (error) {
            if (current === request)
                summary.textContent = t('Lesen tidak dapat dimuatkan.', 'Could not load your licence.');
        }
    };
    window.addEventListener('roda:logout', () => {
        ++request;
        summary.textContent = '';
    });
    document.getElementById('language-toggle').addEventListener('change', () => {
        if (document.getElementById('profile-view').classList.contains('active'))
            window.rodaDetails();
    });
})();

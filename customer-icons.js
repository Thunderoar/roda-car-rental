(() => {
    'use strict';

    const shapes = {
        calendar: '<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v5m8-5v5M4 11h16m-11 5 2 2 4-4"/>',
        vehicle: '<path d="M5 17v2m14-2v2M5 17h14a1 1 0 0 0 1-1v-4l-2-4a2 2 0 0 0-2-1H8a2 2 0 0 0-2 1l-2 4v4a1 1 0 0 0 1 1Zm-1-5h16M7.5 14.5h1m7 0h1"/>',
        driver: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1Z"/>',
        licence: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="M5.5 15c0-2 5-2 5 0M14 10h4m-4 4h4"/>',
        payment: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h3"/>',
        qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h3v3h3m0-3h.01m-6 6h3M12 12h.01"/>',
        cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
        bank: '<path d="m3 9 9-5 9 5H3Zm1 11h16M6 12v5m6-5v5m6-5v5"/>',
        receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6"/>',
        history: '<path d="M3 11a9 9 0 1 1 3 7m-3-7V5m0 6h6m3-4v5l3 2"/>',
        pickup: '<path d="M7 13.5a4.5 4.5 0 1 1 3.5 3.5L7 21H3v-4l4-3.5Zm5-4.5h.01"/>',
        delivery: '<path d="M3 7h11v10H3zM14 10h4l3 4v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
        return: '<path d="M8 6 4 10l4 4m-4-4h11a5 5 0 0 1 0 10h-3"/>',
        pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
        shield: '<path d="M12 3 5 6v5c0 4.5 3 7.5 7 10 4-2.5 7-5.5 7-10V6l-7-3Zm-3 9 2 2 4-4"/>',
        review: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2m-6 7 2 2 4-4m-6 7h6"/>',
        signout: '<path d="M10 5H5v14h5m4-11 4 4-4 4m-5-4h9"/>',
        settings: '<path d="M4 7h5m4 0h7M4 12h9m4 0h3M4 17h3m4 0h9"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="17" r="2"/>',
        mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
        bell: '<path d="M18 8a6 6 0 0 0-12 0c0 5-1 6-2 7v2h16v-2c-1-1-2-2-2-7Zm-8 12a2 2 0 0 0 4 0"/>'
    };
    const masks = Object.fromEntries(Object.entries(shapes).map(([name, path]) => {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
        return [name, 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'];
    }));

    // The CSS glyph leaves the existing label intact when the language changes.
    function icon(element, name) {
        element.style.setProperty('--customer-icon', masks[name]);
        element.classList.add('customer-icon-label');
        return element;
    }

    window.rodaCustomerIcon = icon;
    for (const element of document.querySelectorAll('[data-customer-icon]')) icon(element, element.dataset.customerIcon);
})();

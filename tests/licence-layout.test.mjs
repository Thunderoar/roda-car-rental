import assert from 'node:assert/strict';
import { test } from 'node:test';
import { licenceClassTarget, licencePhotoFields, readLicenceFields } from '../licence-layout.js';

function row(text, x, y, score = 94) {
    const words = text.split(' ').map((word, i) => ({
        text: word, x: x + i * .045, y, height: .024, right: x + (i + 1) * .04, score
    }));
    return { text, x, y, words };
}

function pass(rows) {
    return { rows, text: rows.map(row => row.text).join('\n'), confidence: 88 };
}

function card(name, validity = '19/08/2023 - 19/08/2025', category = 'B2D') {
    return pass([
        row('LESEN MEMANDU MALAYSIA', .14, .12),
        row(name, .36, .27),
        row('Warganegara / Nationality', .36, .344),
        row('No. Pengenalan / Identity No.', .63, .344),
        row('MALAYSIA', .36, .384),
        row('000000-00-0000', .63, .384),
        row('Kelas / Class', .36, .433),
        row(category, .36, .475, 75),
        row('Tempoh / Validity', .36, .523),
        row(validity, .36, .567)
    ]);
}

test('Malaysian card matches unlabelled holder, compound classes and the end of validity', () => {
    assert.deepEqual(readLicenceFields([card('NUR CONTOH BINTI UJIAN'), card('NUR CONTOH BINTI UJIAN')]), {
        country: 'MY', driverName: 'NUR CONTOH BINTI UJIAN', licenceClass: 'B2 D', expiry: '2025-08-19'
    });
});

test('conflicting names and end dates stay blank and an ID number stays out', () => {
    assert.deepEqual(readLicenceFields([
        card('NUR CONTOH BINTI UJIAN'), card('NUR CONTOH BINTI DEMO', '19/08/2023 - 19/08/2028')
    ]), { country: 'MY', licenceClass: 'B2 D' });
});

test('uncertain class characters do not get corrected into a valid class', () => {
    const bad = card('NUR CONTOH BINTI UJIAN', '19/08/2023 - 19/08/2025', '82D');
    assert.equal(readLicenceFields([bad, bad]).licenceClass, undefined);
});

test('a focused retry can only confirm the same readable class codes', () => {
    const first = card('NUR CONTOH BINTI UJIAN', undefined, 'B2,D.E');
    const second = card('NUR CONTOH BINTI UJIAN', undefined, 'B2D.E');
    const target = licenceClassTarget([first, second]);
    assert.equal(target.value, 'B2 D E');
    assert.equal(target.matches('B2DE'), true);
    assert.equal(target.matches('82DE'), false);
    assert.equal(target.matches('B2 D'), false);
    assert.equal(licenceClassTarget([first, card('NUR CONTOH BINTI UJIAN', undefined, 'DA')]), null);
});

test('a two-line renewal name stays in its column and DIS means December', () => {
    const slip = pass([
        row('SLIP PEMBAHARUAN', .40, .12),
        row('LESEN MEMANDU MALAYSIA', .40, .20),
        row('Nama / Name', .09, .37),
        row('No. Pengenalan / Identity No.', .65, .37),
        row('MUHAMMAD CONTOH BIN', .09, .42),
        row('PEMANDU UJIAN', .09, .47),
        row('Kelas / Class', .09, .54),
        row('BDE', .09, .58),
        row('Tempoh / Validity', .09, .65),
        row('31 DIS 2023 - 31 DIS 2024', .09, .70)
    ]);
    assert.deepEqual(readLicenceFields([slip, slip]), {
        country: 'MY', driverName: 'MUHAMMAD CONTOH BIN PEMANDU UJIAN', licenceClass: 'B D E', expiry: '2024-12-31'
    });
});

test('an expiry label containing Tempoh still gives a single expiry', () => {
    assert.deepEqual(licencePhotoFields('LESEN MEMANDU MALAYSIA\nTarikh Tamat Tempoh: 31/12/2099'), {
        country: 'MY', expiry: '2099-12-31'
    });
});

test('unrelated cards and licence class legends do not become driver records', () => {
    const membership = pass([row('LIBRARY MEMBERSHIP', .1, .1), row('Name: TEST READER', .1, .3), row('Expiry: 2099-12-31', .1, .4)]);
    const rear = pass([row('Driving Licence Classes', .28, .12), row('A00000001', .82, .1), row('B2 D', .45, .42)]);
    assert.deepEqual(readLicenceFields([membership, membership]), {});
    assert.deepEqual(readLicenceFields([rear, rear]), {});
});

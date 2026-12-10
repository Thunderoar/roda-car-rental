import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const workspace = createContext({
    t: (_malay, english) => english,
    status: value => value,
    closedBookingStates: ['Selesai', 'Ditolak', 'Dibatalkan'],
    deadlineFilters: [],
    awaitsPickup: booking => ['Diluluskan', 'Disahkan'].includes(booking.status)
        && ['', 'Preparing', 'Ready', 'Delivery'].includes(booking.stage || '')
});
for (const file of ['licence-ui.js', 'booking-register.js']) {
    runInContext(readFileSync(new URL('../staff/' + file, import.meta.url), 'utf8'), workspace, { filename: file });
}
const { bookingWork, nextBookingStage } = workspace;
const eligible = { status: 'Approved' };
const booking = { status: 'Diluluskan', stage: '', licence: eligible, total: 100, paid_amount: 0 };

test('intake goes from driver review to booking decision', () => {
    const request = { ...booking, status: 'Menunggu pengesahan' };
    assert.equal(bookingWork({ ...request, licence: { status: 'Pending' } }).target, 'licences');
    assert.equal(bookingWork({ ...request, licence: { status: 'Changes required' } }).waiting, true);
    assert.equal(bookingWork(request).target, 'decision');
});

test('cash becomes an action at handover and verified payment leads to the key check', () => {
    assert.equal(bookingWork(booking, { pending: true }).label, 'Prepare vehicle');
    const pickup = { ...booking, stage: 'Ready' };
    assert.equal(bookingWork(pickup).waiting, true);
    assert.equal(bookingWork(pickup, { pending: true }).label, 'Collect cash at handover');
    const ready = { ...pickup, status: 'Disahkan', paid_amount: 100, licence: { ...eligible, readyForHandover: true } };
    assert.equal(bookingWork(ready).label, 'Check identity and hand over keys');
});

test('receipt review, delivery and closeout open the appropriate actions', () => {
    assert.equal(bookingWork(booking, { pending: true, transfer: true }).label, 'Review payment receipt');
    assert.equal(nextBookingStage({ ...booking, handover: 'Delivery', stage: 'Preparing' }), 'Delivery');
    assert.equal(nextBookingStage({ ...booking, handover: 'Pickup', stage: 'Preparing' }), 'Ready');
    assert.equal(bookingWork({ ...booking, status: 'Sedang disewa', stage: 'Returned' }).label, 'Record inspection');
    assert.equal(bookingWork({ ...booking, status: 'Selesai', stage: 'Completed' }).target, undefined);
});

import assert from 'node:assert/strict';
import { getDateInputValue, getDeliveryMessage, getEarliestDeliveryDate, getMaximumDeliveryDate, getMinimumDeliveryDate, isCupcakeItem } from '../lib/preparation-days';

assert.equal(
  getDateInputValue(getMaximumDeliveryDate(new Date('2026-10-02T13:00:00.000Z'))),
  '2026-10-16'
);

// Kampala's date has already rolled over even though it is still the prior UTC day.
assert.equal(
  getDateInputValue(getMaximumDeliveryDate(new Date('2026-10-02T22:30:00.000Z'))),
  '2026-10-17'
);

// --- Next-day cupcakes before noon (GMT+3) ---
const earliest = (items: Array<{ preparationDays: number; isCupcake: boolean }>, iso: string) =>
  getDateInputValue(getEarliestDeliveryDate(items, new Date(iso)));
const twoDayCupcake = { preparationDays: 2, isCupcake: true };
const oneDayCupcake = { preparationDays: 1, isCupcake: true };
const twoDayFlowers = { preparationDays: 2, isCupcake: false };

// 10:00 am Kampala on 23 Dec = 07:00 UTC.
assert.equal(earliest([twoDayCupcake], '2026-12-23T07:00:00.000Z'), '2026-12-24', 'two-day cupcakes: tomorrow before noon');
// 11:59 am Kampala.
assert.equal(earliest([twoDayCupcake], '2026-12-23T08:59:00.000Z'), '2026-12-24', 'still tomorrow at 11:59');
// 12:00 noon Kampala: back to normal preparation time.
assert.equal(earliest([twoDayCupcake], '2026-12-23T09:00:00.000Z'), '2026-12-25', 'after noon two-day cupcakes need two days');
// 8:00 am Kampala: the noon rule never turns a two-day cupcake into a same-day one.
assert.equal(earliest([twoDayCupcake], '2026-12-23T05:00:00.000Z'), '2026-12-24', 'no same-day for two-day cupcakes');
// One-day cupcakes keep same-day before 9 am and next day afterwards.
assert.equal(earliest([oneDayCupcake], '2026-12-23T05:00:00.000Z'), '2026-12-23');
assert.equal(earliest([oneDayCupcake], '2026-12-23T13:00:00.000Z'), '2026-12-24');
// Non-cupcake items are unaffected, and they still hold back a mixed cart.
assert.equal(earliest([twoDayFlowers], '2026-12-23T07:00:00.000Z'), '2026-12-25');
assert.equal(earliest([twoDayCupcake, twoDayFlowers], '2026-12-23T07:00:00.000Z'), '2026-12-25');
assert.equal(earliest([twoDayCupcake, oneDayCupcake], '2026-12-23T07:00:00.000Z'), '2026-12-24');
// 1:00 am Kampala is still the prior UTC day; the date counts from Kampala.
assert.equal(earliest([twoDayCupcake], '2026-12-22T22:00:00.000Z'), '2026-12-24');
assert.equal(getDateInputValue(getMinimumDeliveryDate(2, new Date('2026-12-22T22:00:00.000Z'))), '2026-12-25');

assert.ok(isCupcakeItem({ name: 'Holy Night Nativity Cupcake Box' }));
assert.ok(isCupcakeItem({ name: 'Bear themed baby shower cake', tags: ['cupcakes'] }));
assert.ok(!isCupcakeItem({ name: 'Red Rose Bouquet', tags: ['flowers'] }));

// --- The delivery sentence follows the rule above ---
const message = (items: Array<{ preparationDays: number; isCupcake: boolean }>, iso: string) =>
  getDeliveryMessage(items, new Date(iso));
assert.equal(
  message([twoDayCupcake], '2026-12-23T07:00:00.000Z'),
  'Earliest delivery is tomorrow, Thursday 24th December 2026, if you order before 12:00 noon (GMT+3).'
);
assert.equal(
  message([twoDayCupcake], '2026-12-23T09:00:00.000Z'),
  'Earliest delivery is Friday 25th December 2026. Orders placed before 12:00 noon (GMT+3) can be delivered the next day.'
);
assert.equal(
  message([oneDayCupcake], '2026-12-23T05:00:00.000Z'),
  'Earliest delivery is today, Wednesday 23rd December 2026, if you order before 9:00 am (GMT+3). Same-day delivery is not guaranteed.'
);
assert.equal(message([oneDayCupcake], '2026-12-23T07:00:00.000Z'), 'Earliest delivery is tomorrow, Thursday 24th December 2026.');
assert.equal(message([twoDayFlowers], '2026-12-23T07:00:00.000Z'), 'Earliest delivery is Friday 25th December 2026.');
assert.equal(message([twoDayCupcake, twoDayFlowers], '2026-12-23T07:00:00.000Z'), 'Earliest delivery is Friday 25th December 2026.');
assert.equal(message([twoDayCupcake], '2026-12-22T22:00:00.000Z'), 'Earliest delivery is tomorrow, Thursday 24th December 2026, if you order before 12:00 noon (GMT+3).');
assert.equal(message([], '2026-12-23T07:00:00.000Z'), '');

console.log('preparation-days tests passed');

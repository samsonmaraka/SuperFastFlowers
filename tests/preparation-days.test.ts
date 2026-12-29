import assert from 'node:assert/strict';
import { getDateInputValue, getEarliestDeliveryDate, getMaximumDeliveryDate, getMinimumDeliveryDate, hasBalloonItem, isCupcakeItem, isNoDeliveryDate, isSunday } from '../lib/preparation-days';
import { formatResumeDate, getBakeryResumeDate, isBakeryItem, isBakeryPaused, toDeliveryDateItem } from '../lib/bakery-pause';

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
assert.equal(earliest([twoDayCupcake], '2026-12-23T09:00:00.000Z'), '2026-12-27', 'after noon two-day cupcakes need two days, then skip 25-26 Dec');
// 8:00 am Kampala: the noon rule never turns a two-day cupcake into a same-day one.
assert.equal(earliest([twoDayCupcake], '2026-12-23T05:00:00.000Z'), '2026-12-24', 'no same-day for two-day cupcakes');
// One-day cupcakes keep same-day before 9 am and next day afterwards.
assert.equal(earliest([oneDayCupcake], '2026-12-23T05:00:00.000Z'), '2026-12-23');
assert.equal(earliest([oneDayCupcake], '2026-12-23T13:00:00.000Z'), '2026-12-24');
// Non-cupcake items are unaffected, and they still hold back a mixed cart.
assert.equal(earliest([twoDayFlowers], '2026-12-23T07:00:00.000Z'), '2026-12-27');
assert.equal(earliest([twoDayCupcake, twoDayFlowers], '2026-12-23T07:00:00.000Z'), '2026-12-27');
assert.equal(earliest([twoDayCupcake, oneDayCupcake], '2026-12-23T07:00:00.000Z'), '2026-12-24');
// 1:00 am Kampala is still the prior UTC day; the date counts from Kampala.
assert.equal(earliest([twoDayCupcake], '2026-12-22T22:00:00.000Z'), '2026-12-24');
assert.equal(getDateInputValue(getMinimumDeliveryDate(2, new Date('2026-12-22T22:00:00.000Z'))), '2026-12-25');

assert.ok(isCupcakeItem({ name: 'Holy Night Nativity Cupcake Box' }));
assert.ok(isCupcakeItem({ name: 'Bear themed baby shower cake', tags: ['cupcakes'] }));
assert.ok(!isCupcakeItem({ name: 'Red Rose Bouquet', tags: ['flowers'] }));

// --- No delivery on 25th and 26th December, every year ---
assert.ok(isNoDeliveryDate('2026-12-25'));
assert.ok(isNoDeliveryDate('2026-12-26'));
assert.ok(isNoDeliveryDate('2027-12-25'));
assert.ok(!isNoDeliveryDate('2026-12-24'));
assert.ok(!isNoDeliveryDate('2026-12-27'));
// 10:00 am Kampala on 24 Dec: cupcakes would be due tomorrow (25th), so they move to the 27th.
assert.equal(earliest([twoDayCupcake], '2026-12-24T07:00:00.000Z'), '2026-12-27');
// Same-day on Christmas morning moves to the 27th too.
assert.equal(earliest([oneDayCupcake], '2026-12-25T05:00:00.000Z'), '2026-12-27');
// The 24th itself is still a delivery day.
assert.equal(earliest([oneDayCupcake], '2026-12-24T05:00:00.000Z'), '2026-12-24');
// A three-day item ordered on the 24th lands on the 27th, which is open.
assert.equal(earliest([{ preparationDays: 3, isCupcake: false }], '2026-12-24T07:00:00.000Z'), '2026-12-27');

// --- No balloons on Sundays ---
assert.ok(hasBalloonItem([{ name: 'Red Rose Bouquet' }, { name: 'Printed Balloons' }]));
assert.ok(!hasBalloonItem([{ name: 'Red Rose Bouquet' }, {}]));
assert.ok(isSunday('2026-12-27'));
assert.ok(!isSunday('2026-12-26'));
assert.ok(!isSunday('2026-12-28'));
const earliestWithBalloons = (preparationDays: number, iso: string) =>
  getDateInputValue(getEarliestDeliveryDate([{ preparationDays, isCupcake: false }], new Date(iso), true));
// Friday 8 Jan + 2 days is Sunday 10 Jan: balloons move to Monday, everything else stays.
assert.equal(earliestWithBalloons(2, '2027-01-08T07:00:00.000Z'), '2027-01-11');
assert.equal(earliest([twoDayFlowers], '2027-01-08T07:00:00.000Z'), '2027-01-10');
// Other days are unaffected.
assert.equal(earliestWithBalloons(2, '2027-01-04T07:00:00.000Z'), '2027-01-06');
// 25-26 Dec 2026 run straight into a Sunday, so both rules apply in turn.
assert.equal(earliestWithBalloons(2, '2026-12-23T07:00:00.000Z'), '2026-12-28');

// --- Pastry Capital deliveries resume on 7 January 2027 ---
const cupcakes = { name: 'Blue Rose Birthday Cupcake Box', preparationDays: 2 };
const flowers = { name: 'Red Rose Bouquet', preparationDays: 2 };
const earliestFor = (items: Array<{ name: string; preparationDays: number }>, iso: string, balloons = false) =>
  getDateInputValue(getEarliestDeliveryDate(items.map((item) => toDeliveryDateItem(item, new Date(iso))), new Date(iso), balloons));
assert.equal(earliestFor([cupcakes], '2026-12-29T04:00:00.000Z'), '2027-01-07');
assert.equal(earliestFor([flowers], '2026-12-29T04:00:00.000Z'), '2026-12-31', 'flowers are unaffected');
assert.equal(earliestFor([cupcakes, flowers], '2026-12-29T04:00:00.000Z'), '2027-01-07', 'a mixed order waits');
// 6 Jan before noon the usual rule already gives the 7th, so the notice has ended.
assert.equal(getBakeryResumeDate(cupcakes, new Date('2027-01-05T07:00:00.000Z')), '2027-01-07');
assert.equal(getBakeryResumeDate(cupcakes, new Date('2027-01-06T08:00:00.000Z')), undefined);
assert.equal(earliestFor([cupcakes], '2027-01-06T08:00:00.000Z'), '2027-01-07');
assert.equal(earliestFor([cupcakes], '2027-01-06T10:00:00.000Z'), '2027-01-08');
// General same-day wording returns at midnight in Kampala (21:00 UTC) on the 7th.
assert.ok(isBakeryPaused(new Date('2027-01-06T20:59:00.000Z')));
assert.ok(!isBakeryPaused(new Date('2027-01-06T21:00:00.000Z')));
assert.ok(isBakeryItem({ name: 'Celebration Cake', vendorName: 'The Pastry Capital' }));
assert.ok(isBakeryItem({ name: 'Bear themed baby shower cake', isBakeryItem: true }), 'the cart line remembers');
assert.ok(!isBakeryItem(flowers));
assert.equal(formatResumeDate('2027-01-07'), 'Thursday 7 January');
assert.equal(formatResumeDate('2027-01-07', 'short'), '7 Jan');

console.log('preparation-days tests passed');

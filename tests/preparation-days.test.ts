import assert from 'node:assert/strict';
import { getDateInputValue, getClosedSundayMessage, getEarliestDeliveryDate, getMaximumDeliveryDate, getMinimumDeliveryDate, hasBalloonItem, isCupcakeItem, isNoDeliveryDate, isSunday } from '../lib/preparation-days';
import { formatResumeDate, getBakeryResumeDate, isBakeryItem } from '../lib/bakery-pause';
import { getCutoffNote, getOrderDelivery, isFlowerItem, type DeliveryLine } from '../lib/delivery-rules';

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
// One-day cupcakes go out the next day all day long, never the same day.
assert.equal(earliest([oneDayCupcake], '2026-12-23T05:00:00.000Z'), '2026-12-24');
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
// Next day from Christmas morning moves to the 27th too.
assert.equal(earliest([oneDayCupcake], '2026-12-25T05:00:00.000Z'), '2026-12-27');
// The 24th itself is still a delivery day.
assert.equal(earliest([oneDayCupcake], '2026-12-23T20:00:00.000Z'), '2026-12-24');
// A three-day item ordered on the 24th lands on the 27th, which is open.
assert.equal(earliest([{ preparationDays: 3, isCupcake: false }], '2026-12-24T07:00:00.000Z'), '2026-12-27');

// --- No balloons on Sundays ---
assert.ok(hasBalloonItem([{ name: 'Red Rose Bouquet' }, { name: 'Printed Balloons' }]));
assert.ok(!hasBalloonItem([{ name: 'Red Rose Bouquet' }, {}]));
assert.ok(isSunday('2026-12-27'));
assert.ok(!isSunday('2026-12-26'));
assert.ok(!isSunday('2026-12-28'));
const earliestWithBalloons = (preparationDays: number, iso: string) =>
  getDateInputValue(getEarliestDeliveryDate([{ preparationDays, isCupcake: false }], new Date(iso), 'balloons'));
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
const earliestFor = (items: DeliveryLine[], iso: string, openSundays: string[] = []) =>
  getDateInputValue(getOrderDelivery(items, new Date(iso), openSundays).earliest);
assert.equal(earliestFor([cupcakes], '2026-12-29T04:00:00.000Z'), '2027-01-07');
assert.equal(earliestFor([flowers], '2026-12-29T04:00:00.000Z'), '2026-12-31', 'flowers are unaffected');
assert.equal(earliestFor([cupcakes, flowers], '2026-12-29T04:00:00.000Z'), '2027-01-07', 'a mixed order waits');
// 6 Jan before noon the usual rule already gives the 7th, so the notice has ended.
assert.equal(getBakeryResumeDate(cupcakes, new Date('2027-01-05T07:00:00.000Z')), '2027-01-07');
assert.equal(getBakeryResumeDate(cupcakes, new Date('2027-01-06T08:00:00.000Z')), undefined);
assert.equal(earliestFor([cupcakes], '2027-01-06T08:00:00.000Z'), '2027-01-07');
assert.equal(earliestFor([cupcakes], '2027-01-06T10:00:00.000Z'), '2027-01-08');
assert.ok(isBakeryItem({ name: 'Celebration Cake', vendorName: 'The Pastry Capital' }));
assert.ok(isBakeryItem({ name: 'Bear themed baby shower cake', isBakeryItem: true }), 'the cart line remembers');
assert.ok(!isBakeryItem(flowers));
assert.equal(formatResumeDate('2027-01-07'), 'Thursday 7 January');
assert.equal(formatResumeDate('2027-01-07', 'short'), '7 Jan');

// --- Everything from The Pastry Capital follows the cupcake rule ---
const bakeryCake = { name: 'Bear themed baby shower cake', vendorName: 'The Pastry Capital', preparationDays: 2 };
const savedBakeryCake = { name: 'Bear themed baby shower cake', isBakeryItem: true, preparationDays: 2 };
for (const iso of ['2027-01-12T07:00:00.000Z', '2027-01-12T10:00:00.000Z']) {
  assert.equal(earliestFor([bakeryCake], iso), earliestFor([savedBakeryCake], iso), 'the server and the cart agree');
}
assert.equal(earliestFor([bakeryCake], '2027-01-12T07:00:00.000Z'), '2027-01-13');
assert.equal(earliestFor([bakeryCake], '2027-01-12T10:00:00.000Z'), '2027-01-14');

// --- Flowers: noon cut-off in Kampala, never same day ---
const bouquet = { name: 'Midnight Red Rose Bouquet', preparationDays: 1 };
const slowBouquet = { name: 'Grand Bouquet', preparationDays: 3 };
const balloon = { name: 'Personalised Bubble Balloon', preparationDays: 0, isAddon: true };
const wine = { name: 'KWV Chardonnay', preparationDays: 0, isAddon: true };
assert.ok(isFlowerItem(bouquet));
assert.ok(isFlowerItem({ name: 'Spring Surprise', categories: ['Flowers'] }));
assert.ok(isFlowerItem({ name: 'Spring Surprise', isFlowerItem: true }), 'the cart line remembers');
assert.ok(!isFlowerItem({ name: 'Birthday Teddy and Floral Cupcake Medley', category: 'flowers' }));
assert.ok(!isFlowerItem({ name: 'Flower Cake', vendorName: 'The Pastry Capital' }));
// Tuesday 12 January 2027: 00:30, 11:59, 12:00 and 23:59 in Kampala.
assert.equal(earliestFor([bouquet], '2027-01-11T21:30:00.000Z'), '2027-01-13');
assert.equal(earliestFor([bouquet], '2027-01-12T08:59:00.000Z'), '2027-01-13');
assert.equal(earliestFor([bouquet], '2027-01-12T09:00:00.000Z'), '2027-01-14');
assert.equal(earliestFor([bouquet], '2027-01-12T20:59:00.000Z'), '2027-01-14');
assert.equal(earliestFor([{ ...bouquet, preparationDays: 0 }], '2027-01-12T05:00:00.000Z'), '2027-01-13', 'never same day');
assert.equal(earliestFor([slowBouquet], '2027-01-12T07:00:00.000Z'), '2027-01-15', 'longer preparation is kept');
assert.equal(earliestFor([slowBouquet], '2027-01-12T10:00:00.000Z'), '2027-01-15');
assert.equal(earliestFor([bouquet, wine], '2027-01-12T07:00:00.000Z'), '2027-01-13', 'add-ons ride along');
// No same-day for anything else either, including an order of add-ons alone.
assert.equal(earliestFor([{ name: 'Hamper', preparationDays: 0 }], '2027-01-12T05:00:00.000Z'), '2027-01-13');
assert.equal(earliestFor([wine], '2027-01-12T05:00:00.000Z'), '2027-01-13');
// Mixed orders use the later date.
const oneDayBox = { name: 'Cupcake Box', preparationDays: 1 };
assert.equal(earliestFor([oneDayBox], '2027-01-12T10:00:00.000Z'), '2027-01-13');
assert.equal(earliestFor([oneDayBox, bouquet], '2027-01-12T10:00:00.000Z'), '2027-01-14');
assert.equal(earliestFor([cupcakes, slowBouquet], '2027-01-12T07:00:00.000Z'), '2027-01-15');

// --- No flowers on Sundays unless the date is opened ---
// Saturday 9 January, 10:00 am in Kampala.
const saturdayMorning = '2027-01-09T07:00:00.000Z';
assert.equal(earliestFor([bouquet], saturdayMorning), '2027-01-11');
assert.equal(earliestFor([bouquet], saturdayMorning, ['2027-01-10']), '2027-01-10', 'an opened Sunday');
assert.equal(earliestFor([bouquet], saturdayMorning, ['2027-01-17']), '2027-01-11', 'only the listed Sunday opens');
assert.equal(earliestFor([bouquet, balloon], saturdayMorning, ['2027-01-10']), '2027-01-11', 'balloons stay closed');
assert.equal(earliestFor([cupcakes], saturdayMorning), '2027-01-10', 'cupcakes still go out on Sundays');
assert.equal(earliestFor([cupcakes, bouquet], saturdayMorning), '2027-01-11');
assert.ok(getClosedSundayMessage('2027-01-10', 'flowers', []));
assert.equal(getClosedSundayMessage('2027-01-10', 'flowers', ['2027-01-10']), '');
assert.ok(getClosedSundayMessage('2027-01-10', 'balloons', ['2027-01-10']));
assert.equal(getClosedSundayMessage('2027-01-11', 'flowers', []), '');
assert.equal(getClosedSundayMessage('2027-01-10', undefined, []), '');

// --- The checkout cut-off note ---
const note = (items: DeliveryLine[], iso: string) => getCutoffNote(items, new Date(iso), []);
assert.equal(note([bouquet], '2027-01-12T07:00:00.000Z'), 'Order flowers before 12:00 noon (Kampala time) to have them delivered tomorrow.');
assert.equal(note([bouquet], '2027-01-12T09:00:00.000Z'), 'Flowers ordered before 12:00 noon (Kampala time) can be delivered the next day, except on Sundays.');
assert.equal(note([cupcakes], '2027-01-12T07:00:00.000Z'), 'Order cupcakes before 12:00 noon (Kampala time) to have them delivered tomorrow.');
assert.equal(note([cupcakes, bouquet], '2027-01-12T07:00:00.000Z'), 'Order cupcakes and flowers before 12:00 noon (Kampala time) to have them delivered tomorrow.');
// No note when noon makes no difference.
assert.equal(note([bouquet], saturdayMorning), '');
assert.equal(note([slowBouquet], '2027-01-12T07:00:00.000Z'), '');
assert.equal(note([cupcakes], '2027-01-04T07:00:00.000Z'), '', 'the bakery pause decides the date');

console.log('preparation-days tests passed');

import type { Product } from '@/lib/types';

export const DEFAULT_PREPARATION_DAYS = 2;

export function getProductPreparationDays(product?: Pick<Product, 'preparationDays'> | null) {
  return typeof product?.preparationDays === 'number' && Number.isFinite(product.preparationDays)
    ? product.preparationDays
    : DEFAULT_PREPARATION_DAYS;
}

export function getRequiredPreparationDays(items: Array<{ productId: string }>, products: Product[]) {
  return Math.max(
    0,
    ...items.map((item) => getProductPreparationDays(products.find((product) => product.id === item.productId)))
  );
}

// Same-day eligibility counts boxes, not cart lines: an order qualifies when every
// gift item in it is a one-day item, whatever the quantity or how the lines are
// split. Expressing it this way means flavour splitting can never move eligibility.
// Called by both the order API and the checkout client so the two cannot disagree —
// if they did, the date picker would offer a date the server rejects.
export function isSameDayEligible(giftItemCount: number, requiredPreparationDays: number) {
  return giftItemCount > 0 && requiredPreparationDays <= 1;
}

export function getDateOnlyAtUtcMidnight(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isBeforeSameDayDeliveryCutoff(now = new Date()) {
  const gmtPlus3Time = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return gmtPlus3Time.getUTCHours() < 9;
}

export function getGmtPlus3DateOnlyAtUtcMidnight(now = new Date()) {
  const gmtPlus3Time = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(gmtPlus3Time.getUTCFullYear(), gmtPlus3Time.getUTCMonth(), gmtPlus3Time.getUTCDate()));
}

// Counts preparation days from Kampala's date, not the UTC date, so an order placed
// between midnight and 3:00 am (GMT+3) doesn't gain a day.
export function getMinimumDeliveryDate(preparationDays: number, now = new Date()) {
  const min = getGmtPlus3DateOnlyAtUtcMidnight(now);
  min.setUTCDate(min.getUTCDate() + preparationDays);
  return min;
}

// Cupcakes ordered before noon (GMT+3) can go out the next day, whatever their
// usual preparation time. After noon they fall back to their normal preparation days.
export const NEXT_DAY_CUPCAKE_CUTOFF_HOUR = 12;

export function isCupcakeItem(item?: { name?: string; tags?: string[] } | null) {
  if (!item) return false;
  return /cupcake/i.test(item.name ?? '') || (item.tags ?? []).some((tag) => /cupcake/i.test(tag));
}

export function isBeforeNextDayCupcakeCutoff(now = new Date()) {
  const gmtPlus3Time = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return gmtPlus3Time.getUTCHours() < NEXT_DAY_CUPCAKE_CUTOFF_HOUR;
}

// Days we never deliver, every year, as MM-DD: Christmas Day and Boxing Day.
export const NO_DELIVERY_DAYS = ['12-25', '12-26'];
export const NO_DELIVERY_DAYS_MESSAGE = 'We do not deliver on 25th and 26th December. Please choose another date.';

export function isNoDeliveryDate(date: Date | string) {
  const parsedDate = typeof date === 'string' ? getDateOnlyAtUtcMidnight(date) : date;
  if (!parsedDate) return false;
  return NO_DELIVERY_DAYS.includes(getDateInputValue(parsedDate).slice(5));
}

// Balloons are never delivered on a Sunday. Matched on name alone, for gifts and
// add-ons alike, because the name is all the cart stores: the checkout calendar and
// the order API must reach the same answer.
export const BALLOON_SUNDAY_MESSAGE = 'We do not deliver balloons on Sundays. Please choose another day, or remove the balloons from your cart.';

export function hasBalloonItem(items: Array<{ name?: string }>) {
  return items.some((item) => /balloon/i.test(item.name ?? ''));
}

export function isSunday(date: Date | string) {
  const parsedDate = typeof date === 'string' ? getDateOnlyAtUtcMidnight(date) : date;
  return parsedDate?.getUTCDay() === 0;
}

// Moves a date forward past any no-delivery days, and past Sundays for balloon orders.
export function getNextDeliverableDate(date: Date, hasBalloons = false) {
  const next = new Date(date.getTime());
  while (isNoDeliveryDate(next) || (hasBalloons && isSunday(next))) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

// notBefore (YYYY-MM-DD) is set while the item's vendor is not delivering; see lib/bakery-pause.ts.
export type DeliveryDateItem = { preparationDays: number; isCupcake: boolean; notBefore?: string };

// The one place the earliest delivery date is worked out. The order API, checkout
// and cart all call it, so the date picker can never offer a date the server rejects.
export function getEarliestDeliveryDate(items: DeliveryDateItem[], now = new Date(), hasBalloons = false) {
  let earliest = getEarliestPreparedDate(items, now);
  for (const item of items) {
    const notBefore = item.notBefore ? getDateOnlyAtUtcMidnight(item.notBefore) : null;
    if (notBefore && notBefore > earliest) earliest = notBefore;
  }
  return getNextDeliverableDate(earliest, hasBalloons);
}

// The earliest date the items could be ready, before a vendor's pause or no-delivery days are applied.
export function getEarliestPreparedDate(items: DeliveryDateItem[], now = new Date()) {
  // Same-day eligibility reads the item's real preparation days: the noon cupcake
  // rule only ever brings a date forward to tomorrow, never to today.
  const requiredPreparationDays = Math.max(0, ...items.map((item) => item.preparationDays));
  if (isSameDayEligible(items.length, requiredPreparationDays) && isBeforeSameDayDeliveryCutoff(now)) {
    return getGmtPlus3DateOnlyAtUtcMidnight(now);
  }

  const beforeCupcakeCutoff = isBeforeNextDayCupcakeCutoff(now);
  const effectivePreparationDays = Math.max(
    0,
    ...items.map((item) =>
      item.isCupcake && beforeCupcakeCutoff ? Math.min(item.preparationDays, 1) : item.preparationDays
    )
  );
  return getMinimumDeliveryDate(effectivePreparationDays, now);
}

export function getMaximumDeliveryDate(now = new Date()) {
  const max = getGmtPlus3DateOnlyAtUtcMidnight(now);
  max.setUTCDate(max.getUTCDate() + 14);
  return max;
}

export function getDateInputValue(date: Date) {
  return date.toISOString().split('T')[0];
}

function getOrdinalSuffix(day: number) {
  if (day >= 11 && day <= 13) return 'th';

  switch (day % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

export function formatDeliveryDateLabel(date: Date | string) {
  const parsedDate = typeof date === 'string' ? new Date(`${date}T00:00:00.000Z`) : date;
  if (Number.isNaN(parsedDate.getTime())) return typeof date === 'string' ? date : '';

  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(parsedDate);
  const month = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(parsedDate);
  const day = parsedDate.getUTCDate();
  const year = parsedDate.getUTCFullYear();

  return `${weekday} ${day}${getOrdinalSuffix(day)} ${month} ${year}`;
}

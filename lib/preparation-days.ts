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

export function getDateOnlyAtUtcMidnight(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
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

// The daily order cut-off, in Kampala time (GMT+3). Before it, cupcakes can go out the
// next day whatever their usual preparation time, and so can flowers that need no longer
// than a day. From noon, cupcakes need their usual time and flowers at least two days.
export const CUTOFF_HOUR = 12;

export function isCupcakeItem(item?: { name?: string; tags?: string[] } | null) {
  if (!item) return false;
  return /cupcake/i.test(item.name ?? '') || (item.tags ?? []).some((tag) => /cupcake/i.test(tag));
}

export function isBeforeCutoff(now = new Date()) {
  const gmtPlus3Time = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return gmtPlus3Time.getUTCHours() < CUTOFF_HOUR;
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

// Flowers are not delivered on Sundays unless stock is confirmed on the Saturday.
// To open a Sunday for flowers, add its date here as 'YYYY-MM-DD', for example
// ['2027-01-10']. Balloons stay closed every Sunday, whatever is listed.
export const OPEN_FLOWER_SUNDAYS: string[] = [];
export const FLOWER_SUNDAY_MESSAGE = 'We are not delivering flowers on this Sunday. Please choose another day.';

// Why an order can't go out on Sundays. Balloons win when an order has both.
export type SundayClosure = 'balloons' | 'flowers';

// The message when this date is a Sunday the order can't be delivered on, otherwise empty.
export function getClosedSundayMessage(date: Date | string, closure?: SundayClosure, openFlowerSundays = OPEN_FLOWER_SUNDAYS) {
  if (!closure || !isSunday(date)) return '';
  if (closure === 'balloons') return BALLOON_SUNDAY_MESSAGE;
  const value = typeof date === 'string' ? date : getDateInputValue(date);
  return openFlowerSundays.includes(value) ? '' : FLOWER_SUNDAY_MESSAGE;
}

// Moves a date forward past any no-delivery days, and past Sundays closed to this order.
export function getNextDeliverableDate(date: Date, closure?: SundayClosure, openFlowerSundays = OPEN_FLOWER_SUNDAYS) {
  const next = new Date(date.getTime());
  while (isNoDeliveryDate(next) || getClosedSundayMessage(next, closure, openFlowerSundays)) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

// notBefore (YYYY-MM-DD) is set while the item's vendor is not delivering; see lib/bakery-pause.ts.
export type DeliveryDateItem = { preparationDays: number; isCupcake: boolean; isFlower?: boolean; notBefore?: string };

// Callers with an order should use getOrderDelivery in lib/delivery-rules.ts, which
// works out the items and the Sunday closure the same way everywhere.
export function getEarliestDeliveryDate(items: DeliveryDateItem[], now = new Date(), closure?: SundayClosure, openFlowerSundays = OPEN_FLOWER_SUNDAYS) {
  let earliest = getEarliestPreparedDate(items, now);
  for (const item of items) {
    const notBefore = item.notBefore ? getDateOnlyAtUtcMidnight(item.notBefore) : null;
    if (notBefore && notBefore > earliest) earliest = notBefore;
  }
  return getNextDeliverableDate(earliest, closure, openFlowerSundays);
}

// The earliest date the items could be ready, before a vendor's pause or closed days
// are applied. Never today: there is no same-day delivery. The slowest item decides.
export function getEarliestPreparedDate(items: DeliveryDateItem[], now = new Date()) {
  const beforeCutoff = isBeforeCutoff(now);
  const days = items.map((item) => {
    if (item.isCupcake) return beforeCutoff ? Math.min(item.preparationDays, 1) : item.preparationDays;
    if (item.isFlower) return Math.max(item.preparationDays, beforeCutoff ? 1 : 2);
    return item.preparationDays;
  });
  return getMinimumDeliveryDate(Math.max(1, ...days), now);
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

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

export const SAME_DAY_CUTOFF_HOUR = 9;

export function isBeforeSameDayDeliveryCutoff(now = new Date()) {
  const gmtPlus3Time = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return gmtPlus3Time.getUTCHours() < SAME_DAY_CUTOFF_HOUR;
}

export function getGmtPlus3DateOnlyAtUtcMidnight(now = new Date()) {
  const gmtPlus3Time = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(gmtPlus3Time.getUTCFullYear(), gmtPlus3Time.getUTCMonth(), gmtPlus3Time.getUTCDate()));
}

// Counts preparation days from Kampala's date, not the UTC date, so an order placed
// between midnight and 3:00 am (GMT+3) doesn't lose a day of preparation.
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

export type DeliveryDateItem = { preparationDays: number; isCupcake: boolean };

// The one place the earliest delivery date is worked out. The order API, checkout
// and cart all call it, so the date picker can never offer a date the server rejects.
export function getEarliestDeliveryDate(items: DeliveryDateItem[], now = new Date()) {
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

function formatCutoffHour(hour: number) {
  return hour === 12 ? '12:00 noon' : `${hour % 12 || 12}:00 ${hour < 12 ? 'am' : 'pm'}`;
}

// The delivery sentence customers read, on the product page and at checkout. Dates and
// cutoffs are read off getEarliestDeliveryDate itself rather than restated here, so the
// wording follows the delivery rule whenever that rule changes.
export function getDeliveryMessage(items: DeliveryDateItem[], now = new Date()) {
  if (items.length === 0) return '';

  const today = getGmtPlus3DateOnlyAtUtcMidnight(now);
  // Today's date sits at UTC midnight, so Kampala's clock hour is three hours behind it.
  const atKampalaHour = (hour: number) => new Date(today.getTime() + (hour - 3) * 60 * 60 * 1000);
  const earliest = getEarliestDeliveryDate(items, now);
  const daysAway = Math.round((earliest.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  const label = formatDeliveryDateLabel(earliest);
  const day = daysAway === 0 ? `today, ${label}` : daysAway === 1 ? `tomorrow, ${label}` : label;

  // The next cutoff today that would push the date back, if there is one.
  const deadline = [SAME_DAY_CUTOFF_HOUR, NEXT_DAY_CUPCAKE_CUTOFF_HOUR].find(
    (hour) => atKampalaHour(hour) > now && getEarliestDeliveryDate(items, atKampalaHour(hour)) > earliest
  );
  if (deadline !== undefined) {
    const message = `Earliest delivery is ${day}, if you order before ${formatCutoffHour(deadline)} (GMT+3).`;
    return daysAway === 0 ? `${message} Same-day delivery is not guaranteed.` : message;
  }

  // Past the noon cutoff: say what ordering earlier in the day would have allowed.
  const justBeforeNoon = new Date(atKampalaHour(NEXT_DAY_CUPCAKE_CUTOFF_HOUR).getTime() - 1);
  const missedNextDay = daysAway > 1 && getEarliestDeliveryDate(items, justBeforeNoon) < earliest;
  return missedNextDay
    ? `Earliest delivery is ${day}. Orders placed before ${formatCutoffHour(NEXT_DAY_CUPCAKE_CUTOFF_HOUR)} (GMT+3) can be delivered the next day.`
    : `Earliest delivery is ${day}.`;
}

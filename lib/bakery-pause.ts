import {
  DEFAULT_PREPARATION_DAYS,
  getDateInputValue,
  getDateOnlyAtUtcMidnight,
  getEarliestDeliveryDate,
  isCupcakeItem,
  type DeliveryDateItem
} from '@/lib/preparation-days';

// The first day The Pastry Capital can deliver again. Customers can still order;
// they just can't pick an earlier date. The notices stop by themselves once the
// date no longer holds an order back. To reuse this, change the date (checkout only
// accepts dates up to 14 days ahead). To switch it off early, use a past date.
export const BAKERY_DELIVERIES_RESUME = '2027-01-07';

export type BakeryCandidate = {
  name?: string;
  tags?: string[];
  vendorName?: string;
  preparationDays?: number;
  // Saved on the cart line, which stores neither tags nor the vendor's name.
  isBakeryItem?: boolean;
};

// Everything The Pastry Capital makes counts as a cupcake for delivery dates.
export function isBakeryItem(item: BakeryCandidate) {
  return item.isBakeryItem === true || /pastry\s*capital/i.test(item.vendorName ?? '') || isCupcakeItem(item);
}

// The resume date when it is what holds this item back, otherwise undefined.
export function getBakeryResumeDate(item: BakeryCandidate, now = new Date(), resumeDate = BAKERY_DELIVERIES_RESUME) {
  if (!isBakeryItem(item)) return undefined;
  const usualDate = getEarliestDeliveryDate(
    [{ preparationDays: item.preparationDays ?? DEFAULT_PREPARATION_DAYS, isCupcake: true }],
    now
  );
  return getDateInputValue(usualDate) < resumeDate ? resumeDate : undefined;
}

// The bakery's part of an item's delivery rules; see lib/delivery-rules.ts for the rest.
export function toBakeryDeliveryItem(item: BakeryCandidate, now = new Date()): DeliveryDateItem {
  return {
    preparationDays: item.preparationDays ?? DEFAULT_PREPARATION_DAYS,
    isCupcake: isBakeryItem(item),
    notBefore: getBakeryResumeDate(item, now)
  };
}

// "7 Jan", "7 January" or "Thursday 7 January".
export function formatResumeDate(value: string, style: 'short' | 'medium' | 'long' = 'long') {
  const date = getDateOnlyAtUtcMidnight(value);
  if (!date) return value;
  const month = new Intl.DateTimeFormat('en-US', { month: style === 'short' ? 'short' : 'long', timeZone: 'UTC' }).format(date);
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(date);
  return `${style === 'long' ? `${weekday} ` : ''}${date.getUTCDate()} ${month}`;
}

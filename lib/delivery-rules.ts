import { isBakeryItem, toBakeryDeliveryItem, type BakeryCandidate } from '@/lib/bakery-pause';
import { normalizeCategorySlug } from '@/lib/categories';
import {
  CUTOFF_HOUR,
  formatDeliveryDateLabel,
  getDateInputValue,
  getEarliestDeliveryDate,
  getMinimumDeliveryDate,
  getGmtPlus3DateOnlyAtUtcMidnight,
  hasBalloonItem,
  isBeforeCutoff,
  OPEN_FLOWER_SUNDAYS,
  type DeliveryDateItem,
  type SundayClosure
} from '@/lib/preparation-days';

// One line of an order: a catalogue product, a saved cart line, or an add-on.
export type DeliveryLine = BakeryCandidate & {
  category?: string;
  categories?: string[];
  isAddon?: boolean;
  // Saved on the cart line, which does not store the product's categories.
  isFlowerItem?: boolean;
};

// Bakery items are never flowers, even when named "Blue Rose" or listed under Flowers.
export function isFlowerItem(item: DeliveryLine) {
  if (isBakeryItem(item)) return false;
  return (
    item.isFlowerItem === true ||
    /bouquet|flower/i.test(item.name ?? '') ||
    [item.category, ...(item.categories ?? [])].some((value) => value && normalizeCategorySlug(value) === 'flowers')
  );
}

export function toDeliveryDateItem(item: DeliveryLine, now = new Date()): DeliveryDateItem {
  return { ...toBakeryDeliveryItem(item, now), isFlower: isFlowerItem(item) };
}

export type OrderDelivery = { earliest: Date; sundayClosure: SundayClosure | undefined; dateItems: DeliveryDateItem[] };

// The one place an order's delivery rules are worked out. The cart, the checkout
// calendar and the order API all pass it every line of the order, so they agree.
export function getOrderDelivery(lines: DeliveryLine[], now = new Date(), openFlowerSundays = OPEN_FLOWER_SUNDAYS): OrderDelivery {
  // Add-ons ride along with the main gift and don't affect its date, unless they are flowers.
  const dateItems = lines.filter((line) => !line.isAddon || isFlowerItem(line)).map((line) => toDeliveryDateItem(line, now));
  // Balloons are the stricter rule: no Sunday is ever opened for them.
  const sundayClosure = hasBalloonItem(lines) ? 'balloons' : dateItems.some((item) => item.isFlower) ? 'flowers' : undefined;
  return { earliest: getEarliestDeliveryDate(dateItems, now, sundayClosure, openFlowerSundays), sundayClosure, dateItems };
}

// The "order before 12 noon" note at checkout. Empty when ordering before or after
// noon today gives the same date, so it never promises a date the calendar blocks.
export function getCutoffNote(lines: DeliveryLine[], now = new Date(), openFlowerSundays = OPEN_FLOWER_SUNDAYS) {
  // Midnight in Kampala is 21:00 UTC the day before.
  const startOfDay = getGmtPlus3DateOnlyAtUtcMidnight(now).getTime() - 3 * 60 * 60 * 1000;
  const noon = new Date(startOfDay + CUTOFF_HOUR * 60 * 60 * 1000);
  const before = getOrderDelivery(lines, new Date(startOfDay), openFlowerSundays);
  const after = getOrderDelivery(lines, noon, openFlowerSundays);
  const beforeDate = getDateInputValue(before.earliest);
  if (beforeDate === getDateInputValue(after.earliest)) return '';

  const hasCupcakes = before.dateItems.some((item) => item.isCupcake && item.preparationDays > 1);
  const hasFlowers = before.dateItems.some((item) => item.isFlower);
  const gifts = hasCupcakes && hasFlowers ? 'cupcakes and flowers' : hasFlowers ? 'flowers' : 'cupcakes';

  if (isBeforeCutoff(now)) {
    const isTomorrow = beforeDate === getDateInputValue(getMinimumDeliveryDate(1, now));
    return `Order ${gifts} before 12:00 noon (Kampala time) to have them delivered ${isTomorrow ? 'tomorrow' : `on ${formatDeliveryDateLabel(beforeDate)}`}.`;
  }
  const subject = gifts.charAt(0).toUpperCase() + gifts.slice(1);
  return `${subject} ordered before 12:00 noon (Kampala time) can be delivered the next day${hasFlowers ? ', except on Sundays' : ''}.`;
}

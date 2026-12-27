export type DeliveryPin = { lat?: number; lng?: number };

export const DELIVERY_FEE_PER_VENDOR = 10000;
export const DELIVERY_CENTER = { lat: 0.3234076674057918, lng: 32.588053988158514 };
export const DELIVERY_FREE_RADIUS_KM = 5;
export const DELIVERY_RATE_PER_KM = 2000;
export const MAX_DISTANCE_SURCHARGE = 45000;
export const DELIVERY_FEE_ROUNDING_INCREMENT = 500;

// Sent by the checkout map whenever the pin moves; detail is the pin, or null.
export const DELIVERY_PIN_EVENT = 'giftora-delivery-pin-updated';
export const DELIVERY_PIN_SECTION_ID = 'delivery-pin-section';
export const DELIVERY_PIN_REQUIRED_MESSAGE =
  'Please drop a pin on the map to show us where to deliver before you pay. If the map is not working, you can order on WhatsApp instead.';

// Delivery is charged per distinct vendor fulfilling the order. Add-ons ride along
// with the main gift and never carry their own vendor, so they are ignored here.
export function countOrderVendors(items: Array<{ vendorId?: string; isAddon?: boolean }>) {
  const vendorIds = new Set<string>();
  for (const item of items) {
    if (item.isAddon) continue;
    if (typeof item.vendorId === 'string' && item.vendorId.trim()) vendorIds.add(item.vendorId);
  }
  return vendorIds.size;
}

export function calculateVendorDeliveryFee(items: Array<{ vendorId?: string; isAddon?: boolean }>) {
  return countOrderVendors(items) * DELIVERY_FEE_PER_VENDOR;
}

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function roundDeliveryFee(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.ceil(amount / DELIVERY_FEE_ROUNDING_INCREMENT) * DELIVERY_FEE_ROUNDING_INCREMENT;
}

// Extra charge for drop-offs beyond the free radius, by straight-line distance.
// Without a delivery pin the distance is unknown, so nothing is added.
export function calculateDistanceSurcharge(pin?: DeliveryPin | null) {
  if (typeof pin?.lat !== 'number' || typeof pin?.lng !== 'number') return 0;
  const distanceKm = haversineDistanceKm(DELIVERY_CENTER.lat, DELIVERY_CENTER.lng, pin.lat, pin.lng);
  const surcharge = roundDeliveryFee((distanceKm - DELIVERY_FREE_RADIUS_KM) * DELIVERY_RATE_PER_KM);
  return Math.min(surcharge, MAX_DISTANCE_SURCHARGE);
}

// The single delivery fee customers see and pay. The surcharge applies once per
// order, and its breakdown must never be shown to customers.
export function calculateOrderDeliveryFee(items: Array<{ vendorId?: string; isAddon?: boolean }>, pin?: DeliveryPin | null) {
  if (!items.length) return 0;
  return calculateVendorDeliveryFee(items) + calculateDistanceSurcharge(pin);
}

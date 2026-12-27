import assert from 'node:assert/strict';
import { DELIVERY_CENTER, calculateOrderDeliveryFee } from '../lib/delivery-fee';

const oneVendor = [{ vendorId: 'a' }, { vendorId: 'a' }, { isAddon: true }];
const twoVendors = [{ vendorId: 'a' }, { vendorId: 'b' }];
const kmPerDegree = (6371 * Math.PI) / 180;
const kmNorth = (km: number) => ({ lat: DELIVERY_CENTER.lat + km / kmPerDegree, lng: DELIVERY_CENTER.lng });

assert.equal(calculateOrderDeliveryFee(oneVendor), 10000, 'no pin: base fee only');
assert.equal(calculateOrderDeliveryFee(oneVendor, {}), 10000, 'missing coordinates: base fee only');
assert.equal(calculateOrderDeliveryFee(oneVendor, DELIVERY_CENTER), 10000);
assert.equal(calculateOrderDeliveryFee(oneVendor, kmNorth(4.99)), 10000, 'inside the free radius');
assert.equal(calculateOrderDeliveryFee(oneVendor, kmNorth(5.1)), 10500, 'part kilometres round up to the next 500');
assert.equal(calculateOrderDeliveryFee(oneVendor, kmNorth(9.99)), 20000, '5 km beyond the radius adds 10,000');
assert.equal(calculateOrderDeliveryFee(oneVendor, kmNorth(27.49)), 55000, 'reaches the cap');
assert.equal(calculateOrderDeliveryFee(oneVendor, kmNorth(300)), 55000, 'never exceeds the cap');
assert.equal(calculateOrderDeliveryFee(twoVendors, kmNorth(300)), 65000, 'surcharge applies once per order');
assert.equal(calculateOrderDeliveryFee([], kmNorth(300)), 0, 'empty cart');

console.log('delivery-fee tests passed');

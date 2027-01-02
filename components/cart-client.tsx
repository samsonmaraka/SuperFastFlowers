'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { calculateVendorDeliveryFee } from '@/lib/delivery-fee';
import { formatUgx } from '@/lib/format';
import { CartItem, readCart, writeCart } from '@/lib/cart-storage';
import { getFlavourLabel } from '@/lib/flavours';
import { CUSTOMIZABLE_ADDON_MAX_QUANTITY, isCustomizableAddon } from '@/lib/addon-message';
import { formatDeliveryDateLabel, getDateInputValue } from '@/lib/preparation-days';
import { formatResumeDate, getBakeryResumeDate } from '@/lib/bakery-pause';
import { getOrderDelivery } from '@/lib/delivery-rules';

const TEMPLATE_PRODUCT_NAME = 'Celebration Bloom Vase';

export function CartClient() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [now, setNow] = useState(() => new Date());

  // Keeps the earliest date right when the noon cut-off passes with the cart open.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncFromStorage = () => {
      const storedCart = readCart();
      const cleanCart = storedCart.filter((item) => item?.name !== TEMPLATE_PRODUCT_NAME);
      setItems(cleanCart);

      if (cleanCart.length !== storedCart.length) {
        writeCart(cleanCart);
      }
    };

    syncFromStorage();
    window.addEventListener('giftora-cart-updated', syncFromStorage);
    window.addEventListener('storage', syncFromStorage);

    return () => {
      window.removeEventListener('giftora-cart-updated', syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );
  const deliveryFee = useMemo(() => calculateVendorDeliveryFee(items), [items]);
  const earliestDeliveryDateLabel = useMemo(() => formatDeliveryDateLabel(getOrderDelivery(items, now).earliest), [items, now]);

  const giftItems = items.filter((item) => !item.isAddon);
  const resumeDate = giftItems.map((item) => getBakeryResumeDate(item, now)).find(Boolean);
  // Only a gift that could arrive sooner on its own is worth a separate order.
  const hasSoonerGift = giftItems.some(
    (item) => resumeDate && getDateInputValue(getOrderDelivery([item], now).earliest) < resumeDate
  );

  const updateQty = (lineId: string, quantity: number) => {
    const next = items.map((i) => {
      if (i.lineId !== lineId) return i;
      const cap = i.isAddon && isCustomizableAddon(i) ? CUSTOMIZABLE_ADDON_MAX_QUANTITY : Infinity;
      return { ...i, quantity: Math.min(cap, Math.max(1, quantity)) };
    });
    setItems(next);
    writeCart(next);
    window.dispatchEvent(new Event('giftora-cart-updated'));
  };

  const removeItem = (lineId: string) => {
    const next = items.filter((i) => i.lineId !== lineId);
    setItems(next);
    writeCart(next);
    window.dispatchEvent(new Event('giftora-cart-updated'));
  };

  if (!items.length) return <p className="text-gray-600">Your cart is empty.</p>;

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div key={item.lineId} className="flex items-center justify-between rounded-lg border border-blush bg-white p-4">
          <div>
            <p className="font-medium">
              {item.name}
              {item.isAddon ? (
                <span className="ml-2 rounded-full bg-pink-100 px-2 py-0.5 text-xs font-semibold text-pink-700">Add-on</span>
              ) : null}
            </p>
            {item.flavour ? (
              <p className="text-sm font-semibold text-pink-700">{getFlavourLabel(item.flavour)}</p>
            ) : null}
            {!item.isAddon && getBakeryResumeDate(item, now) ? (
              <p className="text-sm font-medium text-amber-900">Available from {formatResumeDate(getBakeryResumeDate(item, now)!, 'medium')}</p>
            ) : null}
            {item.message ? <p className="text-sm text-pink-700">Message: “{item.message}”</p> : null}
            {(item.customizations || []).map((entry) => (
              <p key={entry.name} className="text-sm text-pink-700">
                {entry.name}: “{entry.value}”
              </p>
            ))}
            <p className="text-sm text-gray-600">UGX {formatUgx(item.price)} each</p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="number"
              value={item.quantity}
              min={1}
              max={item.isAddon && isCustomizableAddon(item) ? CUSTOMIZABLE_ADDON_MAX_QUANTITY : undefined}
              onChange={(e) => updateQty(item.lineId, Number(e.target.value))}
              className="w-16 rounded border p-1"
            />
            <button
              type="button"
              onClick={() => removeItem(item.lineId)}
              className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-100"
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <div className="rounded-lg border border-dashed border-pink-200 bg-pink-50 p-4 text-sm text-gray-700">
        <div className="flex items-center justify-between gap-4">
          <span>Items subtotal</span>
          <span className="font-semibold text-ink">UGX {formatUgx(total)}</span>
        </div>
        {deliveryFee > 0 ? (
          <div className="mt-2 flex items-center justify-between gap-4">
            <span>Delivery fee</span>
            <span className="font-semibold text-ink">UGX {formatUgx(deliveryFee)}</span>
          </div>
        ) : null}
        <p className="mt-2 text-xs text-gray-600">Final delivery fee might change depending on the distance.</p>
        <p className="mt-2 text-xs text-gray-600">
          The earliest delivery date for this cart is {earliestDeliveryDateLabel}.
        </p>
      </div>
      {resumeDate && hasSoonerGift ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Gifts in one order arrive together, so this order can be delivered from {earliestDeliveryDateLabel}. Need the other
          gifts sooner? Place a separate order for them.
        </p>
      ) : null}
      <p className="text-lg font-semibold">Total: UGX {formatUgx(total + deliveryFee)}</p>
      <Link href="/checkout" className="inline-block rounded bg-ink px-4 py-2 text-white">
        Continue to checkout
      </Link>
    </div>
  );
}

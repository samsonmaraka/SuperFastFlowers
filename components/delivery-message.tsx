'use client';

import { useEffect, useState } from 'react';
import { readCart } from '@/lib/cart-storage';
import { DEFAULT_PREPARATION_DAYS, DeliveryDateItem, getDeliveryMessage, isCupcakeItem } from '@/lib/preparation-days';

// Starts from the server's time so the first render matches, then keeps up with the
// clock so the message changes when a cutoff passes while the page is open.
export function DeliveryMessage({ items, initialNow }: { items: DeliveryDateItem[]; initialNow: number }) {
  const [now, setNow] = useState(() => new Date(initialNow));

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <>{getDeliveryMessage(items, now)}</>;
}

export function CartDeliveryMessage({ initialNow }: { initialNow: number }) {
  const [items, setItems] = useState<DeliveryDateItem[]>([]);

  useEffect(() => {
    const syncCart = () =>
      setItems(
        readCart()
          .filter((item) => !item.isAddon)
          .map((item) => ({
            preparationDays: item.preparationDays ?? DEFAULT_PREPARATION_DAYS,
            isCupcake: isCupcakeItem(item)
          }))
      );
    syncCart();

    window.addEventListener('giftora-cart-updated', syncCart);
    window.addEventListener('storage', syncCart);
    return () => {
      window.removeEventListener('giftora-cart-updated', syncCart);
      window.removeEventListener('storage', syncCart);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <span className="block rounded border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-900">
      <DeliveryMessage items={items} initialNow={initialNow} />
    </span>
  );
}

import Link from 'next/link';
import { CheckoutClient } from '@/components/checkout-client';
import { DeliveryPinMap } from '@/components/delivery-pin-map';
import { getDateInputValue, getMaximumDeliveryDate, getMinimumDeliveryDate, getNextDeliverableDate } from '@/lib/preparation-days';

// Date limits depend on the current day and must not be frozen into a static build.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false }
};
export default function CheckoutPage() {
  const today = new Date();
  const minDeliveryDate = getDateInputValue(getNextDeliverableDate(getMinimumDeliveryDate(0, today)));
  const maxDeliveryDate = getDateInputValue(getMaximumDeliveryDate(today));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-3 text-3xl font-semibold">Checkout</h1>
      <p className="mb-5 text-gray-700">
        Enter the delivery details, then pay securely with Pesapal to confirm your Sendagift UG order.
      </p>
      <CheckoutClient>
        <form action="/api/orders" method="post" className="space-y-4">
          <section className="space-y-3 rounded-xl border bg-white p-6">
            <h2 className="text-xl font-semibold text-ink">Recipient Details</h2>
            <input
              name="recipientName"
              required
              placeholder="Name of recipient"
              className="w-full rounded border p-2"
            />
            <input
              name="recipientPhone"
              type="tel"
              required
              placeholder="Phone number of recipient"
              className="w-full rounded border p-2"
            />
            <label className="block space-y-1">
              <span className="text-sm font-medium text-gray-800">Choose day of delivery</span>
              <span id="same-day-delivery-warning" className="block" />
              <input
                name="deliveryDate"
                type="date"
                required
                min={minDeliveryDate}
                max={maxDeliveryDate}
                className="w-full rounded border p-2"
              />
              <span className="text-xs text-gray-600">Delivery date must be within 14 days. We do not deliver on 25th and 26th December. Items that need more preparation automatically move the earliest available date.</span>
            </label>
            <p className="text-center text-lg font-bold text-ink">
              We only deliver to Kampala Region and Entebbe area for now
            </p>
            <input type="hidden" name="region" value="Kampala Region" />
            <input type="hidden" name="cityId" value="delivery-pin" />
            <DeliveryPinMap />
            <textarea
              name="note"
              placeholder="Type a note for your loved one that will be delivered with the gift"
              className="w-full rounded border p-2"
              rows={5}
            />
          </section>

          <section className="space-y-3 rounded-xl border bg-white p-6">
            <h2 className="text-xl font-semibold text-ink">Your details</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-sm font-medium text-gray-800">Email address</span>
                <input name="email" type="email" required placeholder="Email" className="w-full rounded border p-2" />
                <span className="text-xs text-gray-600">Notifications will be sent here.</span>
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-medium text-gray-800">
                  Mobile number <span className="font-normal text-gray-500">(optional)</span>
                </span>
                <input
                  name="customerPhone"
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  placeholder="e.g. 0756924285"
                  title="Mobile number must be 10 digits, e.g. 0756924285"
                  className="w-full rounded border p-2"
                />
                <span className="text-xs text-gray-600">10 digits, e.g. 0756924285.</span>
              </label>
            </div>
          </section>
        </form>
      </CheckoutClient>
      <p className="mt-6 text-sm text-gray-600">
        Need bulk orders?{' '}
        <Link href="/contact" className="text-pink-700">
          Contact us here.
        </Link>
      </p>
    </div>
  );
}

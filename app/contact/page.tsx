import type { Metadata } from 'next';
import Link from 'next/link';
import { isBakeryPaused } from '@/lib/bakery-pause';
import { JsonLd, STORE_DELIVERY_AREAS, STORE_EMAIL, STORE_PHONE, storeJsonLd, storeWhatsAppUrl } from '@/lib/seo';

// The same-day wording depends on today's date and must not be frozen into a static build.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Contact Sendagift UG on WhatsApp, by phone or by email for gift orders and delivery questions. We deliver cakes, flowers, cupcakes and hampers across Kampala and Entebbe in Uganda.',
  alternates: { canonical: '/contact' }
};

const WHATSAPP_URL = storeWhatsAppUrl("Hello Sendagift UG, I'd like some help with a gift.");

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <JsonLd data={storeJsonLd()} />

      <header className="space-y-3">
        <h1 className="text-3xl font-semibold">Contact us</h1>
        <p className="text-gray-700">
          Need help choosing a gift, tracking an order, or planning a surprise delivery? We are happy to help — reach
          us any time on WhatsApp, by phone or by email.
        </p>
      </header>

      <section className="space-y-4">
        <div className="flex flex-col gap-4 rounded-xl border border-green-200 bg-green-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">Text us on WhatsApp</h2>
            <p className="mt-1 text-gray-700">
              Chat with us on <span className="whitespace-nowrap">{STORE_PHONE}</span> — send a photo, ask about a
              gift, or check on an order.
            </p>
          </div>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-[#1ebe5b] focus:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.79-1.31l-.34-.2-3.56.93.95-3.47-.22-.36a9.39 9.39 0 0 1-1.44-5.01c0-5.19 4.23-9.42 9.42-9.42a9.36 9.36 0 0 1 6.66 2.76 9.36 9.36 0 0 1 2.75 6.66c0 5.19-4.23 9.42-9.42 9.42m8.02-17.44A11.27 11.27 0 0 0 12.05.75C5.8.75.71 5.84.71 12.09c0 2 .52 3.95 1.52 5.67L.62 23.25l5.62-1.47a11.3 11.3 0 0 0 5.8 1.48h.01c6.25 0 11.34-5.09 11.34-11.34 0-3.03-1.18-5.88-3.32-8.02" />
            </svg>
            Chat on WhatsApp
          </a>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-blush bg-white p-5">
            <h2 className="text-lg font-semibold text-ink">Call us</h2>
            <p className="mt-2 text-gray-700">
              <a href={`tel:${STORE_PHONE}`} className="text-pink-700 hover:underline">
                {STORE_PHONE}
              </a>
            </p>
            <p className="mt-1 text-sm text-gray-600">Fastest for {isBakeryPaused() ? '' : 'same-day '}delivery questions and urgent orders.</p>
          </div>

          <div className="rounded-xl border border-blush bg-white p-5">
            <h2 className="text-lg font-semibold text-ink">Email us</h2>
            <p className="mt-2 text-gray-700">
              <a href={`mailto:${STORE_EMAIL}`} className="text-pink-700 hover:underline">
                {STORE_EMAIL}
              </a>
            </p>
            <p className="mt-1 text-sm text-gray-600">Best for special requests, bulk orders and feedback.</p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Delivery areas</h2>
        <p className="text-gray-700">
          We deliver gifts across the {STORE_DELIVERY_AREAS.join(' and ')} areas in Uganda.
          {isBakeryPaused() ? null : ' Order before 9:00 am (GMT+3) and most gifts can be delivered the same day.'}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Ready to send a gift?</h2>
        <p className="text-gray-700">
          Browse cakes, flowers, cupcakes and hampers for every occasion in our{' '}
          <Link href="/" className="text-pink-700 hover:underline">
            gift shop
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

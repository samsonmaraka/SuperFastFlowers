import type { Metadata } from 'next';
import { MomoTestClient } from '@/components/momo-test-client';

// Hidden MTN MoMo SANDBOX test page: not linked, not in the sitemap, noindex.
export const metadata: Metadata = {
  title: 'MoMo test',
  alternates: { canonical: '/momo_test' },
  robots: { index: false, follow: false }
};

export default function MomoTestPage() {
  return (
    <section className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-3xl font-semibold">MoMo test</h1>
      <p className="mt-2 text-sm text-gray-700">Sandbox: no real money</p>
      <MomoTestClient />
    </section>
  );
}

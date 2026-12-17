import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import { categoryPath, getSortedGiftCategories, normalizeCategorySlug } from '@/lib/categories';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { listProducts } from '@/lib/products-repo';
import { sortBySearchRelevance } from '@/lib/product-search';
import { rankProductsForVisitor } from '@/lib/product-stats-repo';
import { newRankingSeed, parseRankingSeed, RANKING_SEED_COOKIE } from '@/lib/product-ranking';
import { ProductImpressionTracker } from '@/components/analytics/product-impression-tracker';
import { buildSiteUrl } from '@/lib/site-url';
import { itemListJsonLd, JsonLd, STORE_DESCRIPTION, STORE_NAME, storeJsonLd } from '@/lib/seo';

const homeTitle = 'Send Gifts in Uganda from UGX 65,000 | Sendagift UG';

export const metadata: Metadata = {
  title: { absolute: homeTitle },
  description: STORE_DESCRIPTION,
  alternates: { canonical: 'https://www.sendagift.ug' },
  openGraph: {
    title: homeTitle,
    description: STORE_DESCRIPTION,
    url: '/',
    siteName: 'Sendagift UG',
    type: 'website'
  },
  twitter: {
    card: 'summary',
    title: homeTitle,
    description: STORE_DESCRIPTION
  }
};

export default async function HomePage({
  searchParams
}: {
  searchParams: { q?: string; category?: string };
}) {
  const categories = getSortedGiftCategories();
  const activeCategory = searchParams.category ? normalizeCategorySlug(searchParams.category) : '';
  const q = searchParams.q || '';
  const rankingSeed = parseRankingSeed(cookies().get(RANKING_SEED_COOKIE)?.value) ?? newRankingSeed();
  const rankedProducts = await rankProductsForVisitor(
    await listProducts({ q: searchParams.q, category: searchParams.category }),
    rankingSeed
  );
  // For a search, the closest matches lead; engagement ranking breaks ties.
  const products = q ? sortBySearchRelevance(rankedProducts, q) : rankedProducts;

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: STORE_NAME,
    url: buildSiteUrl('/'),
    potentialAction: {
      '@type': 'SearchAction',
      target: 'https://www.sendagift.ug/?q={search_term_string}',
      'query-input': 'required name=search_term_string'
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      <JsonLd data={[storeJsonLd(), websiteJsonLd, itemListJsonLd(products)]} />
      <ProductImpressionTracker seed={rankingSeed} pageKey={`home:${q}:${activeCategory}`} />

      <header className="mb-4 max-w-3xl">
        <h1 className="text-2xl font-semibold leading-tight text-ink md:text-3xl">
          Send Gifts in Uganda — Cakes, Flowers, Cupcakes and Hampers Delivered
        </h1>
        <p className="mt-2 text-gray-700">
          Order cakes, fresh flowers, cupcakes and gift hampers.
        </p>
      </header>

      <section>
        <nav className="mb-4" aria-label="Gift categories">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            <Link
              href={q ? `/?q=${encodeURIComponent(q)}` : '/'}
              className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${
                activeCategory === '' ? 'border-ink bg-ink text-white' : 'border-gray-300 bg-white text-ink hover:border-ink/40'
              }`}
            >
              All gifts
            </Link>
            {categories.map((category) => {
              const href = categoryPath(category);
              const isActive = activeCategory === normalizeCategorySlug(category.slug);

              return (
                <Link
                  key={category.slug}
                  href={href}
                  className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${
                    isActive ? 'border-ink bg-ink text-white' : 'border-gray-300 bg-white text-ink hover:border-ink/40'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {category.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <h2 className={q ? 'mb-4 text-2xl font-semibold text-ink' : 'sr-only'}>
          {q ? `Gifts matching “${q}”` : 'Popular gifts to send today'}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="mt-12 max-w-3xl border-t border-blush/80 pt-6">
        <h2 className="text-xl font-semibold text-ink">Gift delivery</h2>
        <p className="mt-3 text-gray-700">
          Sendagift UG makes it easy to send a gift. Order online and surprise someone with cakes,
          fresh flowers, cupcakes and gift hampers for birthdays, anniversaries, baby showers, congratulations and every
          special occasion.
        </p>
      </section>
    </div>
  );
}

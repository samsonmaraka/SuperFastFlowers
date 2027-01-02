import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ProductBuyPanel } from '@/components/product-buy-panel';
import { GiftAddons } from '@/components/gift-addons';
import { listAddons } from '@/lib/addons-repo';
import { ProductCard } from '@/components/product-card';
import { categoryPath, getGiftCategoryBySlug } from '@/lib/categories';
import { getProductByIdOrSlug, listProducts } from '@/lib/products-repo';
import { getExpectedProductSlug } from '@/lib/slug';
import { formatUgx } from '@/lib/format';
import { getPrimaryProductImage } from '@/lib/product-images';
import { productFlavourSentence, resolveProductFlavours } from '@/lib/flavours';
import { ProductImage } from '@/components/product-image';
import { TrackViewItem } from '@/components/analytics/track-view-item';
import { JsonLd, productBreadcrumbJsonLd, productJsonLd, productUrl, STORE_DELIVERY_AREAS } from '@/lib/seo';
import type { Product } from '@/lib/types';
import { formatResumeDate, getBakeryResumeDate, isBakeryItem } from '@/lib/bakery-pause';
import { DEFAULT_PREPARATION_DAYS } from '@/lib/preparation-days';
import { isFlowerItem } from '@/lib/delivery-rules';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const product = await getProductByIdOrSlug(params.slug);

  if (!product) {
    return {};
  }

  const expectedSlug = getExpectedProductSlug(product);
  const canonicalUrl = productUrl({ ...product, slug: expectedSlug });
  const image = getPrimaryProductImage(product);

  const baseDescription = product.description || `Order ${product.name} from Sendagift UG in Uganda.`;
  const flavourCount = resolveProductFlavours(product).length;
  // Search snippets are truncated around 160 characters, so name the count here and
  // leave the full flavour list to the page body where it can be read in full.
  const description = flavourCount
    ? `${baseDescription} Choose from ${flavourCount} flavours, including chocolate, red velvet and vanilla.`
    : baseDescription;

  return {
    title: product.name,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: product.name,
      description,
      url: canonicalUrl,
      type: 'website',
      images: [{ url: image, alt: product.name }]
    }
  };
}

async function getRelatedProducts(product: Product) {
  const sameCategory = product.category ? await listProducts({ category: product.category }) : [];
  let related = sameCategory.filter((candidate) => candidate.id !== product.id);

  if (related.length === 0) {
    const allProducts = await listProducts();
    related = allProducts.filter((candidate) => candidate.id !== product.id);
  }

  return related.slice(0, 3);
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProductByIdOrSlug(params.slug);

  if (!product) {
    notFound();
  }

  const expectedSlug = getExpectedProductSlug(product);

  if (params.slug !== expectedSlug) {
    permanentRedirect(`/shop/${expectedSlug}`);
  }

  const canonicalProduct = { ...product, slug: expectedSlug };
  const heroImage = getPrimaryProductImage(product);
  const category = product.category ? getGiftCategoryBySlug(product.category) : null;
  const relatedProducts = await getRelatedProducts(product);
  const addons = await listAddons();
  const flavourSentence = productFlavourSentence(product);
  const resumeDate = getBakeryResumeDate(product);
  const isFlower = isFlowerItem(product);

  const breadcrumbs = [
    { label: 'Home', href: '/' },
    ...(category ? [{ label: category.label, href: categoryPath(category) }] : [])
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <JsonLd data={[productJsonLd(canonicalProduct), productBreadcrumbJsonLd(canonicalProduct, category)]} />

      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
        <ol className="flex flex-wrap items-center gap-1">
          {breadcrumbs.map((crumb) => (
            <li key={crumb.href} className="flex items-center gap-1">
              <Link href={crumb.href} className="transition hover:text-pink-700 hover:underline">
                {crumb.label}
              </Link>
              <span aria-hidden="true">›</span>
            </li>
          ))}
          <li aria-current="page" className="font-medium text-ink">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="relative h-[32rem] w-full overflow-hidden rounded-xl">
          <ProductImage src={heroImage} alt={product.name} sizes="(min-width: 768px) 50vw, 100vw" priority className="object-cover" />
        </div>

        <div className="space-y-4">
          <h1 className="text-3xl font-semibold">{product.name}</h1>
          <p className="text-gray-700">{product.description || 'No description available yet.'}</p>
          {flavourSentence ? <p className="text-gray-700">{flavourSentence}</p> : null}
          <p className="text-2xl font-semibold">UGX {formatUgx(product.price)}</p>
          <TrackViewItem id={product.id} name={product.name} price={product.price} category={product.category} />
          {resumeDate ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">Earliest delivery: {formatResumeDate(resumeDate)}</p>
              <p className="mt-1">Our bakery is fully booked until then because of high demand. Order today to reserve your date.</p>
            </div>
          ) : null}
          <ProductBuyPanel product={product} sendLabel={resumeDate ? `Order for ${formatResumeDate(resumeDate, 'medium')}` : undefined} />

          <GiftAddons addons={addons} />

          <section className="rounded-xl border border-blush bg-cream/60 p-5">
            <h2 className="text-lg font-semibold text-ink">Delivery information</h2>
            <ul className="mt-3 space-y-2 text-sm text-gray-700">
              <li>We deliver across the {STORE_DELIVERY_AREAS.join(' and ')} areas in Uganda.</li>
              {resumeDate ? (
                <li>This item can be delivered from {formatResumeDate(resumeDate)}.</li>
              ) : isFlower && (product.preparationDays ?? DEFAULT_PREPARATION_DAYS) <= 1 ? (
                <li>
                  Order before 12:00 noon (Kampala time) for delivery the next day. Later orders can be delivered the day after
                  that.
                </li>
              ) : product.preparationDays && product.preparationDays > 0 ? (
                <li>
                  This item needs {product.preparationDays} day{product.preparationDays > 1 ? 's' : ''} of preparation before
                  it can be delivered.
                </li>
              ) : (
                <li>This gift can be delivered from the day after you order.</li>
              )}
              {!resumeDate && isBakeryItem(product) && (product.preparationDays ?? DEFAULT_PREPARATION_DAYS) > 1 ? (
                <li>Order before 12:00 noon (Kampala time) to have these cupcakes delivered the next day.</li>
              ) : null}
              {isFlower ? <li>We do not usually deliver flowers on Sundays. The checkout calendar shows the open days.</li> : null}
              <li>Pick your preferred delivery date at checkout and add a note for the recipient.</li>
            </ul>
          </section>
        </div>
      </div>

      {relatedProducts.length > 0 ? (
        <section className="mt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-2xl font-semibold text-ink">You may also like</h2>
            {category ? (
              <Link href={categoryPath(category)} className="text-sm font-semibold text-pink-700 hover:underline">
                See all {category.label} gifts
              </Link>
            ) : null}
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedProducts.map((relatedProduct) => (
              <ProductCard key={relatedProduct.id} product={relatedProduct} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

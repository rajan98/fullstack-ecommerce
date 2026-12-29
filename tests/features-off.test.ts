/**
 * With every optional feature off: no gated navigation or UI, gated pages 404 and gated actions
 * refuse. Runs without a database or .env.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ProductCardData } from '@/core/types';
import { withConfig } from './helpers/config';

const notifyRestocked = vi.hoisted(() => vi.fn());
vi.mock('@/modules/back-in-stock/service', () => ({ notifyRestocked }));

const OFF = {
  features: {
    guestCheckout: false,
    wishlist: false,
    reviews: false,
    coupons: false,
    newsletter: false,
    banners: false,
    cmsPages: false,
    recentlyViewed: false,
    returns: false,
    backInStock: false,
    analytics: false,
  },
};

const card: ProductCardData = {
  id: '7b0c9a3e-2f0a-4c5e-9d57-2a1f3f3c9b10',
  slug: 'tee',
  name: 'Tee',
  brand: null,
  image: null,
  hoverImageUrl: null,
  price: 50_000,
  mrp: null,
  colors: [],
  inStock: true,
  ratingAvg: 4.5,
  ratingCount: 2,
  quickAddVariantId: null,
};

const load = () =>
  Promise.all([
    import('@/modules/registry'),
    import('@/components/shared/storefront/ProductCard'),
    import('@/modules/catalog/components/storefront/seo'),
    import('@/modules/catalog/restock'),
    Promise.all([
      import('@/modules/wishlist/actions'),
      import('@/modules/reviews/actions'),
      import('@/modules/recently-viewed/actions'),
      import('@/modules/back-in-stock/actions'),
      import('@/modules/returns/actions'),
    ]),
    // The pages gated by a feature.
    Promise.all([
      import('@/app/(shop)/wishlist/page'),
      import('@/app/account/wishlist/page'),
      import('@/app/admin/reviews/page'),
      import('@/app/admin/returns/page'),
      import('@/app/account/returns/page'),
    ]),
    // Core pages must still load.
    Promise.all([
      import('@/app/(shop)/page'),
      import('@/app/(shop)/products/page'),
      import('@/app/(shop)/products/[slug]/page'),
      import('@/app/account/page'),
      import('@/app/admin/inventory/page'),
    ]),
  ]);

describe('with every optional feature off', () => {
  let modules: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    vi.stubEnv('SKIP_ENV_VALIDATION', '1');
    modules = await withConfig(OFF, load);
  }, 60_000);

  afterAll(() => vi.unstubAllEnvs());

  it('hides their admin and account links', () => {
    const [{ getAdminNav, getAccountNav }] = modules;
    const links = [...getAdminNav('admin'), ...getAccountNav()].map((item) => item.href);
    expect(links).toContain('/admin/orders');
    expect(links.filter((href) => /wishlist|reviews|returns/.test(href))).toEqual([]);
  });

  it('shows no stars or wishlist hearts on product cards', () => {
    const [, { ProductCard }] = modules;
    const html = renderToStaticMarkup(createElement(ProductCard, { product: card }));
    expect(html).toContain('Tee');
    expect(html).not.toMatch(/out of 5 stars|wishlist/i);
  });

  it('leaves ratings out of structured data', () => {
    const [, , { productJsonLd }] = modules;
    const product = {
      ...card,
      variants: [{ id: 'v', sku: 'S', optionValues: {}, price: 1, mrp: null, stock: 1 }],
      options: [],
      images: [],
      seoDescription: null,
      shortDescription: null,
    };
    expect(productJsonLd(product as never)).not.toHaveProperty('aggregateRating');
  });

  it('sends no back-in-stock emails', async () => {
    const [, , , { announceRestock }] = modules;
    await announceRestock([card.id]);
    expect(notifyRestocked).not.toHaveBeenCalled();
  });

  it('refuses their actions', async () => {
    const [, , , , [wishlist, reviews, recent, stock, returns]] = modules;
    const actions = [
      wishlist.toggleWishlistAction,
      wishlist.moveToCartAction,
      reviews.submitReviewAction,
      reviews.moderateReviewAction,
      recent.getRecentProductsAction,
      stock.requestBackInStockAction,
      returns.createReturnAction,
    ];
    for (const action of actions) {
      expect(await action({})).toEqual({ ok: false, error: 'This feature is not available' });
    }
  });

  it('returns 404 for their pages', () => {
    const [, , , , , pages] = modules;
    for (const page of pages) {
      const Page = page.default as (props: unknown) => unknown;
      expect(() => Page({ searchParams: Promise.resolve({}) })).toThrow(/NEXT_HTTP_ERROR|404/);
    }
  });

  it('keeps the core pages loading', () => {
    const [, , , , , , core] = modules;
    for (const page of core) expect(page.default).toBeTypeOf('function');
  });
});

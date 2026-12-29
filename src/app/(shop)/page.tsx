/** Home page: banners or the hero from config, shop by audience and category, featured and new. */
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ProductGrid } from '@/components/shared/storefront/ProductGrid';
import { ProductGridSkeleton } from '@/components/shared/storefront/skeletons';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import type { ProductCardData } from '@/core/types';
import { humanize } from '@/lib/utils';
import { HomeHero } from '@/modules/banners/components/storefront/HomeHero';
import type { MenuCategory } from '@/modules/catalog/storefront';
import { getCategoryMenu, getHomeRows } from '@/modules/catalog/storefront-cache';
import { RecentlyViewed } from '@/modules/recently-viewed/components/RecentlyViewed';

export default function HomePage() {
  return (
    <>
      {isEnabled('banners') ? (
        <Suspense fallback={<ConfigHero />}>
          <HomeHero fallback={<ConfigHero />} />
        </Suspense>
      ) : (
        <ConfigHero />
      )}
      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <HomeCatalog />
      </Suspense>
      {isEnabled('recentlyViewed') && <RecentlyViewed />}
    </>
  );
}

function ConfigHero() {
  const primaryCategory = config.navigation.header[0];
  return (
    <section className="flex flex-col items-center gap-6 py-16 text-center md:py-24">
      <p className="text-sm font-semibold tracking-widest text-brand-accent uppercase">
        {config.site.name}
      </p>
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance md:text-6xl">
        {config.site.tagline}
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">{config.site.description}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/products">Shop all products</Link>
        </Button>
        {primaryCategory && (
          <Button asChild size="lg" variant="outline">
            <Link href={primaryCategory.href}>Shop {primaryCategory.label}</Link>
          </Button>
        )}
      </div>
    </section>
  );
}

async function HomeCatalog() {
  await connection(); // the build has no database
  const [menu, rows] = await Promise.all([getCategoryMenu(), getHomeRows()]);
  const audiences = config.catalog.genders
    .filter((gender) => gender !== 'unisex')
    .map((gender) => {
      const category = menu.find((c) => c.slug === gender);
      return {
        name: humanize(gender),
        href: category?.href ?? `/products?gender=${gender}`,
        imageUrl: category?.imageUrl ?? null,
      };
    });
  const subcategories = menu.filter((c) => c.depth === 1).slice(0, 8);

  return (
    <div className="space-y-12 pb-12">
      <section aria-labelledby="shop-for">
        <h2 id="shop-for" className="mb-4 text-2xl font-semibold">
          Shop for
        </h2>
        <ul className="grid grid-cols-3 gap-3">
          {audiences.map((tile) => (
            <li key={tile.name}>
              <Tile {...tile} />
            </li>
          ))}
        </ul>
      </section>
      <CategoryGrid categories={subcategories} />
      <ProductRow title="Featured" products={rows.featured} />
      <ProductRow title="New arrivals" products={rows.newArrivals} href="/products?sort=newest" />
      <ProductRow title="Best sellers" products={rows.bestSellers} href="/products?sort=popular" />
    </div>
  );
}

function Tile({ name, href, imageUrl }: { name: string; href: string; imageUrl: string | null }) {
  return (
    <Link
      href={href}
      className="relative flex aspect-square items-end overflow-hidden rounded-lg bg-muted p-3 font-semibold transition-colors hover:bg-accent md:aspect-[4/3]"
    >
      {imageUrl && (
        <Image
          src={imageUrl}
          alt=""
          fill
          sizes="(min-width: 768px) 33vw, 50vw"
          className="object-cover"
        />
      )}
      <span className="relative rounded bg-background px-2 py-1">{name}</span>
    </Link>
  );
}

function CategoryGrid({ categories }: { categories: MenuCategory[] }) {
  if (categories.length === 0) return null;
  return (
    <section aria-labelledby="categories">
      <h2 id="categories" className="mb-4 text-2xl font-semibold">
        Shop by category
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {categories.map((category) => (
          <li key={category.id}>
            <Tile name={category.name} href={category.href} imageUrl={category.imageUrl} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProductRow({
  title,
  products,
  href,
}: {
  title: string;
  products: ProductCardData[];
  href?: string;
}) {
  if (products.length === 0) return null;
  return (
    <section aria-label={title}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-semibold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm font-medium hover:underline">
            View all
          </Link>
        )}
      </div>
      <ProductGrid products={products} />
    </section>
  );
}

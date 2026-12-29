'use client';

/** Records product views and shows the strip of recently viewed products. */
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/shared/storefront/ProductCard';
import type { ProductCardData } from '@/core/types';
import { safely } from '@/lib/safely';
import { getRecentProductsAction } from '../actions';
import { readRecent, rememberProduct } from '../history';

export function TrackView({ productId }: { productId: string }) {
  useEffect(() => rememberProduct(productId), [productId]);
  return null;
}

/** Hidden until there is something to show; `exclude` is the product on screen. */
export function RecentlyViewed({ exclude }: { exclude?: string }) {
  const [products, setProducts] = useState<ProductCardData[]>([]);

  useEffect(() => {
    const ids = readRecent().filter((id) => id !== exclude);
    if (ids.length === 0) return;
    let current = true;
    void safely(getRecentProductsAction({ ids })).then((result) => {
      if (current && result.ok) setProducts(result.data);
    });
    return () => {
      current = false;
    };
  }, [exclude]);

  if (products.length === 0) return null;
  return (
    <section aria-labelledby="recently-viewed" className="py-12">
      <h2 id="recently-viewed" className="mb-4 text-2xl font-semibold">
        Recently viewed
      </h2>
      <ul className="flex snap-x gap-3 overflow-x-auto pb-2 md:gap-4">
        {products.map((product) => (
          <li key={product.id} className="w-40 shrink-0 snap-start md:w-56">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Responsive grid of product cards: 2 columns on phones, 3 on tablets, 4 on desktop. */
import type { ReactNode } from 'react';
import type { ProductCardData } from '@/core/types';
import { ProductCard } from './ProductCard';

type Props = {
  products: ProductCardData[];
  /** Load these first images eagerly and with high priority (above the fold on phones). */
  eager?: number;
  /** Extra controls under each card. */
  footer?: (product: ProductCardData) => ReactNode;
};

export function ProductGrid({ products, eager = 0, footer }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4">
      {products.map((product, i) => (
        <li key={product.id} className="space-y-2">
          <ProductCard product={product} eager={i < eager} />
          {footer?.(product)}
        </li>
      ))}
    </ul>
  );
}

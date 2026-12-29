/** Product tile: image (second image on hover), brand, name, price and color dots. */
import Image from 'next/image';
import Link from 'next/link';
import type { ProductCardData } from '@/core/types';
import { ColorSwatches } from './ColorSwatches';
import { Price } from './Price';

const SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw';
const MAX_SWATCHES = 5;

export function ProductCard({ product, eager }: { product: ProductCardData; eager?: boolean }) {
  const { slug, name, brand, image, hoverImageUrl, price, mrp, colors, inStock } = product;
  const extraColors = colors.length - MAX_SWATCHES;

  return (
    <article className="group relative space-y-2">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-muted">
        {image && (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            sizes={SIZES}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={eager ? 'high' : 'auto'}
            className="object-cover"
          />
        )}
        {hoverImageUrl && (
          <Image
            src={hoverImageUrl}
            alt=""
            fill
            sizes={SIZES}
            className="hidden object-cover opacity-0 transition-opacity group-hover:opacity-100 md:block"
          />
        )}
        {!inStock && (
          <span className="absolute top-2 left-2 rounded bg-background px-2 py-0.5 text-xs font-medium">
            Sold out
          </span>
        )}
      </div>
      {brand && <p className="text-xs text-muted-foreground uppercase">{brand}</p>}
      <h3 className="text-sm leading-snug font-medium">
        {/* The link covers the whole card. */}
        <Link href={`/products/${slug}`} className="after:absolute after:inset-0 hover:underline">
          {name}
        </Link>
      </h3>
      <Price price={price} mrp={mrp} />
      <div className="flex items-center gap-1">
        <ColorSwatches colors={colors.slice(0, MAX_SWATCHES)} />
        {extraColors > 0 && <span className="text-xs text-muted-foreground">+{extraColors}</span>}
      </div>
    </article>
  );
}

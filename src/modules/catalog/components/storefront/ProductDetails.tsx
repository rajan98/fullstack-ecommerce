'use client';

/**
 * The buying area of a product page: gallery, price, color and size pickers, quantity and add to
 * cart. The color is kept in the URL (?color=). Server-rendered details are passed as children.
 */
import { ShoppingBag } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ColorSwatches } from '@/components/shared/storefront/ColorSwatches';
import { PincodeChecker } from '@/components/shared/storefront/PincodeChecker';
import { Price } from '@/components/shared/storefront/Price';
import { QuantityStepper } from '@/components/shared/storefront/QuantityStepper';
import { SizeGuideDialog } from '@/components/shared/storefront/SizeGuideDialog';
import { SizeSelector } from '@/components/shared/storefront/SizeSelector';
import { config } from '@/config';
import { AddToCartButton } from '@/modules/cart/components/AddToCartButton';
import type { StorefrontProduct } from '../../storefront';
import { COLOR, isAvailable, resolveVariant, SIZE } from '../../variants';
import { Gallery } from './Gallery';

const MAX_QUANTITY = 10;

type Props = {
  product: Pick<StorefrontProduct, 'options' | 'variants' | 'images' | 'sizeChart'>;
  initialColor?: string;
  header: ReactNode;
  children: ReactNode;
};

export function ProductDetails({ product, initialColor, header, children }: Props) {
  const { variants } = product;
  const colors = product.options.find((o) => o.name === COLOR)?.values ?? [];
  const sizes = product.options.find((o) => o.name === SIZE)?.values.map((v) => v.value) ?? [];
  const inColor = (color?: string) =>
    variants.filter((v) => !color || v.optionValues[COLOR] === color);

  const [color, setColor] = useState(
    () =>
      colors.find((c) => c.value === initialColor)?.value ??
      colors.find((c) => inColor(c.value).some((v) => isAvailable(v.stock)))?.value ??
      colors[0]?.value,
  );
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0] : undefined);
  const [quantity, setQuantity] = useState(1);
  const [sizeMissing, setSizeMissing] = useState(false);

  const selection = {
    ...(color && { [COLOR]: color }),
    ...(size && { [SIZE]: size }),
  };
  const ready = sizes.length === 0 || size !== undefined;
  const variant = ready ? resolveVariant(variants, selection) : undefined;
  // Before a size is picked, show the cheapest price of the color.
  const shown = variant ?? [...inColor(color)].sort((a, b) => a.price - b.price)[0] ?? variants[0];
  const soldOut = ready
    ? !variant || !isAvailable(variant.stock)
    : !inColor(color).some((v) => isAvailable(v.stock));
  const { trackStock, allowBackorder, lowStockThreshold } = config.commerce.inventory;
  const limited = trackStock && !allowBackorder;
  const maxQuantity = variant && limited ? Math.min(MAX_QUANTITY, variant.stock) : MAX_QUANTITY;

  const images = product.images.filter((i) => !color || !i.color || i.color === color);

  function chooseColor(next: string) {
    setColor(next);
    setQuantity(1);
    const sameSize = inColor(next).find((v) => v.optionValues[SIZE] === size);
    if (sizes.length > 1 && (!sameSize || !isAvailable(sameSize.stock))) setSize(undefined);
    window.history.replaceState(null, '', `?color=${encodeURIComponent(next)}`);
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      {/* Remount on color change so the gallery starts at the first photo. */}
      <Gallery key={color ?? 'all'} images={images.length ? images : product.images} />

      <div className="space-y-6">
        <div className="space-y-2">
          {header}
          {shown && <Price price={shown.price} mrp={shown.mrp} large showTaxNote />}
        </div>

        {colors.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">
              Color: <span className="font-normal">{color}</span>
            </p>
            <ColorSwatches colors={colors} selected={color} onSelect={chooseColor} />
          </div>
        )}

        {sizes.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium">Size</p>
              {product.sizeChart && <SizeGuideDialog chart={product.sizeChart} />}
            </div>
            <SizeSelector
              sizes={sizes.map((value) => ({
                value,
                available: inColor(color).some(
                  (v) => v.optionValues[SIZE] === value && isAvailable(v.stock),
                ),
              }))}
              selected={size}
              onSelect={(value) => {
                setSize(value);
                setQuantity(1);
                setSizeMissing(false);
              }}
            />
            {sizeMissing && (
              <p role="alert" className="text-sm text-destructive">
                Please select a size.
              </p>
            )}
          </div>
        )}

        {variant && limited && variant.stock > 0 && variant.stock <= lowStockThreshold && (
          <p className="text-sm font-medium text-brand-accent">Only {variant.stock} left</p>
        )}

        <div className="flex gap-3">
          <QuantityStepper value={quantity} max={maxQuantity} onChange={setQuantity} />
          <AddToCartButton
            size="lg"
            className="flex-1"
            variantId={variant?.id}
            quantity={quantity}
            disabled={soldOut}
            onMissingVariant={() => setSizeMissing(true)}
          >
            <ShoppingBag /> {soldOut ? 'Sold out' : 'Add to cart'}
          </AddToCartButton>
        </div>

        {config.shipping.pincodeCheck && <PincodeChecker />}
        {children}
      </div>
    </div>
  );
}

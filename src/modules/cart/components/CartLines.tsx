'use client';

/** Cart items with quantity and remove controls; the cart page also lets you change size. */
import { X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Price } from '@/components/shared/storefront/Price';
import { QuantityStepper } from '@/components/shared/storefront/QuantityStepper';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money';
import type { CartLine } from '../view';

type Props = {
  lines: CartLine[];
  onQuantity: (lineId: string, quantity: number) => void;
  onRemove: (lineId: string) => void;
  /** Shows a size picker and line totals (cart page). */
  onSize?: (lineId: string, variantId: string) => void;
  onNavigate?: () => void;
};

export function CartLines({ lines, onQuantity, onRemove, onSize, onNavigate }: Props) {
  return (
    <ul className="divide-y">
      {lines.map((line) => {
        const href = `/products/${line.slug}${line.color ? `?color=${encodeURIComponent(line.color)}` : ''}`;
        return (
          <li key={line.id} className="flex gap-3 py-4">
            <Link
              href={href}
              onClick={onNavigate}
              className="relative aspect-[4/5] w-20 shrink-0 self-start overflow-hidden rounded-md bg-muted"
              tabIndex={-1}
              aria-hidden
            >
              {line.imageUrl && (
                <Image src={line.imageUrl} alt="" fill sizes="80px" className="object-cover" />
              )}
            </Link>
            <div className="min-w-0 flex-1 space-y-1 text-sm">
              {line.brand && (
                <p className="text-xs text-muted-foreground uppercase">{line.brand}</p>
              )}
              <Link href={href} onClick={onNavigate} className="font-medium hover:underline">
                {line.productName}
              </Link>
              <p className="text-muted-foreground">
                {[line.color, !onSize && line.size].filter(Boolean).join(' · ')}
              </p>
              {onSize && line.size && (
                <label className="flex items-center gap-2">
                  <span>Size</span>
                  <select
                    value={line.variantId}
                    onChange={(event) => onSize(line.id, event.target.value)}
                    disabled={!line.available && line.sizes.every((s) => !s.available)}
                    className="h-8 rounded-lg border border-input bg-background px-2"
                  >
                    {line.sizes.map((s) => (
                      <option
                        key={s.variantId}
                        value={s.variantId}
                        disabled={!s.available && s.variantId !== line.variantId}
                      >
                        {s.size}
                        {s.available ? '' : ' (sold out)'}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Price price={line.unitPrice} mrp={line.mrp} />
              {line.available ? (
                <QuantityStepper
                  value={line.quantity}
                  max={line.maxQuantity}
                  onChange={(quantity) => onQuantity(line.id, quantity)}
                  label={`quantity of ${line.productName}`}
                />
              ) : (
                <p className="font-medium text-destructive">Unavailable</p>
              )}
            </div>
            <div className="flex flex-col items-end justify-between">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${line.productName}`}
                onClick={() => onRemove(line.id)}
              >
                <X />
              </Button>
              {onSize && line.available && (
                <p className="font-semibold">
                  {formatMoney(line.lineTotal, { hideZeroDecimals: true })}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

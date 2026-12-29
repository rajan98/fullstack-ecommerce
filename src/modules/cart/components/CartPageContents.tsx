'use client';

/** The /cart page: items with size and quantity controls, warnings and price details. */
import Link from 'next/link';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { formatMoney } from '@/lib/money';
import type { CartView } from '../view';
import { CartLines } from './CartLines';
import { CheckoutButton } from './CheckoutButton';
import { useCart } from './useCart';

export function CartPageContents({ cart: serverCart }: { cart: CartView }) {
  const { cart, setQuantity, remove, changeSize } = useCart(serverCart);

  if (cart.lines.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        action={
          <Button asChild>
            <Link href="/products">Continue shopping</Link>
          </Button>
        }
      />
    );
  }

  const taxName = config.tax.mode === 'gst' ? 'GST' : 'taxes';
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div>
        {cart.warnings.length > 0 && (
          <ul
            role="status"
            className="mb-4 space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
          >
            {cart.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
        <CartLines
          lines={cart.lines}
          onQuantity={setQuantity}
          onRemove={remove}
          onSize={changeSize}
        />
      </div>

      <aside aria-labelledby="price-details" className="h-fit space-y-4 rounded-lg border p-4">
        <h2 id="price-details" className="font-semibold">
          Price details
        </h2>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
          <dt>Total MRP</dt>
          <dd>{formatMoney(cart.mrpTotal)}</dd>
          {cart.savings > 0 && (
            <>
              <dt>Discount on MRP</dt>
              <dd className="text-brand-accent">−{formatMoney(cart.savings)}</dd>
            </>
          )}
          <dt className="border-t pt-2 text-base font-semibold">Subtotal</dt>
          <dd className="border-t pt-2 text-base font-semibold">{formatMoney(cart.subtotal)}</dd>
        </dl>
        {cart.savings > 0 && (
          <p className="text-sm font-medium">You save {formatMoney(cart.savings)}</p>
        )}
        <p className="text-sm text-muted-foreground">
          {config.tax.pricesIncludeTax
            ? `Prices include ${taxName}. Shipping is calculated at checkout.`
            : `Shipping and ${taxName} are calculated at checkout.`}
        </p>
        <CheckoutButton />
        <Button asChild variant="link" className="w-full">
          <Link href="/products">Continue shopping</Link>
        </Button>
      </aside>
    </div>
  );
}

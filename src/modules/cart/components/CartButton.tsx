'use client';

/** Header cart icon with item count, and the mini-cart drawer it opens. */
import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatMoney } from '@/lib/money';
import type { CartView } from '../view';
import { CartLines } from './CartLines';
import { CheckoutButton } from './CheckoutButton';
import { setCartDrawer, openCartDrawer, takeDrawerOpener, useCartDrawerOpen } from './drawer-store';
import { useCart } from './useCart';

export function CartButton({ cart: serverCart }: { cart: CartView }) {
  const { cart, setQuantity, remove } = useCart(serverCart);
  const open = useCartDrawerOpen();
  const trigger = useRef<HTMLButtonElement>(null);
  const count = cart.itemCount;
  const close = () => setCartDrawer(false);

  // Radix only restores focus to its own trigger, and this drawer has several openers.
  function restoreFocus(event: Event) {
    event.preventDefault();
    (takeDrawerOpener() ?? trigger.current)?.focus();
  }

  return (
    <>
      <Button
        ref={trigger}
        variant="ghost"
        size="icon"
        aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
        onClick={(event) => openCartDrawer(event.currentTarget)}
        className="relative"
      >
        <ShoppingBag />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-brand-accent px-1 text-[10px] leading-4 font-semibold text-brand-accent-foreground"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </Button>

      <Sheet open={open} onOpenChange={setCartDrawer}>
        <SheetContent
          onCloseAutoFocus={restoreFocus}
          className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="border-b">
            <SheetTitle>Your cart ({count})</SheetTitle>
            <SheetDescription className="sr-only">Items in your cart</SheetDescription>
          </SheetHeader>
          {cart.lines.length === 0 ? (
            <div className="space-y-3 p-4 text-center">
              <p className="text-muted-foreground">Your cart is empty.</p>
              <Button asChild variant="outline">
                <Link href="/products" onClick={close}>
                  Continue shopping
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-4">
                <CartLines
                  lines={cart.lines}
                  onQuantity={setQuantity}
                  onRemove={remove}
                  onNavigate={close}
                />
              </div>
              <SheetFooter className="border-t">
                {cart.warnings.length > 0 && (
                  <p role="status" className="text-sm text-destructive">
                    Some items changed. Please review your cart.
                  </p>
                )}
                <p className="flex justify-between font-semibold">
                  <span>Subtotal</span>
                  <span>{formatMoney(cart.subtotal)}</span>
                </p>
                <Button asChild variant="outline" size="lg">
                  <Link href="/cart" onClick={close}>
                    View cart
                  </Link>
                </Button>
                <CheckoutButton onClick={close} />
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

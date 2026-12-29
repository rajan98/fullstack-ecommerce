import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { Suspense } from 'react';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { isEnabled } from '@/config/features';
import { getSession } from '@/modules/auth/session';
import { getCurrentCartId } from '@/modules/cart/identity';
import { CheckoutForm } from '@/modules/checkout/components/CheckoutForm';
import { getQuote } from '@/modules/checkout/service';
import { readCouponCookie } from '@/modules/coupons/cookie';
import { getProfile, listAddresses } from '@/modules/customers/service';
import { findPendingOrderForCart } from '@/modules/orders/service';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

async function Checkout() {
  const session = await getSession();
  if (!session && !isEnabled('guestCheckout')) redirect('/sign-in?next=/checkout');
  const cartId = await getCurrentCartId();
  if (!cartId) redirect('/cart');

  // An unpaid order holds these items' stock, so it has to be paid or cancelled first.
  const pending = await findPendingOrderForCart(cartId);
  if (pending) {
    return (
      <EmptyState
        title="You have an unpaid order"
        description={`Order ${pending.orderNumber} is holding your items. Pay for it or cancel it to continue.`}
        action={
          <Button asChild>
            <Link href={`/checkout/success?order=${pending.orderNumber}`}>Go to the order</Link>
          </Button>
        }
      />
    );
  }

  const userId = session?.user.id;
  const [addresses, profile] = await Promise.all([
    userId ? listAddresses(userId) : [],
    userId ? getProfile(userId) : null,
  ]);
  const quote = await getQuote(
    cartId,
    { stateCode: addresses[0]?.stateCode, pincode: addresses[0]?.postalCode },
    { userId: userId ?? null, couponCode: await readCouponCookie() },
  );
  if (quote.lines.length === 0) redirect('/cart');

  return (
    <CheckoutForm
      attemptId={randomUUID()}
      quote={quote}
      signedIn={Boolean(session)}
      contact={{ email: profile?.email ?? '', phone: profile?.phone ?? '' }}
      addresses={addresses.map((a) => ({
        id: a.id,
        label: a.label,
        gstin: a.gstin,
        fullName: a.fullName,
        phone: a.phone,
        line1: a.line1,
        line2: a.line2 ?? '',
        landmark: a.landmark ?? '',
        city: a.city,
        stateCode: a.stateCode,
        postalCode: a.postalCode,
        country: a.country,
      }))}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div className="space-y-6 py-6">
      <h1 className="text-3xl font-bold">Checkout</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}

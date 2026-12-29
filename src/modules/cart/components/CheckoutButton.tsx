/**
 * Checkout button on the cart page and drawer. Always enabled: /checkout explains unavailable
 * items and leads back to an unpaid order that is holding the stock.
 */
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function CheckoutButton({ onClick }: { onClick?: () => void }) {
  return (
    <Button asChild size="lg" className="w-full">
      <Link href="/checkout" onClick={onClick}>
        Checkout
      </Link>
    </Button>
  );
}

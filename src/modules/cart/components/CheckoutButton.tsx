'use client';

/** Disabled until checkout is built (P06 replaces it with a link). */
import { Button } from '@/components/ui/button';

export function CheckoutButton() {
  return (
    <div className="space-y-1 text-center">
      <Button size="lg" className="w-full" disabled>
        Checkout
      </Button>
      <p className="text-xs text-muted-foreground">Checkout is coming soon.</p>
    </div>
  );
}

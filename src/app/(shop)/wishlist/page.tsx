import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { EmptyState } from '@/components/shared/storefront/EmptyState';
import { ProductGrid } from '@/components/shared/storefront/ProductGrid';
import { ProductGridSkeleton } from '@/components/shared/storefront/skeletons';
import { Button } from '@/components/ui/button';
import { requireFeature } from '@/config/features';
import { requireUser } from '@/modules/auth/session';
import { WishlistItemActions } from '@/modules/wishlist/components/WishlistItemActions';
import { listWishlist } from '@/modules/wishlist/service';

export const metadata: Metadata = { title: 'Wishlist', robots: { index: false } };

export default function WishlistPage() {
  requireFeature('wishlist');
  return (
    <div className="space-y-6 py-8">
      <h1 className="text-2xl font-bold">Wishlist</h1>
      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <Wishlist />
      </Suspense>
    </div>
  );
}

async function Wishlist() {
  const user = await requireUser('/wishlist');
  const entries = await listWishlist(user.id);
  if (entries.length === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        description="Tap the heart on any product to save it here."
        action={
          <Button asChild>
            <Link href="/products">Browse products</Link>
          </Button>
        }
      />
    );
  }
  const byId = new Map(entries.map((entry) => [entry.card.id, entry]));
  return (
    <ProductGrid
      products={entries.map((entry) => entry.card)}
      footer={(card) => {
        const { options, needsChoice } = byId.get(card.id)!;
        return (
          <WishlistItemActions
            productId={card.id}
            name={card.name}
            options={options}
            needsChoice={needsChoice}
          />
        );
      }}
    />
  );
}

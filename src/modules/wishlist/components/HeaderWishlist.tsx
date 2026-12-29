/** Server side of the wishlist UI: the header link and the ids for the heart buttons. */
import { Heart } from 'lucide-react';
import Link from 'next/link';
import { CountBadge } from '@/components/shared/CountBadge';
import { Button } from '@/components/ui/button';
import { getSession } from '@/modules/auth/session';
import { getWishlistIds } from '../service';

/** Saved product ids of the signed-in visitor, or null for guests. */
export async function loadWishlistIds() {
  const session = await getSession();
  return session ? getWishlistIds(session.user.id) : null;
}

export function WishlistLink({ count }: { count: number }) {
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link href="/wishlist" aria-label={`Wishlist, ${count} ${count === 1 ? 'item' : 'items'}`}>
        <Heart />
        <CountBadge count={count} />
      </Link>
    </Button>
  );
}

/** Render inside Suspense. */
export async function HeaderWishlist() {
  return <WishlistLink count={(await loadWishlistIds())?.length ?? 0} />;
}

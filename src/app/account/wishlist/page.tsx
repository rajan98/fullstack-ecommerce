/** The account menu link; the wishlist itself is a storefront page. */
import { redirect } from 'next/navigation';
import { requireFeature } from '@/config/features';

export default function AccountWishlistPage() {
  requireFeature('wishlist');
  redirect('/wishlist');
}

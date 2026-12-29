import type { ModuleManifest } from '@/modules/registry';

export const wishlistModule: ModuleManifest = {
  id: 'wishlist',
  feature: 'wishlist',
  accountNav: [{ label: 'Wishlist', href: '/account/wishlist', icon: 'Heart' }],
};

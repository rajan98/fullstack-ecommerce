import type { ModuleManifest } from '@/modules/registry';

export const reviewsModule: ModuleManifest = {
  id: 'reviews',
  feature: 'reviews',
  adminNav: [{ label: 'Reviews', href: '/admin/reviews', icon: 'Star' }],
  badges: {
    '/admin/reviews': () => import('./service').then((s) => s.countPendingReviews()),
  },
};

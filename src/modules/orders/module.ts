import type { ModuleManifest } from '@/modules/registry';

export const ordersModule: ModuleManifest = {
  id: 'orders',
  adminNav: [{ label: 'Orders', href: '/admin/orders', icon: 'ShoppingBag' }],
  accountNav: [{ label: 'My orders', href: '/account/orders' }],
  badges: {
    '/admin/orders': () => import('./queries').then((q) => q.countOrdersToShip()),
  },
};

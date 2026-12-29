import type { ModuleManifest } from '@/modules/registry';

export const couponsModule: ModuleManifest = {
  id: 'coupons',
  feature: 'coupons',
  adminNav: [{ label: 'Coupons', href: '/admin/coupons', icon: 'Ticket', roles: ['admin'] }],
};

import type { ModuleManifest } from '@/modules/registry';

export const customersModule: ModuleManifest = {
  id: 'customers',
  adminNav: [{ label: 'Customers', href: '/admin/customers', icon: 'Users', roles: ['admin'] }],
  accountNav: [
    { label: 'Profile', href: '/account' },
    { label: 'Addresses', href: '/account/addresses' },
  ],
};

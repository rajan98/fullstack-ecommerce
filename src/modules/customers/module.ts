import type { ModuleManifest } from '@/modules/registry';

export const customersModule: ModuleManifest = {
  id: 'customers',
  accountNav: [
    { label: 'Profile', href: '/account' },
    { label: 'Addresses', href: '/account/addresses' },
  ],
};

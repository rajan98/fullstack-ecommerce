import type { ModuleManifest } from '@/modules/registry';

export const authModule: ModuleManifest = {
  id: 'auth',
  accountNav: [{ label: 'Security', href: '/account/security' }],
};

import type { ModuleManifest } from '@/modules/registry';

export const newsletterModule: ModuleManifest = {
  id: 'newsletter',
  feature: 'newsletter',
  adminNav: [{ label: 'Newsletter', href: '/admin/newsletter', icon: 'Mail', roles: ['admin'] }],
};

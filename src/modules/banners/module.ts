import type { ModuleManifest } from '@/modules/registry';

export const bannersModule: ModuleManifest = {
  id: 'banners',
  feature: 'banners',
  adminNav: [{ label: 'Banners', href: '/admin/banners', icon: 'Images' }],
};

import type { ModuleManifest } from '@/modules/registry';

export const cmsModule: ModuleManifest = {
  id: 'cms',
  feature: 'cmsPages',
  adminNav: [{ label: 'Pages', href: '/admin/pages', icon: 'FileText' }],
};

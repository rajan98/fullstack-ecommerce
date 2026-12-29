import type { ModuleManifest } from '@/modules/registry';

export const adminModule: ModuleManifest = {
  id: 'admin',
  adminNav: [{ label: 'Dashboard', href: '/admin', icon: 'LayoutDashboard' }],
};

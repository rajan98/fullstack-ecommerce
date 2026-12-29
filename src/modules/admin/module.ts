import type { ModuleManifest } from '@/modules/registry';

export const adminModule: ModuleManifest = {
  id: 'admin',
  adminNav: [
    { label: 'Dashboard', href: '/admin', icon: 'LayoutDashboard' },
    { label: 'Reports', href: '/admin/reports', icon: 'ChartColumn' },
    { label: 'Audit log', href: '/admin/audit-log', icon: 'ScrollText', roles: ['admin'] },
    { label: 'Settings', href: '/admin/settings', icon: 'Settings', roles: ['admin'] },
  ],
};

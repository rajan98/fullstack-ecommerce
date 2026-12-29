import type { ModuleManifest } from '@/modules/registry';

export const returnsModule: ModuleManifest = {
  id: 'returns',
  feature: 'returns',
  adminNav: [{ label: 'Returns', href: '/admin/returns', icon: 'Undo2' }],
  accountNav: [{ label: 'Returns', href: '/account/returns' }],
  badges: {
    '/admin/returns': () => import('./service').then((s) => s.countRequestedReturns()),
  },
};

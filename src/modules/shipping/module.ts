import type { ModuleManifest } from '@/modules/registry';

export const shippingModule: ModuleManifest = {
  id: 'shipping',
  adminNav: [{ label: 'Shipments', href: '/admin/shipments', icon: 'Truck' }],
};

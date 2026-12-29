import type { ModuleManifest } from '@/modules/registry';

export const catalogModule: ModuleManifest = {
  id: 'catalog',
  adminNav: [
    { label: 'Products', href: '/admin/products', icon: 'Package' },
    { label: 'Categories', href: '/admin/categories', icon: 'FolderTree' },
    { label: 'Size charts', href: '/admin/size-charts', icon: 'Ruler' },
    { label: 'Inventory', href: '/admin/inventory', icon: 'Boxes' },
  ],
};

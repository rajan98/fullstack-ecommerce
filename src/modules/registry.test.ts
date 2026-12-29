import { describe, expect, it } from 'vitest';
import { withConfig } from '../../tests/helpers/config';
import type { ModuleManifest } from './registry';

const manifests: ModuleManifest[] = [
  {
    id: 'catalog',
    adminNav: [
      { label: 'Products', href: '/admin/products' },
      { label: 'Users', href: '/admin/users', roles: ['admin'] },
    ],
  },
  {
    id: 'wishlist',
    feature: 'wishlist',
    accountNav: [{ label: 'Wishlist', href: '/account/wishlist' }],
  },
];

describe('module registry', () => {
  it('filters navigation by role and feature flag', async () => {
    const { getAdminNav, getAccountNav } = await withConfig(
      { features: { wishlist: false } },
      () => import('./registry'),
    );
    expect(getAdminNav('staff', manifests).map((i) => i.label)).toEqual(['Products']);
    expect(getAdminNav('admin', manifests).map((i) => i.label)).toEqual(['Products', 'Users']);
    expect(getAdminNav('customer', manifests)).toEqual([]);
    expect(getAccountNav(manifests)).toEqual([]);
  });

  it('removes every returns link when the feature is off', async () => {
    const { getAdminNav, getAccountNav } = await withConfig(
      { features: { returns: false } },
      () => import('./registry'),
    );
    const links = [...getAdminNav('admin'), ...getAccountNav()].map((i) => i.href);
    expect(links).toContain('/admin/orders');
    expect(links.filter((href) => href.includes('returns'))).toEqual([]);
  });
});

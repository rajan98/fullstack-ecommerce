/** Module manifests; admin and account navigation is built from here (specs §5.1). */
import { isEnabled } from '@/config/features';
import type { FeatureFlag } from '@/config';
import type { NavItem, Role } from '@/core/types';
import { adminModule } from './admin/module';
import { authModule } from './auth/module';
import { cartModule } from './cart/module';
import { catalogModule } from './catalog/module';
import { checkoutModule } from './checkout/module';
import { customersModule } from './customers/module';
import { ordersModule } from './orders/module';
import { shippingModule } from './shipping/module';

export type ModuleManifest = {
  id: string;
  /** Omit for core modules. */
  feature?: FeatureFlag;
  adminNav?: NavItem[];
  accountNav?: NavItem[];
};

/** All modules; add each new module's manifest here. */
export const modules: ModuleManifest[] = [
  adminModule,
  catalogModule,
  cartModule,
  checkoutModule,
  ordersModule,
  shippingModule,
  customersModule,
  authModule,
];

const STAFF_ROLES: Role[] = ['staff', 'admin'];

function enabled(manifests: ModuleManifest[]) {
  return manifests.filter((m) => !m.feature || isEnabled(m.feature));
}

/** Admin sidebar items visible to a role (items default to staff and admin). */
export function getAdminNav(role: Role, manifests = modules): NavItem[] {
  return enabled(manifests)
    .flatMap((m) => m.adminNav ?? [])
    .filter((item) => (item.roles ?? STAFF_ROLES).includes(role));
}

/** Customer account menu items from enabled modules. */
export function getAccountNav(manifests = modules): NavItem[] {
  return enabled(manifests).flatMap((m) => m.accountNav ?? []);
}

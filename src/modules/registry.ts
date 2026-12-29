/** Module manifests; admin and account navigation is built from here (specs §5.1). */
import { isEnabled } from '@/config/features';
import type { FeatureFlag } from '@/config';
import type { NavItem, Role } from '@/core/types';
import { adminModule } from './admin/module';
import { analyticsModule } from './analytics/module';
import { authModule } from './auth/module';
import { backInStockModule } from './back-in-stock/module';
import { bannersModule } from './banners/module';
import { cartModule } from './cart/module';
import { catalogModule } from './catalog/module';
import { checkoutModule } from './checkout/module';
import { cmsModule } from './cms/module';
import { couponsModule } from './coupons/module';
import { customersModule } from './customers/module';
import { newsletterModule } from './newsletter/module';
import { ordersModule } from './orders/module';
import { recentlyViewedModule } from './recently-viewed/module';
import { returnsModule } from './returns/module';
import { reviewsModule } from './reviews/module';
import { shippingModule } from './shipping/module';
import { wishlistModule } from './wishlist/module';

export type ModuleManifest = {
  id: string;
  /** Omit for core modules. */
  feature?: FeatureFlag;
  adminNav?: NavItem[];
  accountNav?: NavItem[];
  /** Counts shown next to admin links, keyed by href. */
  badges?: Record<string, () => Promise<number>>;
};

/** All modules; add each new module's manifest here. */
export const modules: ModuleManifest[] = [
  adminModule,
  ordersModule,
  shippingModule,
  returnsModule,
  catalogModule,
  reviewsModule,
  cartModule,
  checkoutModule,
  couponsModule,
  bannersModule,
  cmsModule,
  newsletterModule,
  customersModule,
  wishlistModule,
  recentlyViewedModule,
  backInStockModule,
  analyticsModule,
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

/** Admin items with their counts (orders to ship, returns to review). */
export async function withBadges(items: NavItem[], manifests = modules): Promise<NavItem[]> {
  const badges = Object.assign({}, ...enabled(manifests).map((m) => m.badges ?? {})) as NonNullable<
    ModuleManifest['badges']
  >;
  return Promise.all(
    items.map(async (item) => {
      const count = badges[item.href];
      return count ? { ...item, badge: await count() } : item;
    }),
  );
}

/** Shared domain types used across modules. */

/** Result returned by every server action (specs §9). */
export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/** One page of a list query. */
export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };

/** User roles (specs §10). */
export type Role = 'customer' | 'staff' | 'admin';

/** A navigation link; icon is a lucide icon name, roles restrict visibility. */
export type NavItem = {
  label: string;
  href: string;
  icon?: string;
  roles?: Role[];
  /** Count of things waiting, shown next to the label. */
  badge?: number;
};

/** A product as shown in storefront grids, rows and search suggestions. Prices in paise. */ export type ProductCardData =
  {
    id: string;
    slug: string;
    name: string;
    brand: string | null;
    image: { url: string; alt: string } | null;
    hoverImageUrl: string | null;
    price: number;
    mrp: number | null;
    colors: { value: string; swatch?: string }[];
    inStock: boolean;
    ratingAvg: number;
    ratingCount: number;
    /** Set when there is nothing to choose, so a card can add it to the cart. */
    quickAddVariantId: string | null;
  };

/** Answer of /api/shipping/serviceability. */
export type DeliveryEstimate = {
  serviceable: boolean;
  codAvailable: boolean;
  /** e.g. "Delivery by Fri, 3 Jan". */
  etaText: string | null;
};

/** One courier scan of a shipment; `at` is an ISO instant. */
export type TrackingEvent = { at: string; status: string; location?: string; message: string };

/** Address snapshot stored on an order (specs §7.2). */
export type OrderAddress = {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  /** GST state code, e.g. "29". */
  stateCode: string;
  postalCode: string;
  country: string;
  gstin?: string;
};

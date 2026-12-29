/** Test accounts and seeded products used by the E2E specs and their setup script. */
export const EMAIL_DOMAIN = '@e2e.example.com';
export const ADMIN_EMAIL = `admin${EMAIL_DOMAIN}`;
export const BUYER_EMAIL = `buyer${EMAIL_DOMAIN}`;
export const GUEST_EMAIL = `guest${EMAIL_DOMAIN}`;
export const PHONE = '9876543210';

/** Saved admin session, written by auth.setup.ts. */
export const ADMIN_STATE = 'test-results/.auth/admin.json';

/** Seeded products (scripts/lib/seed-data.ts) whose stock the setup resets. */
export const PRODUCTS = {
  tee: { slug: 'classic-crew-neck-tee', name: 'Classic Crew Neck Tee' },
  polo: { slug: 'pique-polo-t-shirt', name: 'Pique Polo T-Shirt' },
} as const;

/** Products created by tests start with this slug and are removed afterwards. */
export const E2E_SLUG_PREFIX = 'e2e-';

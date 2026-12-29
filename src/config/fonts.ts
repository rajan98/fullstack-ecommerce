/** Supported storefront fonts; pick one with theme.font in site.config.ts. */
import { DM_Sans, Inter, Manrope, Poppins } from 'next/font/google';
import type { FontKey } from './schema';

// next/font needs literal options. preload is off so unused fonts aren't downloaded;
// latin-ext contains the ₹ sign. display "optional" avoids a late font swap that would delay
// the largest paint on slow mobile networks (the web font is used once it is cached).
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-sans',
  preload: false,
  display: 'optional',
});
const manrope = Manrope({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-sans',
  preload: false,
  display: 'optional',
});
const dmSans = DM_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-sans',
  preload: false,
  display: 'optional',
});
const poppins = Poppins({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  preload: false,
  display: 'optional',
});

/** next/font instances keyed by theme.font; each sets the --font-sans CSS variable. */
export const fonts: Record<FontKey, { variable: string }> = {
  inter,
  poppins,
  manrope,
  'dm-sans': dmSans,
};

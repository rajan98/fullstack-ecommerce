/** General helpers: class names, slugs, absolute URLs. Usage: slugify('Men’s T-Shirts') → "mens-t-shirts" */
import { config } from '@/config';

/** Merge Tailwind class names (shadcn's `cn` package, successor of clsx + tailwind-merge). */
export { cn } from 'cn';

/** URL-safe slug from any text. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Label for a config key: "upperMaterial" → "Upper material". */
export function humanize(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

/** Full URL on this site, for emails, OAuth callbacks and SEO. */
export function absoluteUrl(path = '/'): string {
  return new URL(path, config.site.url).toString();
}

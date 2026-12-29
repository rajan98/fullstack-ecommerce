/** Theme CSS generated from config.theme colors. Usage: <style>{buildThemeCss(config.theme)}</style> */
import type { SiteConfig } from '@/config';

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance (0 = black, 1 = white) of a #rgb or #rrggbb color. */
export function luminance(hex: string): number {
  const full = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(full.slice(i, i + 2), 16)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Black or white, whichever reads better on the given background. */
export function readableTextColor(background: string): '#000000' | '#FFFFFF' {
  // 0.179 is where contrast against black and white is equal.
  return luminance(background) > 0.179 ? '#000000' : '#FFFFFF';
}

/** CSS variables that override the shadcn palette with the store colors. */
export function buildThemeCss({ colors, radius }: SiteConfig['theme']): string {
  // A near-black primary would vanish on the dark background, so swap it there.
  const swapInDark = luminance(colors.primary) < 0.05;
  const darkPrimary = swapInDark ? colors.primaryForeground : colors.primary;
  const darkForeground = swapInDark ? colors.primary : colors.primaryForeground;

  // `html:root` / `html.dark` outrank the :root/.dark defaults in globals.css.
  return [
    `html:root{--primary:${colors.primary};--primary-foreground:${colors.primaryForeground};`,
    `--brand-accent:${colors.accent};--brand-accent-foreground:${readableTextColor(colors.accent)};`,
    `--radius:${radius}}`,
    `html.dark{--primary:${darkPrimary};--primary-foreground:${darkForeground}}`,
  ].join('');
}

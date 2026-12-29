import { describe, expect, it } from 'vitest';
import { buildThemeCss, readableTextColor } from './color';

const theme = (primary: string) => ({
  colors: { primary, primaryForeground: '#FFFFFF', accent: '#FACC15' },
  radius: '0.5rem',
  font: 'inter' as const,
  darkMode: true,
});

describe('theme colors', () => {
  it('picks readable text for light and dark backgrounds', () => {
    expect(readableTextColor('#FACC15')).toBe('#000000');
    expect(readableTextColor('#000')).toBe('#FFFFFF');
  });

  it('writes the config colors as CSS variables', () => {
    const css = buildThemeCss(theme('#2563EB'));
    expect(css).toContain('html:root{--primary:#2563EB;');
    expect(css).toContain('--brand-accent:#FACC15;--brand-accent-foreground:#000000;');
    expect(css).toContain('html.dark{--primary:#2563EB;');
  });

  it('swaps a near-black primary in dark mode so buttons stay visible', () => {
    expect(buildThemeCss(theme('#111827'))).toContain(
      'html.dark{--primary:#FFFFFF;--primary-foreground:#111827}',
    );
  });
});

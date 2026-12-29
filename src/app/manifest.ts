/** Web app manifest (install name, colors, icon) from config. */
import type { MetadataRoute } from 'next';
import { config } from '@/config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: config.site.name,
    short_name: config.site.name,
    description: config.site.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: config.theme.colors.primary,
    icons: [{ src: config.site.favicon, sizes: 'any', type: 'image/x-icon' }],
  };
}

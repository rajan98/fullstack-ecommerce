/** Root layout: metadata, font, theme colors and global providers, all from config. */
import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { config } from '@/config';
import { fonts } from '@/config/fonts';
import { buildThemeCss } from '@/lib/color';
import { AnalyticsScript } from '@/modules/analytics/AnalyticsScript';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(config.site.url),
  title: { template: config.seo.titleTemplate, default: config.seo.defaultTitle },
  description: config.site.description,
  keywords: config.seo.keywords,
  icons: { icon: config.site.favicon },
  openGraph: {
    type: 'website',
    siteName: config.site.name,
    locale: config.localization.locale.replace('-', '_'),
    images: [config.site.ogImage],
  },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const content = (
    <TooltipProvider>
      {children}
      {/* Without dark mode, toasts must not follow the OS preference. */}
      <Toaster {...(config.theme.darkMode ? {} : { theme: 'light' })} />
    </TooltipProvider>
  );

  return (
    <html
      lang={config.localization.locale}
      className={`${fonts[config.theme.font].variable} h-full antialiased`}
      suppressHydrationWarning={config.theme.darkMode}
    >
      <body className="flex min-h-full flex-col">
        <style>{buildThemeCss(config.theme)}</style>
        {config.theme.darkMode ? <ThemeProvider>{content}</ThemeProvider> : content}
        <AnalyticsScript />
      </body>
    </html>
  );
}

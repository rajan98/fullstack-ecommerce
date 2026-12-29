/** Storefront pages share the header and footer. */
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { JsonLd } from '@/components/shared/storefront/JsonLd';
import { config } from '@/config';
import { absoluteUrl } from '@/lib/utils';

const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: config.site.name,
  legalName: config.legal.businessName,
  url: absoluteUrl('/'),
  logo: absoluteUrl(config.site.logo.light),
  email: config.contact.email,
  telephone: config.contact.phone,
  sameAs: Object.values(config.social).filter(Boolean),
};

export default function ShopLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4">{children}</main>
      <Footer />
      <JsonLd data={organization} />
    </>
  );
}

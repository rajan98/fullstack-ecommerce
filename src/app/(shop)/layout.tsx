/** Storefront pages share the header and footer. */
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { JsonLd } from '@/components/shared/storefront/JsonLd';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { absoluteUrl } from '@/lib/utils';
import { loadWishlistIds } from '@/modules/wishlist/components/HeaderWishlist';
import { WishlistProvider } from '@/modules/wishlist/components/WishlistButton';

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
  const main = <main className="mx-auto w-full max-w-7xl flex-1 px-4">{children}</main>;
  return (
    <>
      <Header />
      {isEnabled('wishlist') ? (
        // Not awaited: the hearts read the ids inside their own Suspense.
        <WishlistProvider ids={loadWishlistIds()}>{main}</WishlistProvider>
      ) : (
        main
      )}
      <Footer />
      <JsonLd data={organization} />
    </>
  );
}

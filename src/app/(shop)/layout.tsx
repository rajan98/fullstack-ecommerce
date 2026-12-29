/** Storefront pages share the header and footer. */
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';

export default function ShopLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4">{children}</main>
      <Footer />
    </>
  );
}

/** Customer area: storefront chrome, sidebar and a signed-in guard. */
import { Suspense } from 'react';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { SideNav } from '@/components/layout/SideNav';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/modules/auth/session';
import { getAccountNav } from '@/modules/registry';

async function RequireUser({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}

export default function AccountLayout({ children }: LayoutProps<'/account'>) {
  return (
    <>
      <Header />
      <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-6 px-4 py-8 md:grid-cols-[14rem_1fr]">
        <Suspense>
          <SideNav
            items={getAccountNav()}
            label="Account"
            root="/account"
            className="flex-row overflow-x-auto md:flex-col print:hidden"
          />
        </Suspense>
        <div className="min-w-0 space-y-6">
          <Suspense fallback={<Skeleton className="h-64" role="status" aria-label="Loading" />}>
            <RequireUser>{children}</RequireUser>
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { requireStaff } from '@/modules/auth/session';
import { ProductImport } from '@/modules/catalog/components/admin/ProductImport';

export const metadata: Metadata = { title: 'Import products' };

export default function ImportProductsPage() {
  return (
    <>
      <PageHeader
        title="Import products"
        description="Export the catalog, edit it in a spreadsheet, and import it. Products match by handle and variants by SKU; nothing is deleted."
        actions={
          <Button asChild variant="outline">
            <a href="/api/admin/export/products" download>
              Export products
            </a>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Importer />
      </Suspense>
    </>
  );
}

async function Importer() {
  await requireStaff();
  return <ProductImport />;
}

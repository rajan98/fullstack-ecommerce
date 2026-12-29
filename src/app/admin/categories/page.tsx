import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { config } from '@/config';
import { requireStaff } from '@/modules/auth/session';
import { CategoryRowActions } from '@/modules/catalog/components/admin/CategoryRowActions';
import { getCategoryTree } from '@/modules/catalog/service';

export const metadata: Metadata = { title: 'Categories' };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader
        title="Categories"
        description="Order here is the order in store menus."
        actions={
          <Button asChild>
            <Link href="/admin/categories/new">
              <Plus /> New category
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <CategoryTable />
      </Suspense>
    </>
  );
}

async function CategoryTable() {
  await requireStaff();
  const tree = await getCategoryTree();
  if (tree.length === 0) {
    return <p className="text-muted-foreground">No categories yet. Create the first one.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Default type</TableHead>
            <TableHead className="text-right">Products</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tree.map((category) => (
            <TableRow key={category.id}>
              <TableCell>
                <Link
                  href={`/admin/categories/${category.id}`}
                  className="hover:underline"
                  style={{ paddingLeft: `${category.depth * 1.5}rem` }}
                >
                  {category.name}
                </Link>
              </TableCell>
              <TableCell>
                {config.catalog.productTypes[category.productType ?? '']?.label ?? '—'}
              </TableCell>
              <TableCell className="text-right">{category.productCount}</TableCell>
              <TableCell>
                <StatusBadge tone={category.isActive ? 'success' : 'neutral'}>
                  {category.isActive ? 'Visible' : 'Hidden'}
                </StatusBadge>
              </TableCell>
              <TableCell>
                <CategoryRowActions
                  id={category.id}
                  name={category.name}
                  siblings={tree.filter((c) => c.parentId === category.parentId).map((c) => c.id)}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

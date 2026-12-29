/** Admin area: staff and admins only. Pages also call requireStaff() for their own data. */
import { Suspense, type ReactNode } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Skeleton } from '@/components/ui/skeleton';
import { requireStaff } from '@/modules/auth/session';
import { getAdminNav, withBadges } from '@/modules/registry';
import type { Role } from '@/core/types';

async function AdminGate({ children }: { children: ReactNode }) {
  const user = await requireStaff();
  const nav = await withBadges(getAdminNav(user.role as Role));
  return (
    <AdminShell userName={user.name} nav={nav}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" role="status" aria-label="Loading" />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

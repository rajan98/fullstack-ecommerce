/** Loading placeholders shaped like the storefront pages. */
import { Skeleton } from '@/components/ui/skeleton';

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      aria-busy
      aria-label="Loading products"
      className="grid grid-cols-2 gap-x-3 gap-y-8 py-4 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-[4/5] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function ProductPageSkeleton() {
  return (
    <div aria-busy aria-label="Loading product" className="grid gap-8 py-4 md:grid-cols-2">
      <Skeleton className="aspect-[4/5] w-full" />
      <div className="space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-6 w-1/4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-11 w-1/2" />
      </div>
    </div>
  );
}

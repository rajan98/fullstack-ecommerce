/** On a delivered order: links to review each product. */
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { listProductsToReview } from '../../service';

export async function ReviewLinks({ userId, orderId }: { userId: string; orderId: string }) {
  const items = await listProductsToReview(userId, orderId);
  if (items.length === 0) return null;
  return (
    <section className="space-y-3 rounded-lg border p-4 text-sm print:hidden">
      <h2 className="font-semibold">How was it?</h2>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
            {item.name}
            <Button asChild size="sm" variant="outline">
              <Link href={`/products/${item.slug}#reviews`} aria-label={`Review ${item.name}`}>
                Review
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

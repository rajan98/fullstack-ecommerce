/** Links to (sub)categories above a listing. */
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function CategoryChips({ categories }: { categories: { name: string; href: string }[] }) {
  if (categories.length === 0) return null;
  return (
    <nav aria-label="Categories" className="flex gap-2 overflow-x-auto py-2">
      {categories.map((category) => (
        <Button key={category.href} asChild variant="outline" size="sm" className="shrink-0">
          <Link href={category.href}>{category.name}</Link>
        </Button>
      ))}
    </nav>
  );
}

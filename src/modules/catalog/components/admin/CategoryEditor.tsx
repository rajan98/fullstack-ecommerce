/** Loads the select options and renders the category form (new and edit). */
import { notFound } from 'next/navigation';
import { orNotFound } from '@/lib/db-helpers';
import { uuidSchema } from '@/lib/validation';
import { requireStaff } from '@/modules/auth/session';
import { descendantIds } from '../../category-tree';
import { getCategory, getCategoryTree, imageUrl, listSizeChartOptions } from '../../service';
import { CategoryForm } from './CategoryForm';

export async function CategoryEditor({ id }: { id?: string }) {
  await requireStaff();
  if (id && !uuidSchema.safeParse(id).success) notFound();
  const [tree, charts, category] = await Promise.all([
    getCategoryTree(),
    listSizeChartOptions(),
    id ? getCategory(id).catch(orNotFound) : undefined,
  ]);
  // A category can't be moved inside itself.
  const excluded = id ? new Set([id, ...descendantIds(tree, id)]) : new Set<string>();

  return (
    <CategoryForm
      key={id ?? 'new'}
      id={id}
      values={
        category && {
          name: category.name,
          slug: category.slug,
          parentId: category.parentId ?? '',
          description: category.description ?? '',
          productType: category.productType ?? '',
          sizeChartId: category.sizeChartId ?? '',
          imageKey: category.imageKey ?? '',
          isActive: category.isActive,
          seoTitle: category.seoTitle ?? '',
          seoDescription: category.seoDescription ?? '',
        }
      }
      parents={tree
        .filter((c) => !excluded.has(c.id))
        .map((c) => ({ value: c.id, label: `${'— '.repeat(c.depth)}${c.name}` }))}
      sizeCharts={charts.map((c) => ({ value: c.id, label: c.name }))}
      imageUrls={
        category?.imageKey ? { [category.imageKey]: imageUrl(category.imageKey) } : undefined
      }
    />
  );
}

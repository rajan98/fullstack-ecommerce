/** CMS pages (about, policies…) written in markdown. */
import 'server-only';
import { and, asc, count, desc, eq, or } from 'drizzle-orm';
import { NotFoundError, ValidationError } from '@/core/errors';
import { db } from '@/db/client';
import { pages } from '@/db/schema';
import { contains, paginate, uniqueViolation } from '@/lib/db-helpers';
import type { ListParams } from '@/lib/list-params';
import type { PageData } from './schemas';

export type Page = typeof pages.$inferSelect;

export async function listPages(params: ListParams<'title' | 'updatedAt'>) {
  const where = params.q
    ? or(contains(pages.title, params.q), contains(pages.slug, params.q))
    : undefined;
  const column = pages[params.sort];
  return paginate(
    params,
    (limit, offset) =>
      db
        .select()
        .from(pages)
        .where(where)
        .orderBy(params.dir === 'asc' ? column : desc(column))
        .limit(limit)
        .offset(offset),
    async () => (await db.select({ n: count() }).from(pages).where(where))[0]!.n,
  );
}

export async function getPage(id: string): Promise<Page> {
  const [page] = await db.select().from(pages).where(eq(pages.id, id));
  if (!page) throw new NotFoundError('Page not found');
  return page;
}

export async function getPublishedPage(slug: string): Promise<Page | null> {
  const [page] = await db
    .select()
    .from(pages)
    .where(and(eq(pages.slug, slug), eq(pages.isPublished, true)));
  return page ?? null;
}

/** Published pages, for the footer and the sitemap. */
export async function listPublishedPages() {
  return db
    .select({
      slug: pages.slug,
      title: pages.title,
      showInFooter: pages.showInFooter,
      updatedAt: pages.updatedAt,
    })
    .from(pages)
    .where(eq(pages.isPublished, true))
    .orderBy(asc(pages.title));
}

const duplicate = (error: unknown) => {
  if (uniqueViolation(error)) {
    throw new ValidationError('Another page uses this address', { slug: ['Already used'] });
  }
  throw error;
};

export async function createPage(data: PageData): Promise<string> {
  const [row] = await db.insert(pages).values(data).returning({ id: pages.id }).catch(duplicate);
  return row!.id;
}

/** Returns the old slug, so both addresses can be expired. */
export async function updatePage(id: string, data: PageData): Promise<string> {
  const current = await getPage(id);
  await db.update(pages).set(data).where(eq(pages.id, id)).catch(duplicate);
  return current.slug;
}

export async function deletePage(id: string): Promise<string> {
  const [row] = await db.delete(pages).where(eq(pages.id, id)).returning({ slug: pages.slug });
  if (!row) throw new NotFoundError('Page not found');
  return row.slug;
}

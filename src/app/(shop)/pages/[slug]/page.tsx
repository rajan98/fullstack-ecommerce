import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Markdown } from '@/components/shared/Markdown';
import { Skeleton } from '@/components/ui/skeleton';
import { isEnabled, requireFeature } from '@/config/features';
import { getPublishedPage } from '@/modules/cms/cache';

type Props = PageProps<'/pages/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!isEnabled('cmsPages')) return {};
  const page = await getPublishedPage((await params).slug);
  if (!page) return {};
  return {
    title: page.seoTitle || page.title,
    // An empty description would replace the site description.
    ...(page.seoDescription && { description: page.seoDescription }),
    alternates: { canonical: `/pages/${page.slug}` },
  };
}

async function Content({ params }: Pick<Props, 'params'>) {
  const page = await getPublishedPage((await params).slug);
  if (!page) notFound();
  return (
    <>
      <h1 className="text-3xl font-bold">{page.title}</h1>
      <Markdown className="text-base">{page.body}</Markdown>
    </>
  );
}

export default function CmsPage({ params }: Props) {
  requireFeature('cmsPages');
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-10">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Content params={params} />
      </Suspense>
    </article>
  );
}

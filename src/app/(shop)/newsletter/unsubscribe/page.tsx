import type { Metadata } from 'next';
import { Suspense } from 'react';
import { requireFeature } from '@/config/features';
import { NewsletterLinkPage } from '@/modules/newsletter/components/NewsletterLinkPage';

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false } };

export default function UnsubscribePage({ searchParams }: PageProps<'/newsletter/unsubscribe'>) {
  requireFeature('newsletter');
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Unsubscribe from our emails</h1>
      <Suspense>
        <NewsletterLinkPage kind="unsubscribe" searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

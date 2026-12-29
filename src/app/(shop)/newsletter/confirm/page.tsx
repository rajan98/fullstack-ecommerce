import type { Metadata } from 'next';
import { Suspense } from 'react';
import { requireFeature } from '@/config/features';
import { NewsletterLinkPage } from '@/modules/newsletter/components/NewsletterLinkPage';

export const metadata: Metadata = { title: 'Confirm subscription', robots: { index: false } };

export default function ConfirmPage({ searchParams }: PageProps<'/newsletter/confirm'>) {
  requireFeature('newsletter');
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Confirm your subscription</h1>
      <Suspense>
        <NewsletterLinkPage kind="confirm" searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

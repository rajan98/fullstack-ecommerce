import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton } from '@/components/shared/admin/AdminSkeleton';
import { DataTable } from '@/components/shared/admin/DataTable';
import { PageHeader } from '@/components/shared/admin/PageHeader';
import { StatusBadge } from '@/components/shared/admin/StatusBadge';
import { Rating } from '@/components/shared/storefront/Rating';
import { requireFeature } from '@/config/features';
import { formatDate } from '@/lib/datetime';
import { firstParam, parseListParams } from '@/lib/list-params';
import { humanize } from '@/lib/utils';
import { requireStaff } from '@/modules/auth/session';
import { ReviewRowActions } from '@/modules/reviews/components/admin/ReviewRowActions';
import { REVIEW_STATUSES, REVIEW_TONES } from '@/modules/reviews/labels';
import { listReviews } from '@/modules/reviews/service';

export const metadata: Metadata = { title: 'Reviews' };

export default function ReviewsPage({ searchParams }: PageProps<'/admin/reviews'>) {
  requireFeature('reviews');
  return (
    <>
      <PageHeader title="Reviews" description="Approved reviews set each product's rating." />
      <Suspense fallback={<AdminSkeleton />}>
        <ReviewTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReviewTable({ searchParams }: Pick<PageProps<'/admin/reviews'>, 'searchParams'>) {
  await requireStaff();
  const query = await searchParams;
  const params = parseListParams(query, { sorts: ['createdAt', 'rating'] });
  const filters = { status: REVIEW_STATUSES.find((s) => s === firstParam(query.status)) };
  const data = await listReviews(params, filters);

  return (
    <DataTable
      basePath="/admin/reviews"
      data={data}
      params={params}
      rowId={(r) => r.review.id}
      searchPlaceholder="Product name…"
      filters={[
        {
          name: 'status',
          label: 'Status',
          options: REVIEW_STATUSES.map((value) => ({ value, label: humanize(value) })),
        },
      ]}
      filterValues={filters}
      emptyMessage="No reviews."
      columns={[
        {
          header: 'Product',
          cell: ({ productName, productSlug }) => (
            <Link href={`/products/${productSlug}`} className="font-medium hover:underline">
              {productName}
            </Link>
          ),
        },
        {
          header: 'Rating',
          sortKey: 'rating',
          cell: ({ review }) => <Rating value={review.rating} />,
        },
        {
          header: 'Review',
          className: 'min-w-64 whitespace-normal',
          cell: ({ review }) => (
            <>
              <p className="font-medium">{review.title}</p>
              <p className="line-clamp-3 text-muted-foreground">{review.body}</p>
            </>
          ),
        },
        {
          header: 'Customer',
          cell: ({ email, review }) => (
            <>
              {email}
              {review.isVerifiedPurchase && (
                <span className="block text-xs text-muted-foreground">Verified purchase</span>
              )}
            </>
          ),
        },
        {
          header: 'Date',
          sortKey: 'createdAt',
          cell: ({ review }) => formatDate(review.createdAt),
        },
        {
          header: 'Status',
          cell: ({ review }) => (
            <StatusBadge tone={REVIEW_TONES[review.status]}>{humanize(review.status)}</StatusBadge>
          ),
        },
        {
          header: 'Actions',
          className: 'text-right',
          cell: ({ review }) => <ReviewRowActions id={review.id} status={review.status} />,
        },
      ]}
    />
  );
}

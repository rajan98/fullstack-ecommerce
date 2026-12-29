/** The product page's review section, and the fit note next to the size picker. */
import Link from 'next/link';
import { Suspense } from 'react';
import { Pagination } from '@/components/shared/Pagination';
import { Rating } from '@/components/shared/storefront/Rating';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { formatDate } from '@/lib/datetime';
import { signInPath } from '@/modules/auth/next-path';
import { getSession } from '@/modules/auth/session';
import { getReviewSummary, listApprovedReviews } from '../../cache';
import { FIT_LABELS } from '../../labels';
import { getEligibility, REVIEWS_PER_PAGE } from '../../service';
import { ReviewDialog } from './ReviewDialog';

/** e.g. "68% say true to size". */
export async function FitSummary({ productId }: { productId: string }) {
  const { fit } = await getReviewSummary(productId);
  if (!fit) return null;
  return (
    <p className="text-sm text-muted-foreground">
      <strong>{fit.percent}%</strong> say {FIT_LABELS[fit.value].toLowerCase()} (
      <Link href="#reviews" className="underline">
        {fit.answered} {fit.answered === 1 ? 'review' : 'reviews'}
      </Link>
      )
    </p>
  );
}

type Product = { id: string; slug: string; name: string; askFit: boolean };

async function WriteReview({ product }: { product: Product }) {
  const session = await getSession();
  if (!session) {
    return (
      <Button asChild variant="outline">
        <Link href={signInPath(`/products/${product.slug}#reviews`)}>
          Sign in to write a review
        </Link>
      </Button>
    );
  }
  const eligibility = await getEligibility(session.user.id, product.id);
  if (eligibility.status === 'eligible') {
    return (
      <ReviewDialog
        productId={product.id}
        productName={product.name}
        askFit={product.askFit}
        moderated={!config.featureOptions.reviews.autoApprove}
      />
    );
  }
  const note =
    eligibility.status === 'buy-first'
      ? 'Only buyers who received this product can review it.'
      : eligibility.review === 'approved'
        ? 'Thanks, you reviewed this product.'
        : eligibility.review === 'pending'
          ? 'Your review is waiting for approval.'
          : 'Your review couldn’t be published.';
  return <p className="text-sm text-muted-foreground">{note}</p>;
}

export async function ReviewsSection({ product, page }: { product: Product; page: number }) {
  const [summary, list] = await Promise.all([
    getReviewSummary(product.id),
    listApprovedReviews(product.id, page),
  ]);

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-20 py-12">
      <h2 id="reviews-heading" className="mb-4 text-2xl font-semibold">
        Ratings and reviews
      </h2>
      <div className="grid gap-8 md:grid-cols-[16rem_1fr]">
        <div className="space-y-4">
          {summary.count > 0 ? (
            <>
              <p className="flex items-center gap-2">
                <span className="text-3xl font-bold">{summary.average.toFixed(1)}</span>
                <Rating value={summary.average} count={summary.count} />
              </p>
              <ul className="space-y-1 text-sm">
                {summary.histogram.map(({ stars, count }) => (
                  <li key={stars} className="flex items-center gap-2">
                    <span className="w-8">{stars} ★</span>
                    <meter
                      className="h-2 flex-1"
                      min={0}
                      max={summary.count}
                      value={count}
                      aria-label={`${stars} stars`}
                    />
                    <span className="w-8 text-right text-muted-foreground">{count}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted-foreground">No reviews yet.</p>
          )}
          <Suspense>
            <WriteReview product={product} />
          </Suspense>
        </div>

        <div className="space-y-4">
          <ul className="divide-y">
            {list.items.map((review) => (
              <li key={review.id} className="space-y-1 py-4 first:pt-0">
                <Rating value={review.rating} />
                <p className="font-medium">{review.title}</p>
                <p className="text-sm whitespace-pre-line">{review.body}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    review.author,
                    formatDate(review.createdAt),
                    review.verified && 'Verified purchase',
                    review.fit && FIT_LABELS[review.fit],
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ul>
          {list.total > REVIEWS_PER_PAGE && (
            <Pagination
              page={list.page}
              pageSize={REVIEWS_PER_PAGE}
              total={list.total}
              href={(n) => `/products/${product.slug}?reviews=${n}#reviews`}
            />
          )}
        </div>
      </div>
    </section>
  );
}

'use client';

import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogInput, DialogSelect, DialogTextarea } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import { submitReviewAction } from '../../actions';
import { FIT_LABELS, REVIEW_FITS } from '../../labels';

type Props = {
  productId: string;
  productName: string;
  /** Clothing and footwear: ask how it fits. */
  askFit: boolean;
  moderated: boolean;
};

export function ReviewDialog({ productId, productName, askFit, moderated }: Props) {
  return (
    <ActionDialog
      trigger={<Button variant="outline">Write a review</Button>}
      title="Write a review"
      description={productName}
      action={submitReviewAction}
      values={{ productId }}
      submitLabel="Submit review"
      successMessage={
        moderated ? 'Thanks! Your review appears after approval' : 'Thanks for your review'
      }
    >
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Rating</legend>
        <div className="flex flex-wrap gap-4">
          {[5, 4, 3, 2, 1].map((stars) => (
            <label key={stars} className="flex items-center gap-1 text-sm">
              <input type="radio" name="rating" value={stars} required />
              {stars} <span aria-hidden>★</span>
              <span className="sr-only">{stars === 1 ? 'star' : 'stars'}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <DialogInput label="Headline" name="title" maxLength={100} required />
      <DialogTextarea label="Your review" name="body" minLength={10} maxLength={2000} required />
      {askFit && (
        <DialogSelect
          label="How does it fit?"
          name="fit"
          options={[
            { value: '', label: 'Choose…' },
            ...REVIEW_FITS.map((fit) => ({ value: fit, label: FIT_LABELS[fit] })),
          ]}
        />
      )}
    </ActionDialog>
  );
}

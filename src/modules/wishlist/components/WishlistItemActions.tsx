'use client';

/** Buttons under a wishlist card: move to cart (choosing a size if needed) and remove. */
import { ActionButton } from '@/components/shared/ActionButton';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogSelect } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import { moveToCartAction, removeFromWishlistAction } from '../actions';

type Props = {
  productId: string;
  name: string;
  options: { id: string; title: string }[];
  needsChoice: boolean;
};

export function WishlistItemActions({ productId, name, options, needsChoice }: Props) {
  return (
    <div className="relative z-10 flex flex-wrap gap-2">
      {options.length === 0 ? (
        <Button size="sm" disabled>
          Sold out
        </Button>
      ) : needsChoice ? (
        <ActionDialog
          trigger={<Button size="sm">Move to cart</Button>}
          title="Choose a size"
          description={name}
          action={moveToCartAction}
          values={{ productId }}
          submitLabel="Add to cart"
          successMessage="Moved to cart"
        >
          <DialogSelect
            label="Option"
            name="variantId"
            options={options.map((o) => ({ value: o.id, label: o.title }))}
          />
        </ActionDialog>
      ) : (
        <ActionButton
          size="sm"
          action={moveToCartAction}
          input={{ productId }}
          successMessage="Moved to cart"
        >
          Move to cart
        </ActionButton>
      )}
      <ActionButton
        size="sm"
        variant="outline"
        action={removeFromWishlistAction}
        input={{ productId }}
        aria-label={`Remove ${name} from wishlist`}
      >
        Remove
      </ActionButton>
    </div>
  );
}

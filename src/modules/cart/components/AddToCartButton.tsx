'use client';

/** Adds a variant and opens the cart drawer. Without a variant (no size picked) it asks first. */
import { useTransition, type ComponentProps, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { addToCartAction } from '../actions';
import { openCartDrawer } from './drawer-store';
import { safely } from '@/lib/safely';
import { track } from '@/lib/analytics';

type Props = Omit<ComponentProps<typeof Button>, 'onClick'> & {
  variantId?: string;
  quantity?: number;
  onMissingVariant?: () => void;
};

export function AddToCartButton({
  variantId,
  quantity = 1,
  onMissingVariant,
  children,
  disabled,
  size,
  ...props
}: Props) {
  const [pending, startTransition] = useTransition();

  function add(event: MouseEvent<HTMLButtonElement>) {
    if (!variantId) {
      onMissingVariant?.();
      return;
    }
    const button = event.currentTarget;
    startTransition(async () => {
      const result = await safely(addToCartAction({ variantId, quantity }));
      if (result.ok) {
        track('add_to_cart', { quantity });
        openCartDrawer(button);
      } else toast.error(result.error);
    });
  }

  return (
    <Button
      {...props}
      type="button"
      size={size}
      disabled={disabled || pending}
      aria-busy={pending}
      onClick={add}
    >
      {pending && size !== 'icon' ? 'Adding…' : children}
    </Button>
  );
}

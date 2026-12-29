'use client';

/** The server's cart with optimistic changes; a failed change rolls back with a toast. */
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import type { ActionResult } from '@/core/types';
import { changeCartItemSizeAction, removeCartItemAction, updateCartItemAction } from '../actions';
import { applyChange, type CartChange, type CartView } from '../view';
import { safely } from '@/lib/safely';

export function useCart(serverCart: CartView) {
  const [cart, apply] = useOptimistic(serverCart, applyChange);
  const [pending, startTransition] = useTransition();

  function run(change: CartChange, action: () => Promise<ActionResult<unknown>>) {
    startTransition(async () => {
      apply(change);
      const result = await safely(action());
      if (!result.ok) toast.error(result.error);
    });
  }

  return {
    cart,
    pending,
    setQuantity: (lineId: string, quantity: number) =>
      run({ type: 'quantity', lineId, quantity }, () => updateCartItemAction({ lineId, quantity })),
    remove: (lineId: string) =>
      run({ type: 'remove', lineId }, () => removeCartItemAction({ lineId })),
    changeSize: (lineId: string, variantId: string) =>
      run({ type: 'size', lineId, variantId }, () =>
        changeCartItemSizeAction({ lineId, variantId }),
      ),
  };
}

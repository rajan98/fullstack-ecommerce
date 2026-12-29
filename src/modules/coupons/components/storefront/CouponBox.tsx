'use client';

/** Coupon code box in the order summary (inside the checkout form, so no nested form). */
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatMoney } from '@/lib/money';
import { safely } from '@/lib/safely';
import { applyCouponAction, removeCouponAction } from '../../actions';

type Props = {
  coupon: { code: string; saved: number; error: string | null } | null;
  /** Re-price the order after a change. */
  onChange: () => Promise<void>;
};

export function CouponBox({ coupon, onChange }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function apply() {
    startTransition(async () => {
      const result = await safely(applyCouponAction({ code }));
      if (!result.ok) {
        setError(Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error);
        return;
      }
      setError('');
      setCode('');
      await onChange();
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await safely(removeCouponAction({}));
      if (!result.ok) toast.error(result.error);
      await onChange();
    });
  }

  if (coupon) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-md bg-muted p-3 text-sm">
        <p>
          <span className="font-mono font-semibold">{coupon.code}</span>
          {coupon.error ? (
            <span role="alert" className="block text-destructive">
              {coupon.error}
            </span>
          ) : (
            <span className="block text-muted-foreground">
              {coupon.saved > 0
                ? `You save ${formatMoney(coupon.saved)}`
                : 'No saving on this order, so the code won’t be used up.'}
            </span>
          )}
        </p>
        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={remove}>
          Remove
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault(); // don't submit the checkout
            if (code.trim()) apply();
          }}
          placeholder="Coupon code"
          aria-label="Coupon code"
          autoComplete="off"
          maxLength={30}
        />
        <Button type="button" variant="outline" disabled={pending || !code.trim()} onClick={apply}>
          Apply
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

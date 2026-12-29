'use client';

/**
 * Pay for a pending order with Razorpay Checkout.js, retry, or cancel. The script loads only when
 * it is needed. Also re-checks the order for a minute, in case only the webhook confirms it.
 */
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { RazorpayClientPayload } from '@/adapters/payment/razorpay';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { safely } from '@/lib/safely';
import { cancelOrderAction, confirmRazorpayPaymentAction } from '../actions';

type RazorpayInstance = { open(): void };
type RazorpayOptions = RazorpayClientPayload & {
  handler: (response: unknown) => void;
  modal: { ondismiss: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpay() {
  return new Promise<NonNullable<Window['Razorpay']>>((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve(window.Razorpay!);
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load Razorpay'));
    };
    document.body.append(script);
  });
}

export function RazorpayCheckout({
  orderNumber,
  payload,
  autoOpen,
}: {
  orderNumber: string;
  payload: RazorpayClientPayload;
  autoOpen: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const opened = useRef(false);

  const pay = useCallback(async () => {
    setBusy(true);
    setDismissed(false);
    try {
      const Razorpay = await loadRazorpay();
      new Razorpay({
        ...payload,
        handler: async (response) => {
          const result = await safely(
            confirmRazorpayPaymentAction({ orderNumber, payload: response }),
          );
          if (!result.ok) toast.error(result.error);
          setBusy(false);
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setDismissed(true);
          },
        },
      }).open();
    } catch {
      setBusy(false);
      toast.error('Could not open the payment window. Check your connection and try again.');
    }
  }, [orderNumber, payload]);

  useEffect(() => {
    if (!autoOpen || opened.current) return;
    opened.current = true;
    void pay();
  }, [autoOpen, pay]);

  useEffect(() => {
    let checks = 0;
    const timer = setInterval(() => {
      checks += 1;
      if (checks >= 20) clearInterval(timer);
      router.refresh();
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);

  async function cancel() {
    const result = await safely(cancelOrderAction({ orderNumber }));
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    toast.success('Order cancelled. Your items are still in your cart.');
    return true;
  }

  return (
    <div className="space-y-3">
      {dismissed && (
        <p role="status" className="text-sm">
          The payment wasn’t completed. You can try again or cancel the order.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => void pay()} disabled={busy}>
          {dismissed ? 'Retry payment' : 'Pay now'}
        </Button>
        <ConfirmDialog
          trigger={<Button variant="outline">Cancel order</Button>}
          title="Cancel this order?"
          description="Your items stay in your cart, so you can order them again."
          confirmLabel="Cancel order"
          onConfirm={cancel}
        />
      </div>
    </div>
  );
}

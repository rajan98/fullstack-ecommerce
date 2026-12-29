'use client';

/** Reports a purchase once per order, even if the confirmation page is opened again. */
import { useEffect } from 'react';
import { track } from '@/lib/analytics';

export function TrackPurchase({ orderNumber, total }: { orderNumber: string; total: number }) {
  useEffect(() => {
    const key = `tracked-order:${orderNumber}`;
    if (localStorage.getItem(key)) return;
    track('purchase', { transaction_id: orderNumber, value: total });
    localStorage.setItem(key, '1');
  }, [orderNumber, total]);
  return null;
}

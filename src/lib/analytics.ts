/**
 * E-commerce events for the analytics script (features.analytics). Does nothing when no script is
 * loaded. Usage: track('purchase', { value: order.total, transaction_id: order.orderNumber })
 */
import { config } from '@/config';
import { fromMinor } from './money';

export type AnalyticsEvent = 'add_to_cart' | 'begin_checkout' | 'purchase';

type Data = { value?: number; [key: string]: string | number | undefined };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    plausible?: (event: string, options?: { props?: Data }) => void;
  }
}

/** `value` is in paise; it is sent in rupees with the store currency. */
export function track(event: AnalyticsEvent, { value, ...rest }: Data = {}) {
  const data: Data =
    value === undefined
      ? rest
      : { ...rest, value: fromMinor(value), currency: config.localization.currency };
  window.plausible?.(event, { props: data });
  window.gtag?.('event', event, data);
}

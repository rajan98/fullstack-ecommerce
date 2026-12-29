/** Price details rows and total, as shown at checkout and on the order page. */
import { formatMoney } from '@/lib/money';
import type { priceSummary } from '@/lib/price-summary';

export function PriceDetails({ summary }: { summary: ReturnType<typeof priceSummary> }) {
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
        {summary.rows.map(({ label, amount }) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className={amount < 0 ? 'text-right text-brand-accent' : 'text-right'}>
              {label === 'Shipping' && amount === 0
                ? 'Free'
                : `${amount < 0 ? '−' : ''}${formatMoney(Math.abs(amount))}`}
            </dd>
          </div>
        ))}
        <dt className="border-t pt-2 text-base font-semibold">Total</dt>
        <dd className="border-t pt-2 text-right text-base font-semibold">
          {formatMoney(summary.total)}
        </dd>
      </dl>
      {summary.taxNote && <p className="text-xs text-muted-foreground">{summary.taxNote}</p>}
    </div>
  );
}

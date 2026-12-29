/** Selling price with struck-through MRP and % off. Usage: <Price price={49900} mrp={99900} /> */
import { config } from '@/config';
import { formatMoney, percentOff } from '@/lib/money';
import { cn } from '@/lib/utils';

type Props = {
  price: number;
  mrp?: number | null;
  large?: boolean;
  /** "Inclusive of all taxes" (product page, cart). */
  showTaxNote?: boolean;
};

const amount = (value: number) => formatMoney(value, { hideZeroDecimals: true });

export function Price({ price, mrp, large, showTaxNote }: Props) {
  const off = mrp ? percentOff(price, mrp) : 0;
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn('font-semibold', large && 'text-2xl')}>{amount(price)}</span>
        {off > 0 && (
          <>
            <s className="text-sm text-muted-foreground">
              <span className="sr-only">MRP </span>
              {amount(mrp!)}
            </s>
            <span className="text-sm font-medium text-brand-accent">{off}% off</span>
          </>
        )}
      </p>
      {showTaxNote && config.tax.pricesIncludeTax && (
        <p className="text-sm text-muted-foreground">Inclusive of all taxes</p>
      )}
    </div>
  );
}

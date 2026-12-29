/** Lines of an order or cart summary: image, name, size/color, quantity and amount. */
import Image from 'next/image';
import { formatMoney } from '@/lib/money';

export type SummaryItem = {
  id: string;
  name: string;
  details: string;
  quantity: number;
  amount: number;
  imageUrl: string | null;
  warning?: string | null;
};

export function OrderItemList({ items }: { items: SummaryItem[] }) {
  return (
    <ul className="divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex gap-3 py-3">
          <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded bg-muted">
            {item.imageUrl && (
              <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{item.name}</p>
            <p className="text-muted-foreground">
              {[item.details, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}
            </p>
            {item.warning && <p className="text-destructive">{item.warning}</p>}
          </div>
          <p className="text-sm">{formatMoney(item.amount)}</p>
        </li>
      ))}
    </ul>
  );
}

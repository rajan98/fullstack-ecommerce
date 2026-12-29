/** What goes in the parcel, without prices. */
import { addressLines } from '@/lib/address';
import { formatDate } from '@/lib/datetime';
import type { OrderWithItems } from '@/modules/orders/service';
import { DocumentSheet, Meta } from './DocumentSheet';

export function PackingSlip({
  order,
  shipment,
}: {
  order: OrderWithItems;
  shipment: { carrier: string; awb: string } | null;
}) {
  return (
    <DocumentSheet title="Packing slip">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="font-semibold">Ship to</p>
          {addressLines(order.shippingAddress).map((line) => (
            <p key={line} className="text-sm">
              {line}
            </p>
          ))}
        </div>
        <Meta
          rows={[
            ['Order', order.orderNumber],
            ['Date', formatDate(order.placedAt)],
            ['Delivery', order.shippingMethod.label],
            ['Courier', shipment?.carrier ?? '—'],
            ['Tracking no.', shipment?.awb ?? '—'],
          ]}
        />
      </div>
      <table className="w-full border-collapse text-left [&_td]:border [&_td]:p-1 [&_th]:border [&_th]:p-1">
        <thead className="bg-gray-100">
          <tr>
            <th>SKU</th>
            <th>Item</th>
            <th>Color</th>
            <th>Size</th>
            <th className="text-right">Qty</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>{item.sku}</td>
              <td>{item.productName}</td>
              <td>{item.color ?? '—'}</td>
              <td>{item.size ?? '—'}</td>
              <td className="text-right">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DocumentSheet>
  );
}

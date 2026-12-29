/** GST tax invoice, or a "Bill of Supply" for an unregistered seller (specs §18.4). */
import { config } from '@/config';
import { addressLines } from '@/lib/address';
import { formatDate } from '@/lib/datetime';
import { getStateByGstCode } from '@/lib/india/states';
import { invoiceLines } from '@/modules/orders/invoice';
import type { OrderWithItems } from '@/modules/orders/service';
import { DocumentSheet, Meta, SellerBlock } from './DocumentSheet';
import { TaxLinesTable } from './TaxLinesTable';

export function placeOfSupply(code: string): string {
  const state = getStateByGstCode(code);
  return state ? `${state.name} (${code})` : code;
}

export function InvoiceDocument({ order }: { order: OrderWithItems }) {
  return (
    <DocumentSheet title={order.sellerGstin ? 'Tax Invoice' : 'Bill of Supply'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <SellerBlock gstin={order.sellerGstin} />
        <Meta
          rows={[
            ['Invoice no.', order.invoiceNumber],
            ['Invoice date', formatDate(order.invoicedAt!)],
            ['Order', `${order.orderNumber} · ${formatDate(order.placedAt)}`],
            ['Place of supply', placeOfSupply(order.placeOfSupply)],
          ]}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="font-semibold">Bill to</p>
          {addressLines(order.billingAddress).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {order.customerGstin && <p>GSTIN: {order.customerGstin}</p>}
        </div>
        <div>
          <p className="font-semibold">Ship to</p>
          {addressLines(order.shippingAddress).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </div>
      <TaxLinesTable lines={invoiceLines(order)} totalLabel="Total" />
      {order.pricesIncludeTax && order.taxTotal > 0 && <p>Prices include tax.</p>}
      <div className="flex justify-end pt-8">
        <div className="text-center">
          <p>For {config.legal.businessName}</p>
          <p className="mt-10 border-t pt-1">Authorised signatory</p>
        </div>
      </div>
    </DocumentSheet>
  );
}

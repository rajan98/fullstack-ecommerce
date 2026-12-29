/** Credit note for a refund, referring to the original invoice (specs §18.4). */
import { config } from '@/config';
import { addressLines } from '@/lib/address';
import { formatDate } from '@/lib/datetime';
import type { OrderWithItems } from '@/modules/orders/service';
import { DocumentSheet, Meta, SellerBlock } from './DocumentSheet';
import { placeOfSupply } from './InvoiceDocument';
import { TaxLinesTable, type TaxLine } from './TaxLinesTable';

export function CreditNoteDocument({
  order,
  note,
}: {
  order: OrderWithItems;
  note: { number: string; createdAt: Date; reason: string; lines: TaxLine[] };
}) {
  return (
    <DocumentSheet title="Credit Note">
      <div className="grid gap-4 sm:grid-cols-2">
        <SellerBlock gstin={order.sellerGstin} />
        <Meta
          rows={[
            ['Credit note no.', note.number],
            ['Date', formatDate(note.createdAt)],
            ['Original invoice', `${order.invoiceNumber} · ${formatDate(order.invoicedAt!)}`],
            ['Order', order.orderNumber],
            ['Place of supply', placeOfSupply(order.placeOfSupply)],
            ['Reason', note.reason],
          ]}
        />
      </div>
      <div>
        <p className="font-semibold">Issued to</p>
        {addressLines(order.billingAddress).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {order.customerGstin && <p>GSTIN: {order.customerGstin}</p>}
      </div>
      {/* Credited amounts are pro-rata, so unit prices would mislead. */}
      <TaxLinesTable
        lines={note.lines.map((line) => ({ ...line, unitPrice: undefined, discount: undefined }))}
        totalLabel="Total credited"
      />
      <p className="pt-6 text-right">For {config.legal.businessName}</p>
    </DocumentSheet>
  );
}

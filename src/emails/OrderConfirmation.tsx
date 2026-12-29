/** Order confirmation sent to the buyer. */
import { Column, Heading, Hr, Row, Section, Text } from 'react-email';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import type { PriceRow } from '@/lib/price-summary';
import { AddressBlock } from './components/AddressBlock';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';
import { OrderItemsTable, type EmailOrderItem } from './components/OrderItemsTable';

export type OrderEmailProps = {
  orderNumber: string;
  placedAt: Date;
  name: string;
  items: EmailOrderItem[];
  summary: { rows: PriceRow[]; total: number; taxNote: string | null };
  address: Parameters<typeof AddressBlock>[0]['address'];
  paymentNote: string;
  /** Only for account holders, who can open the order later. */
  orderUrl: string | null;
};

const amountRow = (label: string, amount: number, bold = false) => (
  <Row key={label} style={{ fontWeight: bold ? 700 : 400 }}>
    <Column>
      <Text style={{ margin: '2px 0' }}>{label}</Text>
    </Column>
    <Column align="right">
      <Text style={{ margin: '2px 0' }}>{formatMoney(amount)}</Text>
    </Column>
  </Row>
);

export function OrderConfirmation(props: OrderEmailProps) {
  const { orderNumber, placedAt, name, items, summary, address, paymentNote, orderUrl } = props;
  return (
    <EmailLayout preview={`Order ${orderNumber} is confirmed`}>
      <Heading as="h1" style={{ fontSize: 20 }}>
        Thank you, your order is confirmed
      </Heading>
      <Text>
        Hi {name}, we’ve received order <strong>{orderNumber}</strong> placed on{' '}
        {formatDateTime(placedAt)}.
      </Text>
      <Text>{paymentNote}</Text>
      {orderUrl && <EmailButton href={orderUrl}>View order</EmailButton>}
      <Hr />
      <OrderItemsTable items={items} />
      <Hr />
      <Section>
        {summary.rows.map((row) => amountRow(row.label, row.amount))}
        {amountRow('Total', summary.total, true)}
        {summary.taxNote && (
          <Text style={{ color: '#737373', fontSize: 12 }}>{summary.taxNote}</Text>
        )}
      </Section>
      <AddressBlock title="Delivering to" address={address} />
    </EmailLayout>
  );
}

/** New-order alert for the store (config.notifications.adminEmails). */
import { Heading, Hr, Text } from 'react-email';
import { formatMoney } from '@/lib/money';
import { AddressBlock } from './components/AddressBlock';
import { EmailLayout } from './components/EmailLayout';
import { OrderItemsTable } from './components/OrderItemsTable';
import type { OrderEmailProps } from './OrderConfirmation';

export function AdminNewOrder({
  orderNumber,
  items,
  summary,
  address,
  paymentNote,
  contact,
}: Pick<OrderEmailProps, 'orderNumber' | 'items' | 'summary' | 'address' | 'paymentNote'> & {
  contact: string;
}) {
  return (
    <EmailLayout preview={`New order ${orderNumber}`}>
      <Heading as="h1" style={{ fontSize: 20 }}>
        New order {orderNumber}: {formatMoney(summary.total)}
      </Heading>
      <Text>{paymentNote}</Text>
      <Text>{contact}</Text>
      <Hr />
      <OrderItemsTable items={items} />
      <AddressBlock title="Ship to" address={address} />
    </EmailLayout>
  );
}

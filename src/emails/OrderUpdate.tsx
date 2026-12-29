/** Order status updates to buyers: shipped, delivered, cancelled, refunded, returns. */
import { Heading, Hr, Text } from 'react-email';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';
import { OrderItemsTable, type EmailOrderItem } from './components/OrderItemsTable';

export type OrderUpdateProps = {
  heading: string;
  name: string;
  lines: string[];
  button: { label: string; url: string };
  items?: EmailOrderItem[];
};

export function OrderUpdate({ heading, name, lines, button, items }: OrderUpdateProps) {
  return (
    <EmailLayout preview={heading}>
      <Heading as="h1" style={{ fontSize: 20 }}>
        {heading}
      </Heading>
      <Text>Hi {name},</Text>
      {lines.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      <EmailButton href={button.url}>{button.label}</EmailButton>
      {items && (
        <>
          <Hr />
          <OrderItemsTable items={items} />
        </>
      )}
    </EmailLayout>
  );
}

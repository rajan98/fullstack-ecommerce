/** Ordered items with image, size/color, quantity and line total. */
import { Column, Img, Row, Section, Text } from 'react-email';
import { formatMoney } from '@/lib/money';

export type EmailOrderItem = {
  id: string;
  name: string;
  details: string;
  quantity: number;
  amount: number;
  imageUrl: string | null;
};

export function OrderItemsTable({ items }: { items: EmailOrderItem[] }) {
  return (
    <Section>
      {items.map((item) => (
        <Row key={item.id} style={{ marginBottom: 12 }}>
          <Column style={{ width: 64 }}>
            {item.imageUrl && <Img src={item.imageUrl} alt="" width={56} height={72} />}
          </Column>
          <Column>
            <Text style={{ margin: 0, fontWeight: 600 }}>{item.name}</Text>
            <Text style={{ margin: 0, color: '#737373', fontSize: 12 }}>
              {[item.details, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}
            </Text>
          </Column>
          <Column align="right" style={{ verticalAlign: 'top' }}>
            <Text style={{ margin: 0 }}>{formatMoney(item.amount)}</Text>
          </Column>
        </Row>
      ))}
    </Section>
  );
}

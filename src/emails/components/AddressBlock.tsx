/** A titled postal address block. */
import { Section, Text } from 'react-email';
import { addressLines } from '@/lib/address';

export function AddressBlock({
  title,
  address,
}: {
  title: string;
  address: Parameters<typeof addressLines>[0];
}) {
  return (
    <Section>
      <Text style={{ margin: '16px 0 4px', fontWeight: 600 }}>{title}</Text>
      {addressLines(address).map((line) => (
        <Text key={line} style={{ margin: 0, fontSize: 13 }}>
          {line}
        </Text>
      ))}
    </Section>
  );
}

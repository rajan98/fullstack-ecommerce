/** Sent once when a sold-out size someone asked about is back. */
import { Heading, Img, Text } from 'react-email';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';

export type BackInStockProps = {
  productName: string;
  /** e.g. "Blue · M". */
  details: string;
  imageUrl: string | null;
  url: string;
};

export function BackInStock({ productName, details, imageUrl, url }: BackInStockProps) {
  return (
    <EmailLayout preview={`${productName} is back in stock`}>
      <Heading as="h1" style={{ fontSize: 20 }}>
        It’s back!
      </Heading>
      <Text>
        {productName}
        {details && ` (${details})`} is in stock again. Sizes can sell out quickly.
      </Text>
      {imageUrl && <Img src={imageUrl} alt={productName} width={240} />}
      <EmailButton href={url}>Shop now</EmailButton>
      <Text style={{ color: '#737373', fontSize: 12 }}>
        You asked us to email you once when this item returned.
      </Text>
    </EmailLayout>
  );
}

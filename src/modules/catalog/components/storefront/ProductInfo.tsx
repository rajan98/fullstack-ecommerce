/** Description, attributes, seller and returns information of a product. */
import { Markdown } from '@/components/shared/Markdown';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { humanize } from '@/lib/utils';
import type { ReactNode } from 'react';
import type { StorefrontProduct } from '../../storefront';

function returnsPolicy(tags: string[]): string | null {
  if (!isEnabled('returns')) return null;
  const { windowDays, allowExchange, nonReturnableTag } = config.featureOptions.returns;
  if (tags.includes(nonReturnableTag)) return "This item can't be returned.";
  return `${windowDays}-day easy returns${allowExchange ? ' & size exchange' : ''}.`;
}

function Section({
  title,
  children,
  open,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="border-b py-3">
      <summary className="cursor-pointer font-medium">{title}</summary>
      <div className="pt-3 text-sm">{children}</div>
    </details>
  );
}

export function ProductInfo({ product }: { product: StorefrontProduct }) {
  const attributes = Object.entries(product.attributes).filter(([key]) => key !== 'care');
  const care = product.attributes.care;
  const returns = returnsPolicy(product.tags);

  return (
    <div className="border-t">
      {(product.description || product.shortDescription) && (
        <Section title="Description" open>
          <Markdown>{product.description ?? product.shortDescription!}</Markdown>
        </Section>
      )}
      {attributes.length > 0 && (
        <Section title="Details">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            {attributes.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-muted-foreground">{humanize(key)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
      {care && (
        <Section title="Care">
          <p>{care}</p>
        </Section>
      )}
      <Section title="Seller and returns">
        <p>Sold by {config.legal.businessName}</p>
        <p>Country of origin: {product.countryOfOrigin}</p>
        {returns && <p>{returns}</p>}
      </Section>
    </div>
  );
}

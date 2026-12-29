'use client';

/**
 * Color × Size stock grid plus per-variant SKU, price, MRP, cost and weight. Stock of saved
 * variants is read-only here: it changes only through inventory adjustments (with history).
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useFormState, useWatch, type UseFormReturn } from 'react-hook-form';
import { AmountInput } from '@/components/shared/forms/AmountInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ProductFormValues, ProductInput } from '../../schemas';
import { buildSku, COLOR, SIZE, variantKey, variantTitle, type VariantDraft } from '../../variants';

type Props = {
  form: UseFormReturn<ProductFormValues, unknown, ProductInput>;
  /** Current stock of saved variants by id (form state may be older). */
  savedStock: Record<string, number>;
};

const toStock = (text: string) => Math.max(0, Math.trunc(Number(text) || 0));
const toWeight = (text: string) => (text === '' ? null : Math.trunc(Number(text)));

/** The value shared by all these variants, or null when they differ. */
function shared(variants: VariantDraft[], field: 'price' | 'compareAtPrice') {
  const first = variants[0]?.[field] ?? null;
  return variants.every((v) => v[field] === first) ? first : null;
}

export function VariantEditor({ form, savedStock }: Props) {
  const { control, getValues, setValue } = form;
  const options = useWatch({ control, name: 'options' });
  const variants = useWatch({ control, name: 'variants' });
  const slug = useWatch({ control, name: 'slug' });
  const { errors, isSubmitted } = useFormState({ control });
  const [bulk, setBulk] = useState<{ price: number | null; compareAtPrice: number | null }>({
    price: null,
    compareAtPrice: null,
  });

  const colors = options.find((o) => o.name === COLOR)?.values.map((v) => v.value) ?? [];
  const sizes = options.find((o) => o.name === SIZE)?.values.map((v) => v.value) ?? [];
  const matrix = colors.length > 0 && sizes.length > 0;

  function update(match: (v: VariantDraft) => boolean, changes: Partial<VariantDraft>) {
    const next = getValues('variants').map((v) => (match(v) ? { ...v, ...changes } : v));
    setValue('variants', next, { shouldDirty: true, shouldValidate: isSubmitted });
  }

  // Keep automatic SKUs of new variants in step with the slug.
  const previousSlug = useRef(slug);
  useEffect(() => {
    const before = previousSlug.current;
    previousSlug.current = slug;
    if (before === slug) return;
    const next = getValues('variants').map((v) =>
      !v.id && v.sku === buildSku(before, v.optionValues)
        ? { ...v, sku: buildSku(slug, v.optionValues) }
        : v,
    );
    setValue('variants', next);
  }, [slug, getValues, setValue]);

  function stockField(variant: VariantDraft, label: string) {
    if (variant.id) {
      const stock = savedStock[variant.id] ?? variant.stock;
      return (
        <Link
          href={`/admin/inventory?variant=${variant.id}`}
          className="underline underline-offset-4"
          aria-label={`${label}: ${stock} in stock. Adjust in inventory`}
        >
          {stock}
        </Link>
      );
    }
    const error = errors.variants?.[variants.indexOf(variant)]?.stock?.message;
    return (
      <>
        <Input
          type="number"
          min={0}
          value={variant.stock}
          onChange={(event) =>
            update((v) => variantKey(v.optionValues) === variantKey(variant.optionValues), {
              stock: toStock(event.target.value),
            })
          }
          aria-label={`Stock for ${label}`}
          aria-invalid={Boolean(error)}
          className="w-20"
        />
        <CellError message={error} />
      </>
    );
  }

  return (
    <div className="space-y-6">
      {variants.length > 1 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="space-y-1 text-sm">
            <span>Price (₹) for all</span>
            <AmountInput
              value={bulk.price}
              onChange={(price) => setBulk((b) => ({ ...b, price }))}
              className="w-32"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>MRP (₹) for all</span>
            <AmountInput
              value={bulk.compareAtPrice}
              onChange={(compareAtPrice) => setBulk((b) => ({ ...b, compareAtPrice }))}
              className="w-32"
            />
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={bulk.price === null && bulk.compareAtPrice === null}
            onClick={() =>
              update(() => true, {
                ...(bulk.price !== null && { price: bulk.price }),
                ...(bulk.compareAtPrice !== null && { compareAtPrice: bulk.compareAtPrice }),
              })
            }
          >
            Apply to all
          </Button>
        </div>
      )}

      {matrix && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Stock by color and size</h3>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Color</TableHead>
                  {sizes.map((size) => (
                    <TableHead key={size}>{size}</TableHead>
                  ))}
                  <TableHead>Price (₹)</TableHead>
                  <TableHead>MRP (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {colors.map((color) => {
                  const row = variants.filter((v) => v.optionValues[COLOR] === color);
                  const ofColor = (v: VariantDraft) => v.optionValues[COLOR] === color;
                  return (
                    <TableRow key={color}>
                      <TableCell className="font-medium">{color}</TableCell>
                      {sizes.map((size) => {
                        const variant = row.find((v) => v.optionValues[SIZE] === size);
                        return (
                          <TableCell key={size}>
                            {variant && stockField(variant, `${color} ${size}`)}
                          </TableCell>
                        );
                      })}
                      {(['price', 'compareAtPrice'] as const).map((field) => (
                        <TableCell key={field}>
                          <AmountInput
                            value={shared(row, field)}
                            onChange={(value) => update(ofColor, { [field]: value })}
                            placeholder="Mixed"
                            aria-label={`${field === 'price' ? 'Price' : 'MRP'} for ${color}`}
                            className="w-24"
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">Variants ({variants.length})</h3>
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Price (₹)</TableHead>
                <TableHead>MRP (₹)</TableHead>
                <TableHead>Cost (₹)</TableHead>
                <TableHead>Weight (g)</TableHead>
                {!matrix && <TableHead>Stock</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {variants.map((variant, i) => {
                const title = variantTitle(variant.optionValues, options);
                const same = (v: VariantDraft) =>
                  variantKey(v.optionValues) === variantKey(variant.optionValues);
                const error = errors.variants?.[i];
                return (
                  <TableRow key={variantKey(variant.optionValues)}>
                    <TableCell className="whitespace-nowrap">{title}</TableCell>
                    <TableCell className="align-top">
                      <Input
                        value={variant.sku}
                        onChange={(event) => update(same, { sku: event.target.value })}
                        aria-label={`SKU for ${title}`}
                        aria-invalid={Boolean(error?.sku)}
                        className="min-w-44 font-mono uppercase"
                      />
                      <CellError message={error?.sku?.message} />
                    </TableCell>
                    {(['price', 'compareAtPrice', 'costPrice'] as const).map((field) => (
                      <TableCell key={field} className="align-top">
                        <AmountInput
                          value={variant[field]}
                          onChange={(value) => update(same, { [field]: value })}
                          aria-label={`${{ price: 'Price', compareAtPrice: 'MRP', costPrice: 'Cost' }[field]} for ${title}`}
                          aria-invalid={Boolean(error?.[field])}
                          className="w-24"
                        />
                        <CellError message={error?.[field]?.message} />
                      </TableCell>
                    ))}
                    <TableCell className="align-top">
                      <Input
                        type="number"
                        min={1}
                        value={variant.weightGrams ?? ''}
                        onChange={(event) =>
                          update(same, { weightGrams: toWeight(event.target.value) })
                        }
                        aria-label={`Weight for ${title}`}
                        className="w-24"
                      />
                      <CellError message={error?.weightGrams?.message} />
                    </TableCell>
                    {!matrix && <TableCell>{stockField(variant, title)}</TableCell>}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <CellError message={errors.variants?.message ?? errors.variants?.root?.message} />
      </div>
    </div>
  );
}

function CellError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs text-destructive">{message}</p> : null;
}

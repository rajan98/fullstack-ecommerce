/** Loads options and renders the product form (new and edit). */
import { notFound } from 'next/navigation';
import { config } from '@/config';
import { orNotFound } from '@/lib/db-helpers';
import { uuidSchema } from '@/lib/validation';
import { requireStaff } from '@/modules/auth/session';
import type { ProductFormValues } from '../../schemas';
import {
  getAttributeSuggestions,
  getCategoryTree,
  getProductForAdmin,
  imageUrl,
  listSizeChartOptions,
  type AdminProduct,
} from '../../service';
import { COLOR, SIZE } from '../../variants';
import { ProductForm } from './ProductForm';

const EMPTY_PRODUCT: ProductFormValues = {
  name: '',
  slug: '',
  productType: '',
  gender: '',
  categoryId: '',
  brand: '',
  shortDescription: '',
  description: '',
  tags: '',
  attributes: {},
  options: [
    { name: COLOR, values: [] },
    { name: SIZE, values: [] },
  ],
  variants: [
    {
      optionValues: {},
      sku: '',
      price: null,
      compareAtPrice: null,
      costPrice: null,
      stock: 0,
      weightGrams: null,
    },
  ],
  images: [],
  taxClass: '',
  hsnCode: '',
  sizeChartId: '',
  countryOfOrigin: config.legal.defaultCountryOfOrigin,
  seoTitle: '',
  seoDescription: '',
  status: 'draft',
  isFeatured: false,
};

function formValues(product: AdminProduct): ProductFormValues {
  const option = (name: typeof COLOR | typeof SIZE) => ({
    name,
    values: product.options.find((o) => o.name === name)?.values ?? [],
  });
  return {
    name: product.name,
    slug: product.slug,
    productType: product.productType,
    gender: product.gender ?? '',
    categoryId: product.categoryId,
    brand: product.brand ?? '',
    shortDescription: product.shortDescription ?? '',
    description: product.description ?? '',
    tags: product.tags.join(', '),
    attributes: product.attributes,
    options: [option(COLOR), option(SIZE)],
    variants: product.variants.map((v) => ({
      id: v.id,
      optionValues: v.optionValues,
      sku: v.sku,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      costPrice: v.costPrice,
      stock: v.stock,
      weightGrams: v.weightGrams,
    })),
    images: product.images.map((i) => ({ key: i.storageKey, color: i.color ?? '', alt: i.alt })),
    taxClass: product.taxClass ?? '',
    hsnCode: product.hsnCode ?? '',
    sizeChartId: product.sizeChartId ?? '',
    countryOfOrigin: product.countryOfOrigin ?? '',
    seoTitle: product.seoTitle ?? '',
    seoDescription: product.seoDescription ?? '',
    status: product.status,
    isFeatured: product.isFeatured,
  };
}

export async function ProductEditor({ id }: { id?: string }) {
  await requireStaff();
  if (id && !uuidSchema.safeParse(id).success) notFound();
  const [product, tree, charts, suggestions] = await Promise.all([
    id ? getProductForAdmin(id).catch(orNotFound) : undefined,
    getCategoryTree(),
    listSizeChartOptions(),
    getAttributeSuggestions(),
  ]);

  return (
    <ProductForm
      // Remount after a save so new variant ids and values come from the server.
      key={product ? `${product.id}-${product.updatedAt.getTime()}` : 'new'}
      id={id}
      version={product?.updatedAt.getTime()}
      savedStock={Object.fromEntries(product?.variants.map((v) => [v.id, v.stock]) ?? [])}
      values={product ? formValues(product) : EMPTY_PRODUCT}
      categories={tree.map((c) => ({
        value: c.id,
        label: `${'— '.repeat(c.depth)}${c.name}`,
        productType: c.productType,
        sizeChartId: c.sizeChartId,
      }))}
      sizeCharts={charts.map((c) => ({ value: c.id, label: c.name }))}
      suggestions={suggestions}
      imageUrls={Object.fromEntries(
        product?.images.map((i) => [i.storageKey, imageUrl(i.storageKey)]) ?? [],
      )}
    />
  );
}

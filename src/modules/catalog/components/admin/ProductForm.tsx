'use client';

/** Create and edit a product: details, photos, variants, tax, fit, SEO and visibility. */
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { useWatch } from 'react-hook-form';
import { FormSection } from '@/components/shared/admin/FormSection';
import { ImageUploader } from '@/components/shared/admin/ImageUploader';
import { FormInput, FormTextarea } from '@/components/shared/forms/FormInput';
import { FormCheckbox, FormSelect } from '@/components/shared/forms/FormSelect';
import { MarkdownField } from '@/components/shared/forms/MarkdownField';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { config } from '@/config';
import { useActionForm } from '@/hooks/useActionForm';
import { useAutoSlug } from '@/hooks/useAutoSlug';
import { humanize } from '@/lib/utils';
import { createProductAction, updateProductAction, uploadImageAction } from '../../actions';
import { productInputSchema, type ProductFormValues } from '../../schemas';
import { COLOR, generateVariants, SIZE, type VariantDraft } from '../../variants';
import { OptionValuesEditor } from './OptionValuesEditor';
import { VariantEditor } from './VariantEditor';

export type CategoryChoice = {
  value: string;
  label: string;
  productType: string | null;
  sizeChartId: string | null;
};

type Props = {
  id?: string;
  /** `updatedAt` of the loaded product (edit only). */
  version?: number;
  /** Current stock of saved variants, fresh from the server on every render. */
  savedStock?: Record<string, number>;
  values: ProductFormValues;
  categories: CategoryChoice[];
  sizeCharts: { value: string; label: string }[];
  /** Known attribute values per product type and attribute. */
  suggestions: Record<string, Record<string, string[]>>;
  imageUrls?: Record<string, string>;
};

const { productTypes, genders, colorSwatches } = config.catalog;
const TYPE_OPTIONS = Object.entries(productTypes).map(([value, t]) => ({ value, label: t.label }));
const COLOR_SUGGESTIONS = Object.entries(colorSwatches).map(([value, swatch]) => ({
  value,
  swatch,
}));

export function ProductForm({
  id,
  version = 0,
  savedStock = {},
  values,
  categories,
  sizeCharts,
  suggestions,
  imageUrls = {},
}: Props) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: productInputSchema,
    defaultValues: values,
    action: (input) =>
      id ? updateProductAction({ ...input, id, version }) : createProductAction(input),
    successMessage: id ? 'Product saved' : 'Product created',
    onSuccess: (data) => {
      if (id) return;
      // Cache Components keeps pages mounted; clear the "new" form for next time.
      form.reset(values);
      router.push(`/admin/products/${(data as { id: string }).id}`);
    },
  });
  const { control, getValues, setValue } = form;
  // Hidden pages stay mounted, so element ids must be unique per form instance.
  const idPrefix = useId();
  useAutoSlug(control, (slug) => setValue('slug', slug), 'name', 'slug', !id);

  const productType = useWatch({ control, name: 'productType' });
  const options = useWatch({ control, name: 'options' });
  const images = useWatch({ control, name: 'images' });
  const type = productTypes[productType];
  const colors = options.find((o) => o.name === COLOR)?.values ?? [];
  const sizes = options.find((o) => o.name === SIZE)?.values ?? [];

  /** Store new option values and rebuild the variants, keeping entered data. */
  function setOptions(next: ProductFormValues['options']) {
    setValue('options', next, { shouldDirty: true });
    const existing: VariantDraft[] = [...values.variants, ...getValues('variants')];
    setValue('variants', generateVariants(next, existing, getValues('slug')), {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
    const names = new Set(next.find((o) => o.name === COLOR)?.values.map((v) => v.value));
    setValue(
      'images',
      getValues('images').map((image) =>
        image.color && !names.has(image.color) ? { ...image, color: '' } : image,
      ),
    );
  }

  const setOption = (name: typeof COLOR | typeof SIZE, list: typeof colors) =>
    setOptions(getValues('options').map((o) => (o.name === name ? { ...o, values: list } : o)));

  function changeType(key: string) {
    const next = productTypes[key];
    if (!next) return;
    setValue(
      'attributes',
      Object.fromEntries(
        Object.entries(getValues('attributes')).filter(([k]) => next.attributes.includes(k)),
      ),
    );
    if (id) return;
    // New products start with the type's full size run; one-size types need no size option.
    setOption(SIZE, next.sizes.length > 1 ? next.sizes.map((value) => ({ value })) : []);
  }

  function chooseCategory(categoryId: string) {
    const category = categories.find((c) => c.value === categoryId);
    if (id || !category) return;
    if (category.sizeChartId) setValue('sizeChartId', category.sizeChartId);
    if (category.productType && category.productType !== getValues('productType')) {
      setValue('productType', category.productType, { shouldValidate: form.formState.isSubmitted });
      changeType(category.productType);
    }
  }

  const taxClass = type ? config.tax.gst.classes[type.taxClass] : undefined;

  return (
    <form onSubmit={submit} className="max-w-5xl space-y-6" noValidate>
      <FormSection title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput control={control} name="name" label="Name" />
          <FormInput control={control} name="slug" label="Slug (URL)" />
          <FormSelect
            control={control}
            name="categoryId"
            label="Category"
            placeholder="Choose a category"
            options={categories}
            onValueChange={chooseCategory}
          />
          <FormSelect
            control={control}
            name="productType"
            label="Product type"
            placeholder="Choose a type"
            options={TYPE_OPTIONS}
            onValueChange={changeType}
          />
          <FormSelect
            control={control}
            name="gender"
            label="For"
            emptyLabel="Not specified"
            options={genders.map((g) => ({ value: g, label: humanize(g) }))}
          />
          <FormInput control={control} name="brand" label="Brand (optional)" />
        </div>
        <FormInput
          control={control}
          name="tags"
          label="Tags"
          description="Comma separated, e.g. summer, new-arrival."
        />
        <FormTextarea
          control={control}
          name="shortDescription"
          label="Short description"
          rows={2}
        />
        <MarkdownField control={control} name="description" label="Description" />
      </FormSection>

      {type && type.attributes.length > 0 && (
        <FormSection title="Attributes">
          <div className="grid gap-4 sm:grid-cols-2">
            {type.attributes.map((key) => (
              <div key={key}>
                <FormInput
                  control={control}
                  name={`attributes.${key}`}
                  label={humanize(key)}
                  list={`${idPrefix}-${key}`}
                />
                <datalist id={`${idPrefix}-${key}`}>
                  {suggestions[productType]?.[key]?.map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
              </div>
            ))}
          </div>
        </FormSection>
      )}

      <FormSection title="Photos" description="The first photo is the main one.">
        <ImageUploader
          value={images}
          onChange={(next) =>
            setValue('images', next, {
              shouldDirty: true,
              shouldValidate: form.formState.isSubmitted,
            })
          }
          upload={uploadImageAction}
          folder="products"
          urls={imageUrls}
          withAlt
          colorOptions={colors.map((c) => ({ value: c.value, label: c.value }))}
          defaultAlt={getValues('name')}
          errors={images.map((_, i) => form.formState.errors.images?.[i]?.alt?.message)}
        />
      </FormSection>

      <FormSection title="Variants" description="Every color and size combination is a variant.">
        <OptionValuesEditor
          label="Colors"
          values={colors}
          suggestions={COLOR_SUGGESTIONS}
          withSwatch
          onChange={(list) => setOption(COLOR, list)}
        />
        <OptionValuesEditor
          label="Sizes"
          values={sizes}
          suggestions={(type?.sizes ?? []).map((value) => ({ value }))}
          onChange={(list) => setOption(SIZE, list)}
        />
        <VariantEditor form={form} savedStock={savedStock} />
      </FormSection>

      {config.tax.mode === 'gst' && (
        <FormSection title="Tax" description="Leave empty to use the product type defaults.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              control={control}
              name="taxClass"
              label="GST class"
              emptyLabel={taxClass ? `Default (${taxClass.label})` : 'Default for type'}
              options={Object.entries(config.tax.gst.classes).map(([value, c]) => ({
                value,
                label: c.label,
              }))}
            />
            <FormInput
              control={control}
              name="hsnCode"
              label="HSN code"
              placeholder={taxClass?.hsn}
              inputMode="numeric"
            />
          </div>
        </FormSection>
      )}

      <FormSection title="Fit and origin">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelect
            control={control}
            name="sizeChartId"
            label="Size chart"
            emptyLabel="No size chart"
            options={sizeCharts}
          />
          <FormInput control={control} name="countryOfOrigin" label="Country of origin" />
        </div>
      </FormSection>

      <FormSection title="Search engines (optional)">
        <FormInput control={control} name="seoTitle" label="Page title" />
        <FormTextarea control={control} name="seoDescription" label="Meta description" />
      </FormSection>

      <FormSection title="Visibility">
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <FormSelect
            control={control}
            name="status"
            label="Status"
            options={[
              { value: 'draft', label: 'Draft (hidden)' },
              { value: 'active', label: 'Active (on sale)' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <FormCheckbox control={control} name="isFeatured" label="Feature on the home page" />
        </div>
      </FormSection>

      <SubmitButton pending={pending}>{id ? 'Save product' : 'Create product'}</SubmitButton>
    </form>
  );
}

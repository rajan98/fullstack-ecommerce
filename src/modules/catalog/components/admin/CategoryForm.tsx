'use client';

import { useRouter } from 'next/navigation';
import { FormSection } from '@/components/shared/admin/FormSection';
import { ImageUploader } from '@/components/shared/admin/ImageUploader';
import { FormInput, FormTextarea } from '@/components/shared/forms/FormInput';
import { FormCheckbox, FormSelect, type SelectOption } from '@/components/shared/forms/FormSelect';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { config } from '@/config';
import { useActionForm } from '@/hooks/useActionForm';
import { useAutoSlug } from '@/hooks/useAutoSlug';
import { createCategoryAction, updateCategoryAction, uploadImageAction } from '../../actions';
import { categoryInputSchema } from '../../schemas';

export type CategoryFormValues = {
  name: string;
  slug: string;
  parentId: string;
  description: string;
  productType: string;
  sizeChartId: string;
  imageKey: string;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
};

export const emptyCategory: CategoryFormValues = {
  name: '',
  slug: '',
  parentId: '',
  description: '',
  productType: '',
  sizeChartId: '',
  imageKey: '',
  isActive: true,
  seoTitle: '',
  seoDescription: '',
};

type Props = {
  id?: string;
  values?: CategoryFormValues;
  parents: SelectOption[];
  sizeCharts: SelectOption[];
  imageUrls?: Record<string, string>;
};

const PRODUCT_TYPES = Object.entries(config.catalog.productTypes).map(([value, type]) => ({
  value,
  label: type.label,
}));

export function CategoryForm({
  id,
  values = emptyCategory,
  parents,
  sizeCharts,
  imageUrls = {},
}: Props) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: categoryInputSchema,
    defaultValues: values,
    action: (input) => (id ? updateCategoryAction({ ...input, id }) : createCategoryAction(input)),
    successMessage: id ? 'Category saved' : 'Category created',
    onSuccess: () => {
      // Cache Components keeps pages mounted; clear the "new" form for next time.
      if (!id) form.reset(values);
      router.push('/admin/categories');
    },
  });
  useAutoSlug(form.control, (slug) => form.setValue('slug', slug), 'name', 'slug', !id);
  const imageKey = form.watch('imageKey');

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6" noValidate>
      <FormSection title="Category">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput control={form.control} name="name" label="Name" />
          <FormInput control={form.control} name="slug" label="Slug (URL)" />
          <FormSelect
            control={form.control}
            name="parentId"
            label="Parent category"
            options={parents}
            emptyLabel="None (top level)"
          />
          <FormCheckbox control={form.control} name="isActive" label="Visible in the store" />
        </div>
        <FormTextarea control={form.control} name="description" label="Description (optional)" />
      </FormSection>

      <FormSection title="Defaults for new products">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelect
            control={form.control}
            name="productType"
            label="Product type"
            options={PRODUCT_TYPES}
            emptyLabel="No default"
          />
          <FormSelect
            control={form.control}
            name="sizeChartId"
            label="Size chart"
            options={sizeCharts}
            emptyLabel="No size chart"
          />
        </div>
      </FormSection>

      <FormSection title="Image">
        <ImageUploader
          value={imageKey ? [{ key: imageKey, alt: form.getValues('name'), color: '' }] : []}
          onChange={(images) => form.setValue('imageKey', images[0]?.key ?? '')}
          upload={uploadImageAction}
          folder="categories"
          urls={imageUrls}
          max={1}
        />
      </FormSection>

      <FormSection title="Search engines (optional)">
        <FormInput control={form.control} name="seoTitle" label="Page title" />
        <FormTextarea control={form.control} name="seoDescription" label="Meta description" />
      </FormSection>

      <SubmitButton pending={pending}>{id ? 'Save category' : 'Create category'}</SubmitButton>
    </form>
  );
}

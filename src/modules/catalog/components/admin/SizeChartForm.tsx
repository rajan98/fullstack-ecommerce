'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormSection } from '@/components/shared/admin/FormSection';
import { ImageUploader } from '@/components/shared/admin/ImageUploader';
import { FormInput, FormTextarea } from '@/components/shared/forms/FormInput';
import { FormSelect } from '@/components/shared/forms/FormSelect';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { useActionForm } from '@/hooks/useActionForm';
import {
  createSizeChartAction,
  deleteSizeChartAction,
  updateSizeChartAction,
  uploadImageAction,
} from '../../actions';
import { sizeChartInputSchema } from '../../schemas';
import { SizeChartEditor } from './SizeChartEditor';

export type SizeChartFormValues = {
  name: string;
  productType: string;
  unit: 'in' | 'cm';
  columns: string[];
  rows: string[][];
  imageKey: string;
  notes: string;
};

const PRODUCT_TYPES = Object.entries(config.catalog.productTypes).map(([value, type]) => ({
  value,
  label: type.label,
}));

const sizeRows = (productType: string, width: number) =>
  (config.catalog.productTypes[productType]?.sizes ?? []).map((size) => [
    size,
    ...Array<string>(width - 1).fill(''),
  ]);

function emptyChart(): SizeChartFormValues {
  const productType = Object.keys(config.catalog.productTypes)[0]!;
  return {
    name: '',
    productType,
    unit: 'in',
    columns: ['Size', 'Chest'],
    rows: sizeRows(productType, 2),
    imageKey: '',
    notes: '',
  };
}

type Props = { id?: string; values?: SizeChartFormValues; imageUrls?: Record<string, string> };

export function SizeChartForm({ id, values, imageUrls = {} }: Props) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: sizeChartInputSchema,
    defaultValues: values ?? emptyChart(),
    action: (input) =>
      id ? updateSizeChartAction({ ...input, id }) : createSizeChartAction(input),
    successMessage: id ? 'Size chart saved' : 'Size chart created',
    onSuccess: () => {
      if (!id) form.reset(emptyChart());
      router.push('/admin/size-charts');
    },
  });
  const imageKey = form.watch('imageKey');
  const productType = form.watch('productType');

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6" noValidate>
      <FormSection title="Size chart">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormInput control={form.control} name="name" label="Name" />
          <FormSelect
            control={form.control}
            name="productType"
            label="Product type"
            options={PRODUCT_TYPES}
          />
          <FormSelect
            control={form.control}
            name="unit"
            label="Unit"
            options={[
              { value: 'in', label: 'Inches' },
              { value: 'cm', label: 'Centimetres' },
            ]}
          />
        </div>
      </FormSection>

      <FormSection title="Sizes" description="The first column is the size shown on products.">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            form.setValue('rows', sizeRows(productType, form.getValues('columns').length))
          }
        >
          Fill sizes for {config.catalog.productTypes[productType]?.label}
        </Button>
        <SizeChartEditor control={form.control} />
      </FormSection>

      <FormSection title="How to measure (optional)">
        <ImageUploader
          value={imageKey ? [{ key: imageKey, alt: 'How to measure', color: '' }] : []}
          onChange={(images) => form.setValue('imageKey', images[0]?.key ?? '')}
          upload={uploadImageAction}
          folder="size-charts"
          urls={imageUrls}
          max={1}
        />
        <FormTextarea control={form.control} name="notes" label="Notes" />
      </FormSection>

      <div className="flex justify-between gap-4">
        <SubmitButton pending={pending}>
          {id ? 'Save size chart' : 'Create size chart'}
        </SubmitButton>
        {id && (
          <ConfirmDialog
            title="Delete this size chart?"
            description="Charts used by products or categories can't be deleted."
            trigger={
              <Button type="button" variant="destructive">
                Delete
              </Button>
            }
            onConfirm={async () => {
              const result = await deleteSizeChartAction({ id });
              if (!result.ok) {
                toast.error(result.error);
                return false;
              }
              toast.success('Size chart deleted');
              router.push('/admin/size-charts');
            }}
          />
        )}
      </div>
    </form>
  );
}

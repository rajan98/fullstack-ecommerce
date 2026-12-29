'use client';

import { useRouter } from 'next/navigation';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { FormSection } from '@/components/shared/admin/FormSection';
import { ImageUploader } from '@/components/shared/admin/ImageUploader';
import { FormInput } from '@/components/shared/forms/FormInput';
import { FormCheckbox } from '@/components/shared/forms/FormSelect';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import { useActionForm } from '@/hooks/useActionForm';
import {
  createBannerAction,
  deleteBannerAction,
  updateBannerAction,
  uploadBannerImageAction,
} from '../../actions';
import { bannerSchema, type BannerFormValues } from '../../schemas';

const emptyBanner: BannerFormValues = {
  title: '',
  subtitle: '',
  imageKey: '',
  ctaLabel: '',
  ctaHref: '',
  isActive: true,
  startsOn: '',
  endsOn: '',
};

type Props = { id?: string; values?: BannerFormValues; imageUrls?: Record<string, string> };

export function BannerForm({ id, values = emptyBanner, imageUrls = {} }: Props) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: bannerSchema,
    defaultValues: values,
    action: (input) => (id ? updateBannerAction({ ...input, id }) : createBannerAction(input)),
    successMessage: id ? 'Banner saved' : 'Banner created',
    onSuccess: () => {
      if (!id) form.reset(emptyBanner);
      router.push('/admin/banners');
    },
  });
  const imageKey = form.watch('imageKey');
  const imageError = form.formState.errors.imageKey?.message;

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={submit} className="space-y-6" noValidate>
        <FormSection title="Image" description="Wide photos work best, e.g. 2000 × 750.">
          <ImageUploader
            value={imageKey ? [{ key: imageKey, alt: form.getValues('title'), color: '' }] : []}
            onChange={(images) =>
              form.setValue('imageKey', images[0]?.key ?? '', {
                shouldValidate: form.formState.isSubmitted,
              })
            }
            upload={uploadBannerImageAction}
            folder="banners"
            urls={imageUrls}
            max={1}
          />
          {imageError && (
            <p role="alert" className="text-sm text-destructive">
              {imageError}
            </p>
          )}
        </FormSection>

        <FormSection title="Text">
          <FormInput control={form.control} name="title" label="Title" />
          <FormInput control={form.control} name="subtitle" label="Subtitle (optional)" />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput control={form.control} name="ctaLabel" label="Button text (optional)" />
            <FormInput
              control={form.control}
              name="ctaHref"
              label="Button link"
              placeholder="/categories/men"
            />
          </div>
        </FormSection>

        <FormSection title="Schedule">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput control={form.control} name="startsOn" label="First day" type="date" />
            <FormInput control={form.control} name="endsOn" label="Last day" type="date" />
          </div>
          <FormCheckbox control={form.control} name="isActive" label="Show on the home page" />
        </FormSection>

        <SubmitButton pending={pending}>{id ? 'Save banner' : 'Create banner'}</SubmitButton>
      </form>

      {id && (
        <ActionDialog
          trigger={<Button variant="outline">Delete banner</Button>}
          title="Delete this banner?"
          action={async (input) => {
            const result = await deleteBannerAction(input);
            if (result.ok) router.push('/admin/banners');
            return result;
          }}
          values={{ id }}
          submitLabel="Delete"
          successMessage="Banner deleted"
          destructive
        >
          {null}
        </ActionDialog>
      )}
    </div>
  );
}

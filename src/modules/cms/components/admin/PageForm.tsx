'use client';

import { useRouter } from 'next/navigation';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { FormSection } from '@/components/shared/admin/FormSection';
import { FormInput, FormTextarea } from '@/components/shared/forms/FormInput';
import { FormCheckbox } from '@/components/shared/forms/FormSelect';
import { MarkdownField } from '@/components/shared/forms/MarkdownField';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import { useActionForm } from '@/hooks/useActionForm';
import { useAutoSlug } from '@/hooks/useAutoSlug';
import { createPageAction, deletePageAction, updatePageAction } from '../../actions';
import { pageSchema, type PageData } from '../../schemas';

const emptyPage: PageData = {
  title: '',
  slug: '',
  body: '',
  isPublished: false,
  showInFooter: false,
  seoTitle: '',
  seoDescription: '',
};

export function PageForm({ id, values = emptyPage }: { id?: string; values?: PageData }) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: pageSchema,
    defaultValues: values,
    action: (input) => (id ? updatePageAction({ ...input, id }) : createPageAction(input)),
    successMessage: id ? 'Page saved' : 'Page created',
    onSuccess: () => {
      if (!id) form.reset(emptyPage);
      router.push('/admin/pages');
    },
  });
  useAutoSlug(form.control, (slug) => form.setValue('slug', slug), 'title', 'slug', !id);

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={submit} className="space-y-6" noValidate>
        <FormSection title="Page">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput control={form.control} name="title" label="Title" />
            <FormInput
              control={form.control}
              name="slug"
              label="Address (slug)"
              description="Shown at /pages/…"
            />
          </div>
          <MarkdownField control={form.control} name="body" label="Text" rows={20} />
          <FormCheckbox control={form.control} name="isPublished" label="Published" />
          <FormCheckbox control={form.control} name="showInFooter" label="Link in the footer" />
        </FormSection>

        <FormSection title="Search engines (optional)">
          <FormInput control={form.control} name="seoTitle" label="Page title" />
          <FormTextarea control={form.control} name="seoDescription" label="Meta description" />
        </FormSection>

        <SubmitButton pending={pending}>{id ? 'Save page' : 'Create page'}</SubmitButton>
      </form>

      {id && (
        <ActionDialog
          trigger={<Button variant="outline">Delete page</Button>}
          title="Delete this page?"
          description="Links to it will stop working. Unpublish it instead to keep the text."
          action={async (input) => {
            const result = await deletePageAction(input);
            if (result.ok) router.push('/admin/pages');
            return result;
          }}
          values={{ id }}
          submitLabel="Delete"
          successMessage="Page deleted"
          destructive
        >
          {null}
        </ActionDialog>
      )}
    </div>
  );
}

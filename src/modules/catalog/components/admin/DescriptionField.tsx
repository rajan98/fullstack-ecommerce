'use client';

/** Markdown textarea with a preview tab. */
import { useWatch, type Control } from 'react-hook-form';
import { Markdown } from '@/components/shared/Markdown';
import { FormTextarea } from '@/components/shared/forms/FormInput';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ProductFormValues, ProductInput } from '../../schemas';

export function DescriptionField({
  control,
}: {
  control: Control<ProductFormValues, unknown, ProductInput>;
}) {
  const description = useWatch({ control, name: 'description' });
  return (
    <Tabs defaultValue="write">
      <TabsList>
        <TabsTrigger value="write">Write</TabsTrigger>
        <TabsTrigger value="preview">Preview</TabsTrigger>
      </TabsList>
      <TabsContent value="write">
        <FormTextarea
          control={control}
          name="description"
          label="Description"
          description="Markdown: **bold**, - lists, ## headings."
          rows={8}
        />
      </TabsContent>
      <TabsContent value="preview" className="min-h-40 rounded-lg border p-3">
        {description ? (
          <Markdown>{description}</Markdown>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing to preview.</p>
        )}
      </TabsContent>
    </Tabs>
  );
}

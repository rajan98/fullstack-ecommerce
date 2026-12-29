'use client';

/** Markdown textarea with a preview tab. Usage: <MarkdownField control={form.control} name="body" label="Text" /> */
import { useWatch, type Control, type FieldValues } from 'react-hook-form';
import { Markdown } from '@/components/shared/Markdown';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { BaseFieldProps } from './FormField';
import { FormTextarea } from './FormInput';

export function MarkdownField<T extends FieldValues>({
  control,
  name,
  label,
  rows = 8,
}: BaseFieldProps<T> & { rows?: number }) {
  const value = useWatch({ control: control as Control<T>, name }) as string;
  return (
    <Tabs defaultValue="write">
      <TabsList>
        <TabsTrigger value="write">Write</TabsTrigger>
        <TabsTrigger value="preview">Preview</TabsTrigger>
      </TabsList>
      <TabsContent value="write">
        <FormTextarea
          control={control}
          name={name}
          label={label}
          description="Markdown: **bold**, - lists, ## headings."
          rows={rows}
        />
      </TabsContent>
      <TabsContent value="preview" className="min-h-40 rounded-lg border p-3">
        {value ? (
          <Markdown>{value}</Markdown>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing to preview.</p>
        )}
      </TabsContent>
    </Tabs>
  );
}

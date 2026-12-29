/** Labelled native controls for ActionDialog forms (the value is read from FormData). */
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

function Labelled({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
    </div>
  );
}

export function DialogInput({ label, ...props }: ComponentProps<typeof Input> & { label: string }) {
  return <Labelled label={label}>{(id) => <Input id={id} {...props} />}</Labelled>;
}

export function DialogSelect({
  label,
  options,
  ...props
}: ComponentProps<'select'> & { label: string; options: { value: string; label: string }[] }) {
  return (
    <Labelled label={label}>
      {(id) => (
        <select
          id={id}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Labelled>
  );
}

export function DialogTextarea({
  label,
  ...props
}: ComponentProps<typeof Textarea> & { label: string }) {
  return <Labelled label={label}>{(id) => <Textarea id={id} rows={3} {...props} />}</Labelled>;
}

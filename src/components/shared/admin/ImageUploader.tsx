'use client';

/**
 * Upload, reorder (drag or arrows), describe and remove images. The form stores keys only;
 * `upload` is a server action that returns the key and a preview URL.
 */
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { SelectOption } from '@/components/shared/forms/FormSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ActionResult } from '@/core/types';
import { cn } from '@/lib/utils';
import { MAX_IMAGE_BYTES } from '@/lib/validation';

export type UploaderImage = { key: string; alt: string; color: string };

type Props = {
  value: UploaderImage[];
  onChange: (images: UploaderImage[]) => void;
  upload: (data: FormData) => Promise<ActionResult<{ key: string; url: string }>>;
  folder: 'products' | 'categories' | 'size-charts' | 'banners';
  /** Preview URLs of already saved images, by key. */
  urls: Record<string, string>;
  max?: number;
  /** Show alt text inputs (required for product photos). */
  withAlt?: boolean;
  colorOptions?: SelectOption[];
  defaultAlt?: string;
  errors?: (string | undefined)[];
};

export function ImageUploader({
  value,
  onChange,
  upload,
  folder,
  urls,
  max = 30,
  withAlt = false,
  colorOptions = [],
  defaultAlt = '',
  errors = [],
}: Props) {
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(0);
  const [dragged, setDragged] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // Uploads finish one by one, so later ones must see earlier results.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  async function addFile(file: File) {
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(`${file.name}: images must be 5 MB or smaller`);
      return;
    }
    const data = new FormData();
    data.set('file', file);
    data.set('folder', folder);
    const result = await upload(data);
    if (!result.ok) {
      toast.error(`${file.name}: ${result.error}`);
      return;
    }
    setUploaded((current) => ({ ...current, [result.data.key]: result.data.url }));
    const image = { key: result.data.key, alt: defaultAlt, color: '' };
    latest.current = max === 1 ? [image] : [...latest.current, image];
    onChange(latest.current);
  }

  async function addFiles(files: FileList) {
    const room = max === 1 ? 1 : max - value.length;
    const selected = [...files].slice(0, room);
    setPending(selected.length);
    for (const file of selected) {
      try {
        await addFile(file);
      } catch {
        // Network failures and server action limits throw instead of returning a result.
        toast.error(`${file.name}: upload failed, try again`);
      } finally {
        setPending((count) => count - 1);
      }
    }
    if (input.current) input.current.value = '';
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }

  const update = (index: number, changes: Partial<UploaderImage>) =>
    onChange(value.map((image, i) => (i === index ? { ...image, ...changes } : image)));

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {value.map((image, index) => (
            <li
              key={image.key}
              draggable={max > 1}
              onDragStart={() => setDragged(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragged !== null) move(dragged, index);
                setDragged(null);
              }}
              className={cn('space-y-2 rounded-lg border p-2', dragged === index && 'opacity-50')}
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-muted">
                <Image
                  src={uploaded[image.key] ?? urls[image.key] ?? ''}
                  alt={image.alt}
                  fill
                  sizes="240px"
                  className="object-cover"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  aria-label="Remove image"
                  className="absolute top-1 right-1"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                >
                  <X />
                </Button>
              </div>
              {withAlt && (
                <div>
                  <Input
                    value={image.alt}
                    onChange={(event) => update(index, { alt: event.target.value })}
                    placeholder="Describe the photo"
                    aria-label={`Alt text for image ${index + 1}`}
                    aria-invalid={Boolean(errors[index])}
                  />
                  {errors[index] && <p className="text-xs text-destructive">{errors[index]}</p>}
                </div>
              )}
              {colorOptions.length > 0 && (
                <select
                  value={image.color}
                  onChange={(event) => update(index, { color: event.target.value })}
                  aria-label={`Color for image ${index + 1}`}
                  className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm"
                >
                  <option value="">All colors</option>
                  {colorOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              )}
              {max > 1 && (
                <div className="flex justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move earlier"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowLeft />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move later"
                    disabled={index === value.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowRight />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple={max > 1}
        className="sr-only"
        aria-label="Choose images"
        onChange={(event) => event.target.files && addFiles(event.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        disabled={pending > 0 || (max > 1 && value.length >= max)}
        onClick={() => input.current?.click()}
      >
        {pending > 0 ? <Loader2 className="animate-spin" /> : <ImagePlus />}
        {max === 1 && value.length ? 'Replace image' : 'Add image'}
      </Button>
      <p className="text-xs text-muted-foreground">JPEG, PNG, WebP or AVIF, up to 5 MB.</p>
    </div>
  );
}

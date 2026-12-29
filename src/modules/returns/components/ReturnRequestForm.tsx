'use client';

/** Ask to return or exchange delivered items, with up to 3 photos. */
import { X } from 'lucide-react';
import Image from 'next/image';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { safely } from '@/lib/safely';
import { MAX_IMAGE_BYTES } from '@/lib/validation';
import { createReturnAction, uploadReturnPhotoAction } from '../actions';
import { MAX_RETURN_PHOTOS } from '../schemas';
import type { ReturnOption } from '../service';
import type { RequestType } from '../state';

type Item = ReturnOption & { imageUrl: string | null };
type Choice = { quantity: number; exchangeVariantId: string };

const select =
  'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm disabled:opacity-50';

export function ReturnRequestForm({
  orderNumber,
  items,
  reasons,
  allowExchange,
}: {
  orderNumber: string;
  items: Item[];
  reasons: string[];
  allowExchange: boolean;
}) {
  const canExchange = allowExchange && items.some((item) => item.exchanges.length > 0);
  const [type, setType] = useState<RequestType>(canExchange ? 'exchange' : 'return');
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [photos, setPhotos] = useState<{ key: string; preview: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();

  const choice = (id: string): Choice => choices[id] ?? { quantity: 0, exchangeVariantId: '' };
  const update = (id: string, changes: Partial<Choice>) =>
    setChoices((all) => ({ ...all, [id]: { ...choice(id), ...changes } }));

  async function upload(files: FileList | null) {
    if (!files) return;
    setUploading(true);
    for (const file of [...files].slice(0, MAX_RETURN_PHOTOS - photos.length)) {
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name} is larger than 5 MB`);
        continue;
      }
      const data = new FormData();
      data.set('file', file);
      data.set('orderNumber', orderNumber);
      const result = await safely(uploadReturnPhotoAction(data));
      if (!result.ok) {
        toast.error(result.error);
        continue;
      }
      setPhotos((all) => [...all, { key: result.data.key, preview: URL.createObjectURL(file) }]);
    }
    setUploading(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selected = items.flatMap((item) => {
      const { quantity, exchangeVariantId } = choice(item.orderItemId);
      if (quantity === 0) return [];
      return [
        {
          orderItemId: item.orderItemId,
          quantity,
          exchangeVariantId: type === 'exchange' ? exchangeVariantId || undefined : undefined,
        },
      ];
    });
    start(async () => {
      // Redirects to the order on success.
      const result = await safely(
        createReturnAction({
          orderNumber,
          type,
          items: selected,
          reason: form.get('reason'),
          comment: form.get('comment'),
          imageKeys: photos.map((p) => p.key),
        }),
      );
      if (!result.ok) {
        toast.error(Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {canExchange && (
        <RadioGroup
          value={type}
          onValueChange={(value) => setType(value as RequestType)}
          aria-label="What would you like?"
          className="flex gap-6"
        >
          <Label className="flex items-center gap-2">
            <RadioGroupItem value="exchange" /> Exchange
          </Label>
          <Label className="flex items-center gap-2">
            <RadioGroupItem value="return" /> Return for a refund
          </Label>
        </RadioGroup>
      )}

      <ul className="divide-y rounded-lg border">
        {items.map((item) => {
          const { quantity, exchangeVariantId } = choice(item.orderItemId);
          const exchangeable = type === 'return' || item.exchanges.length > 0;
          return (
            <li key={item.orderItemId} className="flex flex-wrap items-center gap-3 p-3">
              <div className="relative h-16 w-12 overflow-hidden rounded bg-muted">
                {item.imageUrl && (
                  <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" />
                )}
              </div>
              <p className="min-w-40 flex-1 text-sm">
                <span className="font-medium">{item.name}</span>
                <span className="block text-muted-foreground">{item.details}</span>
                {!exchangeable && (
                  <span className="block text-muted-foreground">No other size in stock</span>
                )}
              </p>
              <label className="w-20 text-xs">
                Quantity
                <select
                  className={select}
                  value={quantity}
                  disabled={!exchangeable}
                  onChange={(e) => update(item.orderItemId, { quantity: Number(e.target.value) })}
                >
                  {Array.from({ length: item.remaining + 1 }, (_, n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {type === 'exchange' && item.exchanges.length > 0 && (
                <label className="w-40 text-xs">
                  Replace with
                  <select
                    className={select}
                    value={exchangeVariantId}
                    disabled={quantity === 0}
                    required={quantity > 0}
                    onChange={(e) =>
                      update(item.orderItemId, { exchangeVariantId: e.target.value })
                    }
                  >
                    <option value="">Choose…</option>
                    {item.exchanges.map((e) => (
                      <option key={e.variantId} value={e.variantId}>
                        {e.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </li>
          );
        })}
      </ul>

      <div className="space-y-1.5">
        <Label htmlFor="reason">Reason</Label>
        <select id="reason" name="reason" required className={select} defaultValue="">
          <option value="" disabled>
            Choose a reason
          </option>
          {reasons.map((reason) => (
            <option key={reason}>{reason}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="comment">Comment (optional)</Label>
        <Textarea id="comment" name="comment" rows={3} maxLength={500} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="photos">Photos (up to {MAX_RETURN_PHOTOS}, helpful for damage)</Label>
        <Input
          id="photos"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          disabled={uploading || photos.length >= MAX_RETURN_PHOTOS}
          onChange={(e) => {
            void upload(e.target.files);
            e.target.value = '';
          }}
        />
        {uploading && <p className="text-sm text-muted-foreground">Uploading…</p>}
        <ul className="flex gap-2">
          {photos.map((photo, i) => (
            <li key={photo.key} className="relative">
              {/* Local preview of a file the buyer just picked. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.preview}
                alt={`Photo ${i + 1}`}
                className="size-20 rounded object-cover"
              />
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute -top-2 -right-2 size-6"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => setPhotos((all) => all.filter((p) => p.key !== photo.key))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <SubmitButton
        pending={pending}
        disabled={pending || uploading || items.every((i) => choice(i.orderItemId).quantity === 0)}
      >
        Send request
      </SubmitButton>
    </form>
  );
}

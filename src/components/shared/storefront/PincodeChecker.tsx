'use client';

/** "Deliver to my PIN?" check; the last PIN is remembered in this browser. */
import { Truck } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { DeliveryEstimate } from '@/core/types';
import { pincodeSchema } from '@/lib/india/validators';

const STORAGE_KEY = 'delivery-pincode';
type Result = DeliveryEstimate | { error: string };

async function lookup(pincode: string): Promise<Result> {
  try {
    const response = await fetch(`/api/shipping/serviceability?pincode=${pincode}`);
    return (await response.json()) as Result;
  } catch {
    return { error: 'Could not check delivery, please try again' };
  }
}

const subscribe = () => () => {};

export function PincodeChecker() {
  const saved = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORAGE_KEY) ?? '',
    () => '',
  );
  const [typed, setTyped] = useState<string>();
  const [result, setResult] = useState<Result>();
  const [pending, setPending] = useState(false);
  const pincode = typed ?? saved;

  // Check the remembered PIN when the page opens.
  useEffect(() => {
    if (saved) void lookup(saved).then(setResult);
  }, [saved]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = pincodeSchema.safeParse(pincode);
    if (!parsed.success) {
      setResult({ error: parsed.error.issues[0]!.message });
      return;
    }
    setPending(true);
    const next = await lookup(parsed.data);
    setResult(next);
    setPending(false);
    if (!('error' in next)) localStorage.setItem(STORAGE_KEY, parsed.data);
  }

  return (
    <div className="space-y-2">
      <form onSubmit={submit} className="flex max-w-sm gap-2" noValidate>
        <Input
          value={pincode}
          onChange={(event) => setTyped(event.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="PIN code"
          aria-label="Delivery PIN code"
        />
        <Button type="submit" variant="outline" disabled={pending}>
          <Truck /> Check
        </Button>
      </form>
      <p role="status" className="text-sm">
        {result && 'error' in result && <span className="text-destructive">{result.error}</span>}
        {result && 'serviceable' in result && (
          <>
            {result.serviceable
              ? [result.etaText ?? 'We deliver here', result.codAvailable && 'Cash on delivery']
                  .filter(Boolean)
                  .join(' · ')
              : "Sorry, we don't deliver to this PIN code yet."}
          </>
        )}
      </p>
    </div>
  );
}

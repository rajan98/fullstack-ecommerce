'use client';

/** Change URL query parameters (filters, sort) with an optimistic copy while the page loads. */
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';

export function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useSearchParams().toString();
  const [optimistic, setOptimistic] = useOptimistic(current);
  const [pending, startTransition] = useTransition();

  /** Set (or with null, remove) parameters; the page number goes back to 1. */
  function setParams(updates: Record<string, string | string[] | null>) {
    const next = new URLSearchParams(optimistic);
    next.delete('page');
    for (const [key, value] of Object.entries(updates)) {
      next.delete(key);
      for (const item of [value ?? []].flat()) if (item) next.append(key, item);
    }
    startTransition(() => {
      setOptimistic(next.toString());
      router.push(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    });
  }

  return { params: new URLSearchParams(optimistic), setParams, pending };
}

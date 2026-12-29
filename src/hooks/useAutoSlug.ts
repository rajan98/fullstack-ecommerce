'use client';

/**
 * Keep a slug field in step with a name until someone edits the slug. Disable it for saved
 * records so renaming never changes their URL.
 */
import { useEffect, useRef } from 'react';
import { useWatch, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { slugify } from '@/lib/utils';

export function useAutoSlug<T extends FieldValues>(
  control: Control<T, unknown, unknown>,
  setSlug: (slug: string) => void,
  nameField: FieldPath<T>,
  slugField: FieldPath<T>,
  enabled: boolean,
) {
  const name = String(useWatch({ control: control as Control<T>, name: nameField }) ?? '');
  const slug = String(useWatch({ control: control as Control<T>, name: slugField }) ?? '');
  const previous = useRef(name);

  useEffect(() => {
    const generated = slugify(previous.current).slice(0, 80);
    previous.current = name;
    if (enabled && (slug === '' || slug === generated)) {
      const next = slugify(name).slice(0, 80);
      if (next !== slug) setSlug(next);
    }
    // Only react to name changes; the slug is read, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);
}

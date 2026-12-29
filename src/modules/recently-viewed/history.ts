/** The products this browser looked at, newest first (localStorage; nothing is stored server-side). */
import { uuidSchema } from '@/lib/validation';

const KEY = 'recently-viewed';
export const MAX_RECENT = 12;

export const addRecent = (ids: string[], id: string) =>
  [id, ...ids.filter((other) => other !== id)].slice(0, MAX_RECENT);

export function parseRecent(stored: string | null): string[] {
  try {
    const value: unknown = JSON.parse(stored ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((id) => uuidSchema.safeParse(id).success).slice(0, MAX_RECENT) as string[];
  } catch {
    return [];
  }
}

export const readRecent = () => parseRecent(window.localStorage.getItem(KEY));

export function rememberProduct(id: string) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(addRecent(readRecent(), id)));
  } catch {
    // Storage can be full or blocked; the strip is optional.
  }
}

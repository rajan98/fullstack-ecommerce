/** Redirect targets after sign-in. Usage: redirect(safeNextPath(searchParams.next)) */

const BASE = 'http://internal.invalid';

/** Return the path only if it stays on this site; otherwise the fallback (no open redirects). */
export function safeNextPath(input: unknown, fallback = '/account'): string {
  if (typeof input !== 'string' || !input.startsWith('/')) return fallback;
  // URL parsing treats "//host", "/\host" and embedded tabs as other origins.
  const url = new URL(input, BASE);
  // "/.//host" keeps our origin but normalises to "//host", which browsers treat as another site.
  if (url.origin !== BASE || url.pathname.startsWith('//')) return fallback;
  return url.pathname + url.search + url.hash;
}

/** Sign-in URL that returns the visitor to `next` afterwards. */
export function signInPath(next?: string | null): string {
  return next ? `/sign-in?next=${encodeURIComponent(safeNextPath(next))}` : '/sign-in';
}

/** The caller's IP from X-Forwarded-For, as added by the trusted proxy (not the client). */
export function clientIp(headers: Headers, trustedHops = 1): string | null {
  const chain = headers
    .get('x-forwarded-for')
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!chain?.length) return null;
  // Entries to the left of the proxies' own are whatever the client sent.
  return chain[Math.max(chain.length - trustedHops, 0)] ?? null;
}

/** Internal header carrying the result to Better Auth, which only reads single-value headers. */
export const CLIENT_IP_HEADER = 'x-client-ip';

/** The request with CLIENT_IP_HEADER set by us, replacing anything the caller sent. */
export function withClientIp(request: Request, trustedHops = 1): Request {
  const headers = new Headers(request.headers);
  const ip = clientIp(headers, trustedHops);
  if (ip) headers.set(CLIENT_IP_HEADER, ip);
  else headers.delete(CLIENT_IP_HEADER);
  return new Request(request, { headers });
}

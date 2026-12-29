/**
 * Optimistic redirect for signed-out visitors (cookie presence only). Real checks happen in
 * pages, layouts and defineAction.
 */
import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';
import { signInPath } from '@/modules/auth/next-path';

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname + request.nextUrl.search;
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL(signInPath(path), request.url));
  }
  const headers = new Headers(request.headers);
  headers.set('x-pathname', path); // used by requireUser() for the ?next= parameter
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ['/account/:path*', '/admin/:path*'] };

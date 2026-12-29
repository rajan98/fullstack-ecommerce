/** Landing page after the verification link: success, or an error with a way to resend. */
import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AuthCard, AuthSuspense } from '@/modules/auth/components/AuthCard';
import { EmailLinkForm } from '@/modules/auth/components/EmailLinkForm';
import { safeNextPath } from '@/modules/auth/next-path';
import { getSession } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Verify email' };

export default function VerifyEmailPage({ searchParams }: PageProps<'/verify-email'>) {
  return (
    <AuthSuspense>
      <VerifyEmail searchParams={searchParams} />
    </AuthSuspense>
  );
}

async function VerifyEmail({ searchParams }: Pick<PageProps<'/verify-email'>, 'searchParams'>) {
  const params = await searchParams;
  const next = safeNextPath(params.next);

  if (params.error) {
    return (
      <AuthCard
        title="That link didn’t work"
        description="It may have expired. We can send a new one."
      >
        <EmailLinkForm purpose="verify-email" next={next} />
      </AuthCard>
    );
  }

  const session = await getSession();
  const signedIn = session?.user.emailVerified;
  // The link verifies the address without signing in (see lib/auth.ts).
  const verified = params.verified !== undefined;
  const signInHref = `/sign-in?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title={signedIn || verified ? 'Email verified' : 'Check your inbox'}
      description={
        signedIn
          ? 'Your account is ready.'
          : verified
            ? 'Sign in with your password to continue. Didn’t set one? Use “Forgot password”.'
            : 'Open the link we emailed you, then sign in to continue.'
      }
    >
      <Button asChild className="w-full">
        <Link href={signedIn ? next : signInHref}>{signedIn ? 'Continue' : 'Sign in'}</Link>
      </Button>
    </AuthCard>
  );
}

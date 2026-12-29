/** Landing page of the reset link: /reset-password?token=… (or ?error=INVALID_TOKEN). */
import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard, AuthSuspense } from '@/modules/auth/components/AuthCard';
import { ResetPasswordForm } from '@/modules/auth/components/ResetPasswordForm';

export const metadata: Metadata = { title: 'Reset password' };

export default function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  return (
    <AuthSuspense>
      <ResetPassword searchParams={searchParams} />
    </AuthSuspense>
  );
}

async function ResetPassword({ searchParams }: Pick<PageProps<'/reset-password'>, 'searchParams'>) {
  const { token, error } = await searchParams;

  if (error || typeof token !== 'string') {
    return (
      <AuthCard title="This link has expired" description="Reset links work once, for 1 hour.">
        <Link href="/forgot-password" className="underline">
          Request a new link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password">
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}

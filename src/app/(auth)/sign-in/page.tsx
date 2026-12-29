import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthCard, AuthSuspense } from '@/modules/auth/components/AuthCard';
import { GoogleButton } from '@/modules/auth/components/GoogleButton';
import { SignInForm } from '@/modules/auth/components/SignInForm';
import { safeNextPath } from '@/modules/auth/next-path';
import { getSession } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  return (
    <AuthSuspense>
      <SignIn searchParams={searchParams} />
    </AuthSuspense>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<'/sign-in'>, 'searchParams'>) {
  const next = safeNextPath((await searchParams).next);
  if (await getSession()) redirect(next);

  return (
    <AuthCard
      title="Sign in"
      footer={
        <>
          New here?
          <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="underline">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm next={next} />
      <GoogleButton next={next} />
    </AuthCard>
  );
}

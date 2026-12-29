import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthCard, AuthSuspense } from '@/modules/auth/components/AuthCard';
import { GoogleButton } from '@/modules/auth/components/GoogleButton';
import { SignUpForm } from '@/modules/auth/components/SignUpForm';
import { safeNextPath } from '@/modules/auth/next-path';
import { getSession } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Create account' };

export default function SignUpPage({ searchParams }: PageProps<'/sign-up'>) {
  return (
    <AuthSuspense>
      <SignUp searchParams={searchParams} />
    </AuthSuspense>
  );
}

async function SignUp({ searchParams }: Pick<PageProps<'/sign-up'>, 'searchParams'>) {
  const next = safeNextPath((await searchParams).next);
  if (await getSession()) redirect(next);

  return (
    <AuthCard
      title="Create your account"
      footer={
        <>
          Already have an account?
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="underline">
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm next={next} />
      <GoogleButton next={next} />
    </AuthCard>
  );
}

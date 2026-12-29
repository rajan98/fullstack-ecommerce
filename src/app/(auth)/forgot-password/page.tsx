import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '@/modules/auth/components/AuthCard';
import { EmailLinkForm } from '@/modules/auth/components/EmailLinkForm';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      description="Enter your email and we’ll send a link to reset it."
      footer={
        <Link href="/sign-in" className="underline">
          Back to sign in
        </Link>
      }
    >
      <EmailLinkForm purpose="reset-password" />
    </AuthCard>
  );
}

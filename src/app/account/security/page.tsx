import type { Metadata } from 'next';
import {
  ChangePasswordForm,
  SignOutOtherSessionsButton,
} from '@/modules/auth/components/SecurityForms';
import { requireUser } from '@/modules/auth/session';
import { AccountSection } from '@/modules/customers/components/AccountSection';

export const metadata: Metadata = { title: 'Security' };

export default function SecurityPage() {
  return (
    <AccountSection title="Security">
      <Security />
    </AccountSection>
  );
}

async function Security() {
  await requireUser();

  return (
    <>
      <section className="space-y-4">
        <h2 className="font-medium">Change password</h2>
        <ChangePasswordForm />
      </section>
      <section className="space-y-2">
        <h2 className="font-medium">Sessions</h2>
        <p className="text-sm text-muted-foreground">
          Signed in on a shared or lost device? Sign out everywhere except here.
        </p>
        <SignOutOtherSessionsButton />
      </section>
    </>
  );
}

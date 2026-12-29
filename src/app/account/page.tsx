import type { Metadata } from 'next';
import { requireUser } from '@/modules/auth/session';
import { AccountSection } from '@/modules/customers/components/AccountSection';
import { ProfileForm } from '@/modules/customers/components/ProfileForm';
import { getProfile } from '@/modules/customers/service';

export const metadata: Metadata = { title: 'My account' };

export default function ProfilePage() {
  return (
    <AccountSection title="Profile">
      <Profile />
    </AccountSection>
  );
}

async function Profile() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  return <ProfileForm email={profile.email} name={profile.name} phone={profile.phone ?? ''} />;
}

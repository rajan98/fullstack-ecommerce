import type { Metadata } from 'next';
import { requireUser } from '@/modules/auth/session';
import { AccountSection } from '@/modules/customers/components/AccountSection';
import { AddressBook } from '@/modules/customers/components/AddressBook';
import { listAddresses } from '@/modules/customers/service';

export const metadata: Metadata = { title: 'My addresses' };

export default function AddressesPage() {
  return (
    <AccountSection title="Addresses">
      <Addresses />
    </AccountSection>
  );
}

async function Addresses() {
  const user = await requireUser();
  return <AddressBook addresses={await listAddresses(user.id)} />;
}

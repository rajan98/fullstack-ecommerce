/** Header account control; reads the session, so render it inside <Suspense>. */
import { User } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { hasRole } from '../roles';
import { getSession } from '../session';
import { AccountDropdown } from './AccountDropdown';

export async function AccountMenu() {
  const session = await getSession();
  if (!session) {
    return (
      <Button asChild variant="ghost" size="icon">
        <Link href="/sign-in" aria-label="Sign in">
          <User />
        </Link>
      </Button>
    );
  }
  return (
    <AccountDropdown
      name={session.user.name}
      showAdmin={hasRole(session.user, ['staff', 'admin'])}
    />
  );
}

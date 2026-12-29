'use client';

/** "Continue with Google", shown only when config.auth.methods includes 'google'. */
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from './auth-error';

export function GoogleButton({ next }: { next: string }) {
  if (!config.auth.methods.includes('google')) return null;

  async function signIn() {
    const { error } = await authClient.signIn.social({ provider: 'google', callbackURL: next });
    if (error) toast.error(authErrorMessage(error));
  }

  return (
    <Button type="button" variant="outline" className="w-full" onClick={signIn}>
      Continue with Google
    </Button>
  );
}

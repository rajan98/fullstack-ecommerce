'use client';

/** Better Auth browser client. Usage: await authClient.signOut() */
import { adminClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { accessControl, authRoles } from '@/modules/auth/roles';

export const authClient = createAuthClient({
  plugins: [adminClient({ ac: accessControl, roles: authRoles })],
});

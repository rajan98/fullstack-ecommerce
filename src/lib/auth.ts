/** Better Auth server instance. Server only; UI uses `authClient`, pages use session helpers. */
import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { admin } from 'better-auth/plugins';
import { after } from 'next/server';
import { config } from '@/config';
import { env } from '@/config/env';
import { db } from '@/db/client';
import * as schema from '@/db/schema/auth';
import { accessControl, authRoles } from '@/modules/auth/roles';
import { PASSWORD_MIN_LENGTH } from '@/modules/auth/schemas';
import { sendPasswordResetEmail, sendVerificationEmail } from '@/modules/notifications/send';

const { methods, requireEmailVerification } = config.auth;

export const auth = betterAuth({
  appName: config.site.name,
  baseURL: config.site.url,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
  emailAndPassword: {
    enabled: methods.includes('email'),
    minPasswordLength: PASSWORD_MIN_LENGTH,
    requireEmailVerification,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) =>
      sendPasswordResetEmail({ to: user.email, name: user.name, url }),
    // Signing up with a registered email returns a fake user (no account enumeration). It must
    // carry the same fields as a real one, including those the admin plugin adds.
    customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
      ...coreFields,
      role: 'customer',
      banned: false,
      banReason: null,
      banExpires: null,
      phone: null,
      ...additionalFields,
      id,
    }),
  },
  emailVerification: {
    sendOnSignUp: requireEmailVerification,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) =>
      sendVerificationEmail({ to: user.email, name: user.name, url }),
  },
  socialProviders: methods.includes('google')
    ? { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! } }
    : {},
  user: {
    // Set only through the profile action, which validates it.
    additionalFields: { phone: { type: 'string', required: false, input: false } },
  },
  rateLimit: { enabled: true },
  advanced: {
    // Emails are sent after the response, so response time doesn't reveal which accounts exist.
    backgroundTasks: {
      handler: (promise) => {
        try {
          after(() => promise);
        } catch {
          // Outside a request (CLI scripts) the promise simply runs.
        }
      },
    },
  },
  plugins: [
    admin({
      ac: accessControl,
      roles: authRoles,
      defaultRole: 'customer',
      adminRoles: ['admin'],
    }),
    nextCookies(), // must stay last: lets server actions set cookies
  ],
});

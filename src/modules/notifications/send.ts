/** Auth emails. Failures are logged, never thrown into the auth request. */
import 'server-only';
import { createElement } from 'react';
import { getEmail } from '@/adapters/email';
import { config } from '@/config';
import type { SendEmailInput } from '@/core/ports/email';
import { ResetPassword } from '@/emails/ResetPassword';
import { VerifyEmail } from '@/emails/VerifyEmail';
import { logger } from '@/lib/logger';

async function deliver(kind: string, message: SendEmailInput) {
  try {
    await getEmail().send(message);
  } catch (error) {
    logger.error(`Could not send ${kind} email`, { error });
  }
}

type AuthEmail = { to: string; name: string; url: string };

/** Link that confirms a new account's email address. */
export function sendVerificationEmail({ to, name, url }: AuthEmail) {
  return deliver('verification', {
    to,
    subject: `Verify your email for ${config.site.name}`,
    react: createElement(VerifyEmail, { name, url }),
  });
}

/** Link that lets the user choose a new password. */
export function sendPasswordResetEmail({ to, name, url }: AuthEmail) {
  return deliver('password reset', {
    to,
    subject: `Reset your ${config.site.name} password`,
    react: createElement(ResetPassword, { name, url }),
  });
}

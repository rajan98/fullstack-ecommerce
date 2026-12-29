/** Email factory: picks the adapter from config.providers.email. Usage: getEmail().send({...}) */
import 'server-only';
import { config } from '@/config';
import { env } from '@/config/env';
import type { EmailProvider } from '@/core/ports/email';
import { createConsoleEmail } from './console';
import { createResendEmail } from './resend';

let instance: EmailProvider | undefined;

function create(): EmailProvider {
  const provider = config.providers.email;
  switch (provider) {
    case 'console':
      return createConsoleEmail();
    case 'resend':
      return createResendEmail({ apiKey: env.RESEND_API_KEY!, from: env.EMAIL_FROM! });
    default:
      throw new Error(`Email provider "${provider}" is not built yet (Phase 14).`);
  }
}

/** The configured email provider (created once). */
export function getEmail(): EmailProvider {
  instance ??= create();
  return instance;
}

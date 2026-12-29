/** Resend email adapter. */
import 'server-only';
import { render } from 'react-email';
import { Resend } from 'resend';
import { AppError } from '@/core/errors';
import type { EmailProvider } from '@/core/ports/email';

export function createResendEmail({
  apiKey,
  from,
}: {
  apiKey: string;
  from: string;
}): EmailProvider {
  const client = new Resend(apiKey);
  return {
    id: 'resend',
    async send({ to, subject, react, replyTo }) {
      // Render here so every adapter sends identical HTML + plain text.
      const [html, text] = await Promise.all([render(react), render(react, { plainText: true })]);
      const { data, error } = await client.emails.send({ from, to, subject, html, text, replyTo });
      if (error) throw new AppError('EMAIL_ERROR', `Email failed: ${error.message}`, 502);
      return { id: data.id };
    },
  };
}

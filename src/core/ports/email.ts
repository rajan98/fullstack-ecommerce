/** Email port (specs §6.3). Implementations live in src/adapters/email. */
import type { ReactElement } from 'react';

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  /** A React Email template element. */
  react: ReactElement;
  replyTo?: string;
}

export interface EmailProvider {
  readonly id: 'resend' | 'console' | 'smtp';
  send(input: SendEmailInput): Promise<{ id: string }>;
}

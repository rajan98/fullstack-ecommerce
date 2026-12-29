/** Behaviour every EmailProvider must have (specs §6.5). */
import { createElement } from 'react';
import { expect, it } from 'vitest';
import type { EmailProvider } from '@/core/ports/email';
import { TestEmail } from '@/emails/TestEmail';

export function emailContract(create: () => EmailProvider, to: string) {
  it('sends a rendered template and returns an id', async () => {
    const { id } = await create().send({
      to,
      subject: 'Test email',
      react: createElement(TestEmail),
    });
    expect(id).toBeTruthy();
  });
}

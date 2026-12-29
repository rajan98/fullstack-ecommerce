/** Development email adapter: writes the HTML to .emails/ instead of sending. */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { render } from 'react-email';
import type { EmailProvider } from '@/core/ports/email';
import { logger } from '@/lib/logger';
import { slugify } from '@/lib/utils';

export function createConsoleEmail({ outputDir = '.emails' } = {}): EmailProvider {
  return {
    id: 'console',
    async send({ to, subject, react }) {
      const id = `${Date.now()}-${randomUUID().slice(0, 8)}`;
      // Production disks are often read-only, and addresses don't belong in prod logs.
      if (process.env.NODE_ENV === 'production') {
        logger.warn('Email not sent: providers.email is "console"', { subject });
        return { id };
      }
      await mkdir(outputDir, { recursive: true });
      const file = path.join(outputDir, `${id}-${slugify(subject)}.html`);
      await writeFile(file, await render(react), 'utf8');
      logger.info('Email written to disk', { to, subject, file });
      return { id };
    },
  };
}

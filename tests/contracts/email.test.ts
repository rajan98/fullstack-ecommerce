import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createConsoleEmail } from '@/adapters/email/console';
import { createResendEmail } from '@/adapters/email/resend';
import { config } from '@/config';
import { localEnv } from '../helpers/local-env';
import { emailContract } from './email.contract';

describe('console email', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'email-test-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  emailContract(() => createConsoleEmail({ outputDir: dir }), 'buyer@example.com');

  it('writes the branded HTML to disk', () => {
    const [file] = readdirSync(dir);
    const html = readFileSync(path.join(dir, file!), 'utf8');
    expect(file).toMatch(/test-email\.html$/);
    expect(html).toContain(config.site.name);
    expect(html).toContain(config.legal.businessName);
  });
});

const { RESEND_API_KEY: apiKey, EMAIL_FROM: from } = localEnv;

describe.skipIf(!apiKey || !from)('resend email', { timeout: 30_000 }, () => {
  // Resend's sink address: accepted and never delivered.
  emailContract(() => createResendEmail({ apiKey: apiKey!, from: from! }), 'delivered@resend.dev');
});

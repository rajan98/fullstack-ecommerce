import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createLocalStorage } from '@/adapters/storage/local';
import { createSupabaseStorage } from '@/adapters/storage/supabase';
import { localEnv } from '../helpers/local-env';
import { storageContract } from './storage.contract';

describe('local storage', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'storage-test-'));
  const storage = createLocalStorage({ dir, signingSecret: 'test-secret' });
  const serve = (url: string) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    return storage.serve(decodeURIComponent(pathname.replace('/api/files/', '')), searchParams);
  };

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  storageContract(
    () => storage,
    async (url) => (await serve(url)).text(),
  );

  it('blocks tampered signatures and path traversal', async () => {
    await storage.upload({
      key: 'secret.txt',
      body: Buffer.from('x'),
      contentType: 'text/plain',
      visibility: 'private',
    });
    expect((await serve('/api/files/secret.txt')).status).toBe(404);
    const signed = await storage.getSignedUrl('secret.txt', 60);
    expect((await serve(signed.replace(/signature=./, 'signature=_'))).status).toBe(403);
    expect((await serve(await storage.getSignedUrl('secret.txt', -1))).status).toBe(403);
    await expect(storage.exists('../../outside', 'public')).rejects.toThrow('Invalid file key');
  });
});

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } = localEnv;

describe.skipIf(!url || !secretKey)('supabase storage', { timeout: 30_000 }, () => {
  storageContract(
    () =>
      createSupabaseStorage({
        url: url!,
        secretKey: secretKey!,
        publicBucket: localEnv.STORAGE_PUBLIC_BUCKET || 'public-assets',
        privateBucket: localEnv.STORAGE_PRIVATE_BUCKET || 'private-assets',
      }),
    async (fileUrl) => (await fetch(fileUrl)).text(),
  );
});

/** Behaviour every StorageProvider must have (specs §6.5). Writes under contract-tests/ and cleans up. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { StorageProvider } from '@/core/ports/storage';

async function collect(iterable: AsyncIterable<string>) {
  const items: string[] = [];
  for await (const item of iterable) items.push(item);
  return items.sort();
}

export function storageContract(
  create: () => StorageProvider,
  /** Download a URL returned by the provider. */
  download: (url: string) => Promise<string>,
) {
  const prefix = `contract-tests/${randomUUID()}/`;
  const publicKey = `${prefix}nested/public.txt`;
  const privateKey = `${prefix}private.txt`;
  let storage: StorageProvider;

  beforeAll(async () => {
    storage = create();
    await storage.ensureBuckets();
  });

  afterAll(async () => {
    await storage.delete(publicKey, 'public');
    await storage.delete(privateKey, 'private');
  });

  it('has its buckets', async () => {
    expect(await storage.ensureBuckets({ dryRun: true })).toEqual({ missing: [] });
  });

  it('uploads and finds files in the right bucket only', async () => {
    const upload = (key: string, visibility: 'public' | 'private', body: string) =>
      storage.upload({ key, body: Buffer.from(body), contentType: 'text/plain', visibility });
    await upload(publicKey, 'public', 'public file');
    await upload(privateKey, 'private', 'private file');

    expect(await storage.exists(publicKey, 'public')).toBe(true);
    expect(await storage.exists(publicKey, 'private')).toBe(false);
    expect(await collect(storage.list(prefix, 'public'))).toEqual([publicKey]);
    expect(await collect(storage.list(`${prefix}priv`, 'private'))).toEqual([privateKey]);
  });

  it('serves public and signed private URLs', async () => {
    expect(await download(storage.getPublicUrl(publicKey))).toBe('public file');
    expect(await download(await storage.getSignedUrl(privateKey, 60))).toBe('private file');
  });

  it('deletes files', async () => {
    await storage.delete(publicKey, 'public');
    expect(await storage.exists(publicKey, 'public')).toBe(false);
  });
}

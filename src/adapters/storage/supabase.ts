/** Supabase Storage adapter. Uses the secret key, so it must only run on the server. */
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { AppError } from '@/core/errors';
import type { StorageProvider, Visibility } from '@/core/ports/storage';
import { storagePublicHost } from './public-host';

export type SupabaseStorageOptions = {
  url: string;
  secretKey: string;
  publicBucket: string;
  privateBucket: string;
};

const PAGE_SIZE = 100;

function storageError(action: string, message: string): AppError {
  return new AppError('STORAGE_ERROR', `Storage ${action} failed: ${message}`, 502);
}

export function createSupabaseStorage(options: SupabaseStorageOptions): StorageProvider {
  const client = createClient(options.url, options.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucketName = (v: Visibility) =>
    v === 'public' ? options.publicBucket : options.privateBucket;
  const bucket = (v: Visibility) => client.storage.from(bucketName(v));

  /** Supabase lists one folder level at a time, so walk folders recursively. */
  async function* walk(folder: string, v: Visibility): AsyncIterable<string> {
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await bucket(v).list(folder, { limit: PAGE_SIZE, offset });
      if (error) throw storageError('list', error.message);
      for (const entry of data) {
        const key = folder ? `${folder}/${entry.name}` : entry.name;
        if (entry.id === null) yield* walk(key, v);
        else yield key;
      }
      if (data.length < PAGE_SIZE) return;
    }
  }

  return {
    id: 'supabase',
    publicHost: storagePublicHost('supabase', { SUPABASE_URL: options.url }),

    async upload({ key, body, contentType, visibility, cacheControl }) {
      const { error } = await bucket(visibility).upload(key, body, {
        contentType,
        cacheControl,
        upsert: true,
      });
      if (error) throw storageError('upload', error.message);
      return { key };
    },

    async delete(key, visibility) {
      const { error } = await bucket(visibility).remove([key]);
      if (error) throw storageError('delete', error.message);
    },

    getPublicUrl(key) {
      return bucket('public').getPublicUrl(key).data.publicUrl;
    },

    async getSignedUrl(key, expiresInSeconds) {
      const { data, error } = await bucket('private').createSignedUrl(key, expiresInSeconds);
      if (error) throw storageError('signed URL', error.message);
      return data.signedUrl;
    },

    async exists(key, visibility) {
      try {
        // The SDK returns false for a missing object and throws for real failures.
        const { data } = await bucket(visibility).exists(key);
        return data;
      } catch (error) {
        throw storageError('exists', error instanceof Error ? error.message : String(error));
      }
    },

    async *list(prefix, visibility) {
      const folder = prefix.slice(0, Math.max(prefix.lastIndexOf('/'), 0));
      for await (const key of walk(folder, visibility)) {
        if (key.startsWith(prefix)) yield key;
      }
    },

    async ensureBuckets({ dryRun = false } = {}) {
      const { data, error } = await client.storage.listBuckets();
      if (error) throw storageError('list buckets', error.message);
      const missing: string[] = [];

      for (const visibility of ['public', 'private'] as const) {
        const name = bucketName(visibility);
        const existing = data.find((b) => b.name === name);
        if (existing) {
          // A public "private" bucket would expose invoices and return photos.
          if (existing.public !== (visibility === 'public')) {
            throw storageError('setup', `bucket "${name}" must be ${visibility}`);
          }
          continue;
        }
        missing.push(name);
        if (dryRun) continue;
        const created = await client.storage.createBucket(name, {
          public: visibility === 'public',
        });
        if (created.error) throw storageError('create bucket', created.error.message);
      }
      return { missing };
    },
  };
}

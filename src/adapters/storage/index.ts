/** Storage factory: picks the adapter from config.providers.storage. Usage: getStorage().getPublicUrl(key) */
import 'server-only';
import { config } from '@/config';
import { env } from '@/config/env';
import type { StorageProvider } from '@/core/ports/storage';
import { createLocalStorage, type LocalStorage } from './local';
import { createSupabaseStorage } from './supabase';

let instance: StorageProvider | undefined;
let localInstance: LocalStorage | undefined;

/** The local adapter when providers.storage = 'local', else null. */
export function getLocalStorage(): LocalStorage | null {
  if (config.providers.storage !== 'local') return null;
  localInstance ??= createLocalStorage({
    dir: env.LOCAL_STORAGE_DIR,
    signingSecret: env.BETTER_AUTH_SECRET,
  });
  return localInstance;
}

function create(): StorageProvider {
  const provider = config.providers.storage;
  switch (provider) {
    case 'supabase':
      return createSupabaseStorage({
        url: env.SUPABASE_URL!,
        secretKey: env.SUPABASE_SECRET_KEY!,
        publicBucket: env.STORAGE_PUBLIC_BUCKET,
        privateBucket: env.STORAGE_PRIVATE_BUCKET,
      });
    case 'local':
      return getLocalStorage()!;
    default:
      throw new Error(`Storage provider "${provider}" is not built yet (Phase 14).`);
  }
}

/** The configured storage provider (created once). */
export function getStorage(): StorageProvider {
  instance ??= create();
  return instance;
}

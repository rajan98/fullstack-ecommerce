/** Local disk storage for development. Files are served by /api/files (never in production). */
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ValidationError } from '@/core/errors';
import type { StorageProvider, Visibility } from '@/core/ports/storage';

export type LocalStorageOptions = {
  dir: string;
  /** Signs links to private files. */
  signingSecret: string;
};

export type LocalStorage = StorageProvider & {
  /** Respond to GET /api/files/<key>. */
  serve(key: string, query: URLSearchParams): Promise<Response>;
};

const CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.avif': 'image/avif',
  '.pdf': 'application/pdf',
};

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );

export function createLocalStorage({ dir, signingSecret }: LocalStorageOptions): LocalStorage {
  const root = (v: Visibility) => path.resolve(dir, v);

  function filePath(key: string, v: Visibility): string {
    const file = path.resolve(root(v), key);
    if (!file.startsWith(root(v) + path.sep)) throw new ValidationError('Invalid file key');
    return file;
  }

  const urlPath = (key: string) => `/api/files/${key.split('/').map(encodeURIComponent).join('/')}`;
  const sign = (key: string, expires: number) =>
    createHmac('sha256', signingSecret).update(`${key}:${expires}`).digest('hex');

  function hasValidSignature(key: string, query: URLSearchParams): boolean {
    const expires = Number(query.get('expires'));
    const signature = Buffer.from(query.get('signature') ?? '');
    const expected = Buffer.from(sign(key, expires));
    return (
      expires * 1000 > Date.now() &&
      signature.length === expected.length &&
      timingSafeEqual(signature, expected)
    );
  }

  return {
    id: 'local',
    publicHost: null,

    async upload({ key, body, visibility }) {
      const file = filePath(key, visibility);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
      return { key };
    },

    async delete(key, visibility) {
      await rm(filePath(key, visibility), { force: true });
    },

    getPublicUrl: urlPath,

    async getSignedUrl(key, expiresInSeconds) {
      const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
      return `${urlPath(key)}?expires=${expires}&signature=${sign(key, expires)}`;
    },

    exists: async (key, visibility) => exists(filePath(key, visibility)),

    async *list(prefix, visibility) {
      if (!(await exists(root(visibility)))) return;
      const entries = await readdir(root(visibility), { recursive: true, withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const relative = path.relative(root(visibility), path.join(entry.parentPath, entry.name));
        const key = relative.split(path.sep).join('/');
        if (key.startsWith(prefix)) yield key;
      }
    },

    async ensureBuckets({ dryRun = false } = {}) {
      const missing: string[] = [];
      for (const visibility of ['public', 'private'] as const) {
        if (await exists(root(visibility))) continue;
        missing.push(root(visibility));
        if (!dryRun) await mkdir(root(visibility), { recursive: true });
      }
      return { missing };
    },

    async serve(key, query) {
      const signed = query.has('signature');
      if (signed && !hasValidSignature(key, query)) return new Response(null, { status: 403 });
      try {
        const body = await readFile(filePath(key, signed ? 'private' : 'public'));
        return new Response(new Uint8Array(body), {
          headers: {
            'Content-Type':
              CONTENT_TYPES[path.extname(key).toLowerCase()] ?? 'application/octet-stream',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      } catch {
        return new Response(null, { status: 404 });
      }
    },
  };
}

/** File storage port (specs §6.1). Implementations live in src/adapters/storage. */

export type Visibility = 'public' | 'private';

export interface UploadInput {
  /** Object path such as "products/<id>/<uuid>.webp". Store this, never a URL. */
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  visibility: Visibility;
  /** max-age in seconds, e.g. "31536000". */
  cacheControl?: string;
}

export interface StorageProvider {
  readonly id: 'supabase' | 'local' | 'gcs' | 's3';
  /** Hostname for next/image remotePatterns; null when files are served by this app. */
  readonly publicHost: string | null;
  upload(input: UploadInput): Promise<{ key: string }>;
  delete(key: string, visibility: Visibility): Promise<void>;
  /** Public bucket only. */
  getPublicUrl(key: string): string;
  /** Temporary link to a private file. */
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string>;
  exists(key: string, visibility: Visibility): Promise<boolean>;
  /** All keys starting with prefix (used to migrate between providers). */
  list(prefix: string, visibility: Visibility): AsyncIterable<string>;
  /** Create missing buckets; with dryRun only report them. */
  ensureBuckets(options?: { dryRun?: boolean }): Promise<{ missing: string[] }>;
}

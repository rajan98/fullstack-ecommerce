/** Image host of the storage provider; dependency-free so next.config.ts can use it. */
export function storagePublicHost(
  provider: string,
  env: Record<string, string | undefined>,
): string | null {
  if (provider === 'supabase' && env.SUPABASE_URL) return new URL(env.SUPABASE_URL).hostname;
  return null;
}

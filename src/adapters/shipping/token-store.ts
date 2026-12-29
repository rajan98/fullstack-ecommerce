/** Keeps the Shiprocket login token in integration_tokens, shared by all server instances. */
import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { integrationTokens } from '@/db/schema';
import type { TokenStore } from './shiprocket';

export function databaseTokenStore(provider: string): TokenStore {
  return {
    async get() {
      const [row] = await db
        .select({ token: integrationTokens.token, expiresAt: integrationTokens.expiresAt })
        .from(integrationTokens)
        .where(eq(integrationTokens.provider, provider));
      return row ?? null;
    },
    async set(token, expiresAt) {
      await db
        .insert(integrationTokens)
        .values({ provider, token, expiresAt })
        .onConflictDoUpdate({
          target: integrationTokens.provider,
          set: { token, expiresAt, updatedAt: new Date() },
        });
    },
  };
}

/** Drizzle client. Server only; services import `db`, pages never do. */
import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '@/config/env';
import * as schema from './schema';

// Reused across hot reloads in development so connections don't pile up.
const globalForDb = globalThis as unknown as { sqlClient?: postgres.Sql };

/**
 * postgres-js connection. Supabase's transaction pooler can't use prepared statements, and hangs
 * on pipelined queries: more than `max` at once wait for a free connection instead.
 */
export const sqlClient =
  globalForDb.sqlClient ?? postgres(env.DATABASE_URL, { prepare: false, max: 10, max_pipeline: 1 });

if (process.env.NODE_ENV !== 'production') globalForDb.sqlClient = sqlClient;

export const db = drizzle(sqlClient, { schema });
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB['transaction']>[0]>[0];

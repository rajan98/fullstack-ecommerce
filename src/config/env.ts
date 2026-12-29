/** Validated server environment variables. Usage: import { env } from '@/config/env' */
import 'server-only';
import { config } from '@/config';
import { parseEnv, readEnvUnchecked, type Env } from './env-schema';

// `next build` only imports route modules, so secrets aren't needed until the server starts
// (instrumentation.ts validates then). SKIP_ENV_VALIDATION=1 is for CI and UI-only previews.
const isBuild = process.env.NEXT_PHASE === 'phase-production-build';
const skip = isBuild || process.env.SKIP_ENV_VALIDATION === '1';

function unvalidated(): Env {
  const values = readEnvUnchecked(process.env);
  // Lets Better Auth initialise while `next build` imports routes; never used to serve requests.
  if (isBuild) values.BETTER_AUTH_SECRET ||= 'next-build-placeholder-secret-never-used-at-runtime';
  return values;
}

/** Validated server environment. */
export const env: Env = skip ? unvalidated() : parseEnv(process.env, config);

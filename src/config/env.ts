/** Validated server environment variables. Usage: import { env } from '@/config/env' */
import 'server-only';
import { config } from '@/config';
import { parseEnv, readEnvUnchecked, type Env } from './env-schema';

// `next build` only imports route modules, so secrets aren't needed until the server starts
// (instrumentation.ts validates then). SKIP_ENV_VALIDATION=1 is for CI and UI-only previews.
const skip =
  process.env.SKIP_ENV_VALIDATION === '1' || process.env.NEXT_PHASE === 'phase-production-build';

/** Validated server environment. */
export const env: Env = skip ? readEnvUnchecked(process.env) : parseEnv(process.env, config);

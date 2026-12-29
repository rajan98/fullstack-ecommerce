/** Validated server environment variables. Usage: import { env } from '@/config/env' */
import 'server-only';
import { config } from '@/config';
import { parseEnv, type Env } from './env-schema';

/** Server env; SKIP_ENV_VALIDATION=1 is only for CI lint/typecheck/build. */
export const env: Env =
  process.env.SKIP_ENV_VALIDATION === '1'
    ? (process.env as unknown as Env)
    : parseEnv(process.env, config);

/** Values from .env for contract tests against real services; empty when absent. */
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

export const localEnv: Record<string, string | undefined> = existsSync('.env')
  ? parseEnv(readFileSync('.env', 'utf8'))
  : {};

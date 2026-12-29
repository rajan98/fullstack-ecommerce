/** Load .env.local then .env (same precedence as Next.js) for scripts. Import this first. */
import { existsSync } from 'node:fs';

// Variables already set in the shell are never overwritten.
for (const file of ['.env.local', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

/** Create or promote the first admin from ADMIN_EMAIL / ADMIN_PASSWORD. Idempotent. */
import { eq } from 'drizzle-orm';
import { config } from '@/config';
import { db } from '@/db/client';
import { user } from '@/db/schema';
import { auth } from '@/lib/auth';
import { emailSchema } from '@/lib/validation';
import { PASSWORD_MIN_LENGTH } from '@/modules/auth/schemas';

export async function createAdmin(): Promise<string> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD: password } = process.env;
  if (!ADMIN_EMAIL || !password) return 'skipped: ADMIN_EMAIL / ADMIN_PASSWORD not set';
  const email = emailSchema.parse(ADMIN_EMAIL);
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`ADMIN_PASSWORD needs at least ${PASSWORD_MIN_LENGTH} characters`);
  }

  const [existing] = await db.select().from(user).where(eq(user.email, email));
  if (!existing) {
    await auth.api.createUser({
      body: { email, password, name: `${config.site.name} Admin`, role: 'admin' },
    });
  } else if (!existing.emailVerified) {
    // Someone may have signed up with this address first; never promote their password.
    const context = await auth.$context;
    await context.internalAdapter.updatePassword(
      existing.id,
      await context.password.hash(password),
    );
    await context.internalAdapter.deleteUserSessions(existing.id);
  }

  await db.update(user).set({ role: 'admin', emailVerified: true }).where(eq(user.email, email));
  if (!existing) return 'created admin user';
  return existing.role === 'admin' ? 'admin already set up' : 'promoted existing user to admin';
}

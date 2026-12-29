/** Wrapper for every server action (specs §9): feature → auth → validation → error mapping. */
import 'server-only';
import { APIError } from 'better-auth/api';
import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import type { z } from 'zod';
import type { FeatureFlag } from '@/config';
import { isEnabled } from '@/config/features';
import { AppError, ForbiddenError, UnauthorizedError, ValidationError } from '@/core/errors';
import type { ActionResult, Role } from '@/core/types';
import { hasRole } from '@/modules/auth/roles';
import { getSession, type Session, type SessionUser } from '@/modules/auth/session';
import type { AuditSpec } from '@/modules/admin/audit';
import { logger, requestId } from './logger';
import type { RateLimitName } from './rate-limit';
import { redact } from './redact';

export type ActionContext = { session: Session | null; user: SessionUser | null };

type ActionOptions<S extends z.ZodType> = {
  schema: S;
  feature?: FeatureFlag;
  /** Named limit per signed-in user or IP (lib/rate-limit.ts). */
  rateLimit?: RateLimitName;
} & (
  | {
      /** Staff and admin changes must say what to audit, or `false` for read-only work. */
      auth: Role[];
      audit: AuditSpec | false;
    }
  | {
      /** Default 'user' — public actions must say so explicitly. */
      auth?: 'public' | 'user';
      audit?: undefined;
    }
);

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    (result[issue.path.join('.') || 'form'] ??= []).push(issue.message);
  }
  return result;
}

async function currentRequestId() {
  try {
    const incoming = await headers();
    return requestId((name) => incoming.get(name));
  } catch {
    return undefined; // outside a request (tests, scripts)
  }
}

/** Create a server action that validates, authorizes and returns ActionResult. */
export function defineAction<S extends z.ZodType, T>(
  options: ActionOptions<S>,
  handler: (input: z.output<S>, context: ActionContext) => Promise<T>,
): (input: unknown) => Promise<ActionResult<T>> {
  return async (input) => {
    try {
      if (options.feature && !isEnabled(options.feature)) {
        return { ok: false, error: 'This feature is not available' };
      }

      const rule = options.auth ?? 'user';
      const session = await getSession();
      if (rule !== 'public' && !session) throw new UnauthorizedError();
      if (Array.isArray(rule) && !hasRole(session!.user, rule)) throw new ForbiddenError();

      if (options.rateLimit) {
        const { limitRequest, tooManyMessage } = await import('./rate-limit'); // uses db
        const wait = await limitRequest(options.rateLimit, undefined, session?.user.id);
        if (wait) return { ok: false, error: tooManyMessage(wait) };
      }

      const parsed = options.schema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false,
          error: 'Please check the highlighted fields',
          fieldErrors: fieldErrors(parsed.error),
        };
      }

      const context = { session, user: session?.user ?? null };
      const spec = options.audit;
      if (!spec) return { ok: true, data: await handler(parsed.data, context) };

      const record = async (changes: unknown, result?: unknown) => {
        const { audit } = await import('@/modules/admin/audit'); // keeps db out of other actions
        await audit(session!.user.id, spec, changes, result);
      };
      const data = await handler(parsed.data, context).catch(async (error: unknown) => {
        if (spec.partial) {
          await record({ ...(parsed.data as object), failed: String(redact(error)) });
        }
        throw error;
      });
      await record(parsed.data, data);
      return { ok: true, data };
    } catch (error) {
      unstable_rethrow(error); // redirect(), notFound() and forbidden() must pass through
      if (error instanceof ValidationError) {
        return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
      }
      if (error instanceof AppError || error instanceof APIError) {
        return { ok: false, error: error.message };
      }
      logger.error('Action failed', { requestId: await currentRequestId(), error });
      return { ok: false, error: 'Something went wrong. Please try again.' };
    }
  };
}

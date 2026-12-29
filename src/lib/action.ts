/** Wrapper for every server action (specs §9): feature → auth → validation → error mapping. */
import 'server-only';
import { APIError } from 'better-auth/api';
import { unstable_rethrow } from 'next/navigation';
import type { z } from 'zod';
import type { FeatureFlag } from '@/config';
import { isEnabled } from '@/config/features';
import { AppError, ForbiddenError, UnauthorizedError, ValidationError } from '@/core/errors';
import type { ActionResult, Role } from '@/core/types';
import { hasRole } from '@/modules/auth/roles';
import { getSession, type Session, type SessionUser } from '@/modules/auth/session';
import { logger } from './logger';

export type ActionContext = { session: Session | null; user: SessionUser | null };

type ActionOptions<S extends z.ZodType> = {
  schema: S;
  /** Default 'user' — public actions must say so explicitly. */
  auth?: 'public' | 'user' | Role[];
  feature?: FeatureFlag;
  /** Enforced from Phase 12. */
  rateLimit?: { key: string; limit: number; windowSec: number };
};

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    (result[issue.path.join('.') || 'form'] ??= []).push(issue.message);
  }
  return result;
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

      const parsed = options.schema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false,
          error: 'Please check the highlighted fields',
          fieldErrors: fieldErrors(parsed.error),
        };
      }

      const data = await handler(parsed.data, { session, user: session?.user ?? null });
      return { ok: true, data };
    } catch (error) {
      unstable_rethrow(error); // redirect(), notFound() and forbidden() must pass through
      if (error instanceof ValidationError) {
        return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
      }
      if (error instanceof AppError || error instanceof APIError) {
        return { ok: false, error: error.message };
      }
      logger.error('Action failed', { error });
      return { ok: false, error: 'Something went wrong. Please try again.' };
    }
  };
}

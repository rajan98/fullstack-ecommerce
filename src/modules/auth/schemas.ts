/** Zod schemas for the auth forms. */
import { z } from 'zod';
import { emailSchema } from '@/lib/validation';

export const PASSWORD_MIN_LENGTH = 8;

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(128, 'Use at most 128 characters');
const currentPassword = z.string().min(1, 'Enter your password');

const passwordsMatch = (values: { password: string; confirmPassword: string }) =>
  values.password === values.confirmPassword;
const mismatch = { error: 'Passwords do not match', path: ['confirmPassword'] };

export const signInSchema = z.object({ email: emailSchema, password: currentPassword });

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  email: emailSchema,
  password: newPassword,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine(passwordsMatch, mismatch);

export const changePasswordSchema = z
  .object({ currentPassword, password: newPassword, confirmPassword: z.string() })
  .refine(passwordsMatch, mismatch);

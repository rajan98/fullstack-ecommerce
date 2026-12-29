/** Friendly text for Better Auth client errors. */
export function authErrorMessage(error: { status?: number; message?: string }): string {
  if (error.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return error.message || 'Something went wrong. Please try again.';
}

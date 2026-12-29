/** Domain error classes; services throw these, defineAction turns them into { ok: false }. */

/** Base error with a stable code and HTTP status; message is safe to show to users. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The requested record does not exist. */
export class NotFoundError extends AppError {
  constructor(message = 'Not found') {
    super('NOT_FOUND', message, 404);
  }
}

/** Signed in but not allowed. */
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do this') {
    super('FORBIDDEN', message, 403);
  }
}

/** Not signed in. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in to continue') {
    super('UNAUTHORIZED', message, 401);
  }
}

/** Input failed a business rule; fieldErrors map form fields to messages. */
export class ValidationError extends AppError {
  constructor(
    message = 'Please check the highlighted fields',
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super('VALIDATION', message, 422);
  }
}

/** Clashes with existing data (duplicate slug, concurrent update). */
export class ConflictError extends AppError {
  constructor(message = 'This conflicts with existing data') {
    super('CONFLICT', message, 409);
  }
}

/** Requested quantity is not available. */
export class OutOfStockError extends AppError {
  constructor(message = 'Not enough stock') {
    super('OUT_OF_STOCK', message, 409);
  }
}

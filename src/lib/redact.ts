/**
 * Strips query values (emails, phones, addresses, session tokens) from database errors before they
 * are logged. Usage: console.error(redact(error))
 */

/** Drizzle appends every query value to its error message: "Failed query: …\nparams: …". */
const PARAMS = /\nparams: [\s\S]*?(?=\n\s+at |$)/g;
/** Postgres quotes bad input in some messages: 'invalid input syntax for type uuid: "…"'. */
const QUOTED_INPUT = /(: |value )"[\s\S]*"/g;

type DbError = Error & {
  query?: string;
  params?: unknown;
  detail?: unknown;
  code?: string;
  constraint_name?: string;
};

function redactError(error: DbError): Error {
  const cause = error.cause as DbError | undefined;
  const isDbError =
    error.params !== undefined || error.detail !== undefined || cause?.detail !== undefined;
  if (!isDbError) return error;

  const source = cause ?? error;
  const message = [
    error.query === undefined ? error.message.replace(PARAMS, '') : `Failed query: ${error.query}`,
    source.code && `code ${source.code}`,
    source.constraint_name && `constraint ${source.constraint_name}`,
    cause?.message.replace(QUOTED_INPUT, '$1"…"'),
  ]
    .filter(Boolean)
    .join(' · ');
  const safe = new Error(message);
  safe.name = error.name;
  const at = error.stack?.indexOf(error.message) ?? -1;
  safe.stack = `${safe.name}: ${message}${at < 0 ? '' : error.stack!.slice(at + error.message.length)}`;
  return safe;
}

/** A copy that is safe to log; also looks one level into plain objects. */
export function redact(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return value.replace(PARAMS, '\nparams: [hidden]');
  if (value instanceof Error) return redactError(value);
  if (depth === 0 && value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redact(v, 1)]));
  }
  return value;
}

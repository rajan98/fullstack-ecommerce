/** What an audit entry records from an action's input (pure). */

const HIDDEN = /password|token|secret/i;
const MAX_TEXT = 200;
const MAX_ITEMS = 20;

function trim(value: unknown, depth: number): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
  }
  if (typeof value !== 'object' || value === null) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof File !== 'undefined' && value instanceof File) return `file ${value.name}`;
  if (depth >= 3) return '…';
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map((item) => trim(item, depth + 1));
    return value.length > MAX_ITEMS ? [...items, `+${value.length - MAX_ITEMS} more`] : items;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      HIDDEN.test(key) ? '[hidden]' : trim(item, depth + 1),
    ]),
  );
}

/** The input with long values shortened and secrets removed. */
export function auditChanges(input: unknown): Record<string, unknown> {
  const trimmed = trim(input, 0);
  return typeof trimmed === 'object' && trimmed !== null && !Array.isArray(trimmed)
    ? (trimmed as Record<string, unknown>)
    : { value: trimmed };
}

/** Input fields that name the record a mutation changed, when the result doesn't. */
const ID_FIELDS = ['id', 'orderId', 'shipmentId', 'userId', 'variantId'];

export function auditEntityId(input: unknown, result: unknown): string | null {
  for (const source of [result, input]) {
    if (typeof source !== 'object' || source === null) continue;
    for (const field of ID_FIELDS) {
      const value = (source as Record<string, unknown>)[field];
      if (typeof value === 'string' && value) return value;
    }
  }
  return null;
}

import { DrizzleQueryError } from 'drizzle-orm';
import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { redact } from './redact';

const SECRET = 'asha@example.com';

function queryError() {
  const cause = Object.assign(new Error('duplicate key value'), {
    code: '23505',
    constraint_name: 'orders_email_uq',
    detail: `Key (email)=(${SECRET}) already exists.`,
  });
  return new DrizzleQueryError('insert into "orders" values ($1, $2)', [SECRET, 'x\ny'], cause);
}

describe('redact', () => {
  it('keeps the query, code and stack of a database error but none of its values', () => {
    const output = inspect(redact({ error: queryError() }), { depth: 5 });
    expect(output).not.toContain(SECRET);
    expect(output).toContain('Failed query: insert into "orders"');
    expect(output).toContain('23505');
    expect(output).toContain('redact.test.ts');
  });

  it('drops input that Postgres quotes back', () => {
    const cause = new Error(`invalid input syntax for type uuid: "${SECRET}"`);
    const error = new DrizzleQueryError('select $1::uuid', [SECRET], cause);
    expect(inspect(redact(error))).not.toContain(SECRET);
  });

  it('cleans error messages passed on as strings', () => {
    expect(redact(queryError().message)).toBe(
      'Failed query: insert into "orders" values ($1, $2)\nparams: [hidden]',
    );
  });

  it('leaves other values alone', () => {
    const error = new Error('Payment failed');
    expect(redact(error)).toBe(error);
    expect(redact({ orderId: 'o1' })).toEqual({ orderId: 'o1' });
  });
});

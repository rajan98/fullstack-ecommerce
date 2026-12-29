import { describe, expect, it } from 'vitest';
import { auditChanges, auditEntityId } from './audit-changes';

describe('audit entries', () => {
  it('hides secrets and trims long values', () => {
    const changes = auditChanges({
      password: 'hunter2',
      body: 'x'.repeat(500),
      ids: Array.from({ length: 25 }, (_, i) => `${i}`),
      nested: { apiToken: 'abc', ok: 1 },
    });
    expect(changes.password).toBe('[hidden]');
    expect(changes.nested).toEqual({ apiToken: '[hidden]', ok: 1 });
    expect((changes.body as string).length).toBe(201);
    expect(changes.ids).toHaveLength(21);
  });

  it('names the changed record from the result, then the input', () => {
    expect(auditEntityId({ name: 'a' }, { id: 'new' })).toBe('new');
    expect(auditEntityId({ orderId: 'o1' }, undefined)).toBe('o1');
    expect(auditEntityId({ ids: ['a'] }, undefined)).toBeNull();
  });
});

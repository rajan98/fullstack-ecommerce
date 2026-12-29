import { describe, expect, it } from 'vitest';
import { canTransition, nextActions, RETURN_STATUSES } from './state';

describe('return state machine', () => {
  it('follows the lifecycle for a return', () => {
    const allowed = RETURN_STATUSES.flatMap((from) =>
      RETURN_STATUSES.filter((to) => canTransition(from, to, 'return')).map(
        (to) => `${from}>${to}`,
      ),
    );
    expect(allowed).toEqual([
      'requested>approved',
      'requested>rejected',
      'approved>pickup_scheduled',
      'approved>received',
      'pickup_scheduled>received',
      'received>refunded',
      'refunded>closed',
      'exchanged>closed',
    ]);
  });

  it('ends an exchange with a replacement instead of a refund', () => {
    expect(nextActions('received', 'exchange')).toEqual(['exchanged']);
  });
});

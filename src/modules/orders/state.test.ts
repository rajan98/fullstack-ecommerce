import { describe, expect, it } from 'vitest';
import { canTransition, nextActions, ORDER_STATUSES } from './state';

describe('order state machine', () => {
  it('allows exactly the lifecycle transitions', () => {
    const allowed = ORDER_STATUSES.flatMap((from) =>
      ORDER_STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}>${to}`),
    );
    expect(allowed).toEqual([
      'pending_payment>confirmed',
      'pending_payment>cancelled',
      'confirmed>processing',
      'confirmed>cancelled',
      'processing>shipped',
      'processing>cancelled',
      'shipped>delivered',
      'delivered>refunded',
    ]);
  });

  it('treats cancelled and refunded as final', () => {
    expect(nextActions('cancelled')).toEqual([]);
    expect(nextActions('refunded')).toEqual([]);
  });
});

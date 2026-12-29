import { describe, expect, it } from 'vitest';
import { mergeEvents, nextStatus } from './status';

describe('courier news', () => {
  it('never moves a parcel backwards or out of a final state', () => {
    expect(nextStatus('created', 'picked_up')).toBe('picked_up');
    expect(nextStatus('out_for_delivery', 'in_transit')).toBe('out_for_delivery');
    expect(nextStatus('delivered', 'in_transit')).toBe('delivered');
    expect(nextStatus('rto', 'delivered')).toBe('rto');
    expect(nextStatus('in_transit', null)).toBe('in_transit');
  });

  it('allows problems at any point and recovery from them', () => {
    expect(nextStatus('out_for_delivery', 'exception')).toBe('exception');
    expect(nextStatus('exception', 'out_for_delivery')).toBe('out_for_delivery');
    expect(nextStatus('in_transit', 'rto')).toBe('rto');
  });

  it('keeps each scan once, oldest first', () => {
    const late = { at: '2026-12-29T10:00:00.000Z', status: 'OFD', message: 'OFD' };
    const early = { at: '2026-12-28T10:00:00.000Z', status: 'IN TRANSIT', message: 'Left hub' };
    expect(mergeEvents([late], [early, { ...late }])).toEqual([early, late]);
  });
});

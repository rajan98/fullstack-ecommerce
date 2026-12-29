import { describe, expect, it } from 'vitest';
import { createManualShipping } from '../../src/adapters/shipping/manual';
import { describeShippingContract } from './shipping.contract';

const methods = [
  { id: 'standard', label: 'Standard', amount: 4900, etaDays: 7 },
  { id: 'express', label: 'Express', amount: 14900, etaDays: 3 },
];
const manual = (codEnabled = true) =>
  createManualShipping({ countries: ['IN'], methods, codEnabled });

describeShippingContract('manual', () => manual());

describe('manual shipping', () => {
  const input = {
    deliveryPincode: '110001',
    parcel: { weightGrams: 1, lengthCm: 1, breadthCm: 1, heightCm: 1 },
  };

  it('estimates from the first (default) method and follows the COD switch', async () => {
    expect(await manual(false).checkServiceability({ ...input, cod: true })).toEqual({
      serviceable: true,
      codAvailable: false,
      etaDays: 7,
    });
    expect(await manual(false).getRates({ ...input, cod: true, declaredValue: 1 })).toEqual([]);
  });
});

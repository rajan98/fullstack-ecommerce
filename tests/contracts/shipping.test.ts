import { describe, expect, it } from 'vitest';
import { createManualShipping } from '../../src/adapters/shipping/manual';
import { createShiprocketShipping } from '../../src/adapters/shipping/shiprocket';
import { localEnv } from '../helpers/local-env';
import { describeShippingContract } from './shipping.contract';

const methods = [
  { id: 'standard', label: 'Standard', amount: 4900, etaDays: 7 },
  { id: 'express', label: 'Express', amount: 14900, etaDays: 3 },
];
const manual = (codEnabled = true) =>
  createManualShipping({ countries: ['IN'], methods, codEnabled });

describeShippingContract('manual', () => manual());

// Read-only against the live account (Shiprocket has no sandbox).
const { SHIPROCKET_EMAIL: email, SHIPROCKET_PASSWORD: password } = localEnv;
describe.skipIf(!email || !password)('shiprocket (live, read-only)', { timeout: 60_000 }, () => {
  describeShippingContract('shiprocket', () =>
    createShiprocketShipping({
      email: email!,
      password: password!,
      webhookToken: 'unused',
      pickupLocation: 'Primary',
      pickupPincode: '560001',
      courierSelection: 'recommended',
      codEnabled: true,
      tokenStore: { get: async () => null, set: async () => {} },
    }),
  );
});

describe('manual shipping', () => {
  const input = {
    deliveryPincode: '110001',
    parcel: { weightGrams: 1, lengthCm: 1, breadthCm: 1, heightCm: 1 },
  };

  it('books a shipment from typed tracking details', async () => {
    const result = await manual().createShipment({
      orderId: 'o1',
      orderNumber: 'SN-1',
      reference: 'SN-1',
      orderDate: new Date(),
      email: 'buyer@example.com',
      paymentMode: 'cod',
      codAmount: 100,
      orderValue: 100,
      shippingAddress: {
        fullName: 'A',
        phone: '+919876543210',
        line1: '1',
        city: 'B',
        stateCode: '29',
        postalCode: '560001',
        country: 'IN',
      },
      items: [],
      parcel: input.parcel,
      manual: { carrier: 'DTDC', trackingNumber: 'T1' },
    });
    expect(result).toMatchObject({ courierName: 'DTDC', awb: 'T1' });
  });

  it('estimates from the first (default) method and follows the COD switch', async () => {
    expect(await manual(false).checkServiceability({ ...input, cod: true })).toEqual({
      serviceable: true,
      codAvailable: false,
      etaDays: 7,
    });
    expect(await manual(false).getRates({ ...input, cod: true, declaredValue: 1 })).toEqual([]);
  });
});

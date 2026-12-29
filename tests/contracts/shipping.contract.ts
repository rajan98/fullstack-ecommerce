/** Behaviour every ShippingProvider must have. Usage: describeShippingContract('manual', () => adapter) */
import { describe, expect, it } from 'vitest';
import type { Parcel, ShippingProvider } from '../../src/core/ports/shipping';

const parcel: Parcel = { weightGrams: 500, lengthCm: 30, breadthCm: 25, heightCm: 5 };

export function describeShippingContract(name: string, create: () => ShippingProvider) {
  describe(`${name} shipping contract`, () => {
    it('serves a valid Indian PIN with non-negative estimates and rates', async () => {
      const shipping = create();
      const input = { deliveryPincode: '560001', parcel, cod: false };

      const check = await shipping.checkServiceability(input);
      expect(check.serviceable).toBe(true);
      expect(check.etaDays ?? 1).toBeGreaterThan(0);

      const rates = await shipping.getRates({ ...input, declaredValue: 100_000 });
      expect(rates.length).toBeGreaterThan(0);
      for (const rate of rates) {
        expect(Number.isInteger(rate.amount) && rate.amount >= 0).toBe(true);
        expect(rate.courierId).toBeTruthy();
      }
    });

    it('books a manual shipment from typed tracking details', async () => {
      const shipping = create();
      const input = {
        orderId: 'o1',
        orderNumber: 'SN-1',
        orderDate: new Date(),
        paymentMode: 'cod' as const,
        codAmount: 100,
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
        parcel,
        subTotal: 100,
      };
      const result = await shipping.createShipment({
        ...input,
        manual: { carrier: 'DTDC', trackingNumber: 'T1' },
      });
      expect(result).toMatchObject({ courierName: 'DTDC', awb: 'T1' });
      await expect(shipping.cancelShipment({ awb: 'T1' })).resolves.toBeUndefined();
    });

    it('does not serve an invalid PIN', async () => {
      const shipping = create();
      const input = { deliveryPincode: '012345', parcel, cod: true };
      expect(await shipping.checkServiceability(input)).toMatchObject({
        serviceable: false,
        codAvailable: false,
      });
      expect(await shipping.getRates({ ...input, declaredValue: 100 })).toEqual([]);
    });
  });
}

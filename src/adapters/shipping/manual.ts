/** Manual shipping: any valid PIN is serviceable and rates come from config.shipping.methods. */
import type { ShippingProvider } from '@/core/ports/shipping';
import { pincodeSchema } from '@/lib/india/validators';

type Options = {
  countries: string[];
  methods: { id: string; label: string; amount: number; etaDays?: number }[];
  codEnabled: boolean;
};

export function createManualShipping({
  countries,
  methods,
  codEnabled,
}: Options): ShippingProvider {
  const serviceable = (pincode: string) =>
    countries.includes('IN') && pincodeSchema.safeParse(pincode).success;

  return {
    id: 'manual',
    async checkServiceability({ deliveryPincode }) {
      const ok = serviceable(deliveryPincode);
      // The first method is the default at checkout, so it sets the estimate.
      return {
        serviceable: ok,
        codAvailable: ok && codEnabled,
        etaDays: ok ? (methods[0]?.etaDays ?? null) : null,
      };
    },
    async getRates({ deliveryPincode, cod }) {
      if (!serviceable(deliveryPincode) || (cod && !codEnabled)) return [];
      return methods.map((method) => ({
        courierId: method.id,
        courierName: method.label,
        amount: method.amount,
        etaDays: method.etaDays ?? null,
        codAvailable: codEnabled,
      }));
    },
  };
}

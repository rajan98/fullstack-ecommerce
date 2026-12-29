/** Printable address lines. Usage: addressLines(order.shippingAddress) */
import { getStateByGstCode } from './india/states';

export function addressLines(address: {
  fullName: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  stateCode: string;
  postalCode: string;
  phone: string;
}): string[] {
  const state = getStateByGstCode(address.stateCode)?.name ?? address.stateCode;
  return [
    address.fullName,
    [address.line1, address.line2].filter(Boolean).join(', '),
    address.landmark ? `Near ${address.landmark}` : '',
    `${address.city}, ${state} ${address.postalCode}`,
    `Phone: ${address.phone}`,
  ].filter(Boolean);
}

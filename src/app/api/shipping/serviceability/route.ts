/** Delivery check for a PIN code, used by the product page. */
import type { NextRequest } from 'next/server';
import { config } from '@/config';
import type { DeliveryEstimate } from '@/core/types';
import { addDaysInTz, formatDayMonth } from '@/lib/datetime';
import { pincodeSchema } from '@/lib/india/validators';
import { limitRequest, tooManyRequests } from '@/lib/rate-limit';
import { checkDelivery } from '@/modules/shipping/service';

export async function GET(request: NextRequest) {
  if (!config.shipping.pincodeCheck) return new Response('Not found', { status: 404 });
  const pincode = pincodeSchema.safeParse(request.nextUrl.searchParams.get('pincode') ?? '');
  if (!pincode.success) {
    return Response.json({ error: pincode.error.issues[0]!.message }, { status: 400 });
  }
  const wait = await limitRequest('pincode', request.headers);
  if (wait) return tooManyRequests(wait);

  const { serviceable, codAvailable, etaDays } = await checkDelivery({
    deliveryPincode: pincode.data,
    parcel: config.shipping.defaultParcel,
    cod: config.payments.cod.enabled,
  });
  const etaText =
    etaDays === null ? null : `Delivery by ${formatDayMonth(addDaysInTz(new Date(), etaDays))}`;
  return Response.json({ serviceable, codAvailable, etaText } satisfies DeliveryEstimate);
}

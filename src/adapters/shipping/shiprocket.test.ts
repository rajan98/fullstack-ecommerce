import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShiprocketShipping, type TokenStore } from './shiprocket';
import { mapShiprocketStatus } from './shiprocket-status';

function memoryTokens(initial: { token: string; expiresAt: Date } | null = null) {
  let saved = initial;
  const store: TokenStore = {
    get: async () => saved,
    set: async (token, expiresAt) => {
      saved = { token, expiresAt };
    },
  };
  return { store, current: () => saved };
}

type Reply = { status?: number; body: unknown };
type Call = { method: string; path: string; body: Record<string, unknown>; auth: string | null };

/** Fake the API: each handler answers requests whose path starts with its key. */
function fakeApi(handlers: Record<string, (call: Call) => Reply>) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = url.replace('https://apiv2.shiprocket.in/v1/external', '');
    const headers = init.headers as Record<string, string>;
    const call = {
      method: init.method!,
      path,
      body: init.body ? JSON.parse(init.body as string) : {},
      auth: headers.Authorization ?? null,
    };
    calls.push(call);
    const key = Object.keys(handlers).find((k) => path.startsWith(k));
    const { status = 200, body } = key ? handlers[key]!(call) : { status: 404, body: {} };
    return new Response(JSON.stringify(body), { status });
  });
  return calls;
}

const login = () => ({ body: { token: 'fresh' } });
const fresh = () => ({ token: 'saved', expiresAt: new Date(Date.now() + 5 * 86_400_000) });

const shiprocket = (tokens = memoryTokens(fresh()).store) =>
  createShiprocketShipping({
    email: 'api@example.com',
    password: 'secret',
    webhookToken: 'hook-token',
    pickupLocation: 'Warehouse',
    pickupPincode: '560001',
    courierSelection: 'recommended',
    codEnabled: true,
    tokenStore: tokens,
  });

const parcel = { weightGrams: 1250, lengthCm: 30, breadthCm: 25, heightCm: 5 };

const courier = (id: number, rate: number | string, days: string, cod = 1) => ({
  courier_company_id: id,
  courier_name: `Courier ${id}`,
  rate,
  cod,
  estimated_delivery_days: days,
});

const serviceable = () => ({
  body: {
    data: {
      available_courier_companies: [
        courier(1, 52.5, '5'),
        courier(2, 90, '2'),
        courier(3, 'N/A', '1'),
      ],
      recommended_courier_company_id: 2,
    },
  },
});

const orderInput = {
  orderId: 'o1',
  orderNumber: 'SN-000001',
  reference: 'SN-000001',
  orderDate: new Date('2026-12-29T05:00:00Z'),
  email: 'buyer@example.com',
  paymentMode: 'cod' as const,
  codAmount: 129_950,
  orderValue: 129_950,
  shippingAddress: {
    fullName: 'Asha Rani Rao',
    phone: '+919876543210',
    line1: '12 MG Road',
    city: 'Bengaluru',
    stateCode: '29',
    postalCode: '560001',
    country: 'IN',
  },
  items: [{ name: 'Tee', sku: 'TEE-M', quantity: 2, unitPrice: 59_900, hsn: '6109' }],
  parcel,
};

afterEach(() => vi.unstubAllGlobals());

describe('shiprocket tokens', () => {
  it('signs in when no token is saved and keeps it for days', async () => {
    const tokens = memoryTokens();
    const calls = fakeApi({ '/auth/login': login, '/courier/track': () => ({ body: {} }) });
    await shiprocket(tokens.store).track('AWB1');
    expect(calls.map((c) => c.path)).toEqual(['/auth/login', '/courier/track/awb/AWB1']);
    expect(calls[1]!.auth).toBe('Bearer fresh');
    expect(tokens.current()!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 8 * 86_400_000);
  });

  it('signs in again when the token expires within a day, or is refused', async () => {
    const soon = memoryTokens({ token: 'old', expiresAt: new Date(Date.now() + 3_600_000) });
    const calls = fakeApi({ '/auth/login': login, '/courier/track': () => ({ body: {} }) });
    await shiprocket(soon.store).track('AWB1');
    expect(calls[0]!.path).toBe('/auth/login');

    const retried = fakeApi({
      '/auth/login': login,
      '/courier/track': (call) =>
        call.auth === 'Bearer saved' ? { status: 401, body: {} } : { body: {} },
    });
    await shiprocket().track('AWB1');
    expect(retried.map((c) => c.auth)).toEqual(['Bearer saved', null, 'Bearer fresh']);
  });
});

describe('shiprocket quotes', () => {
  it('converts units, skips unpriced couriers and puts the recommended one first', async () => {
    const calls = fakeApi({ '/courier/serviceability': serviceable });
    const rates = await shiprocket().getRates({
      deliveryPincode: '110001',
      parcel,
      cod: false,
      declaredValue: 199_900,
    });
    expect(rates.map((r) => [r.courierId, r.amount, r.etaDays])).toEqual([
      ['2', 9000, 2],
      ['1', 5250, 5],
    ]);
    const query = new URLSearchParams(calls[0]!.path.split('?')[1]);
    expect(Object.fromEntries(query)).toMatchObject({
      pickup_postcode: '560001',
      delivery_postcode: '110001',
      weight: '1.25',
      declared_value: '1999',
      cod: '0',
    });
  });

  it('asks twice for COD and remembers the answers', async () => {
    const calls = fakeApi({
      '/courier/serviceability': ({ path }) =>
        path.includes('cod=1') ? { status: 404, body: {} } : serviceable(),
    });
    const provider = shiprocket();
    const input = { deliveryPincode: '110001', parcel, cod: true };
    const expected = { serviceable: true, codAvailable: false, etaDays: 2 };
    expect(await provider.checkServiceability(input)).toEqual(expected);
    expect(await provider.checkServiceability(input)).toEqual(expected);
    expect(calls).toHaveLength(2);
  });

  it('does not ask about an impossible PIN', async () => {
    const calls = fakeApi({});
    const check = await shiprocket().checkServiceability({
      deliveryPincode: '012345',
      parcel,
      cod: true,
    });
    expect(check.serviceable).toBe(false);
    expect(calls).toHaveLength(0);
  });
});

describe('shiprocket booking', () => {
  const api = (awb: Reply) =>
    fakeApi({
      '/orders/create/adhoc': () => ({
        body: { order_id: 111, shipment_id: 222, status: 'NEW', awb_code: null },
      }),
      '/courier/serviceability': serviceable,
      '/courier/assign/awb': () => awb,
    });

  it('sends rupees, kilograms and IST, then books the preferred courier', async () => {
    const calls = api({
      body: {
        awb_assign_status: 1,
        response: { data: { awb_code: 'SR123', courier_name: 'Delhivery' } },
      },
    });
    const result = await shiprocket().createShipment(orderInput);
    expect(result).toEqual({
      providerShipmentId: '222',
      providerOrderId: '111',
      awb: 'SR123',
      courierName: 'Delhivery',
      trackingUrl: 'https://shiprocket.co/tracking/SR123',
    });
    expect(calls[0]!.body).toMatchObject({
      order_id: 'SN-000001',
      order_date: '2026-12-29 10:30',
      pickup_location: 'Warehouse',
      billing_customer_name: 'Asha',
      billing_last_name: 'Rani Rao',
      billing_state: 'Karnataka',
      billing_phone: '9876543210',
      payment_method: 'COD',
      sub_total: 1299.5,
      weight: 1.25,
      order_items: [{ sku: 'TEE-M', units: 2, selling_price: 599, hsn: '6109' }],
    });
    expect(calls.at(-1)!.body).toEqual({ shipment_id: 222, is_return: 0, courier_id: 2 });
  });

  it('reports a refused booking that answers HTTP 200', async () => {
    api({ body: { awb_assign_status: 0, message: 'Recharge your wallet' } });
    await expect(shiprocket().createShipment(orderInput)).rejects.toThrow('Recharge your wallet');
  });

  it('treats an already queued pickup as booked, but not on a retry', async () => {
    const calls = fakeApi({
      '/courier/generate/pickup': () => ({
        status: 400,
        body: { message: 'Already in Pickup Queue.' },
      }),
    });
    const ref = { providerShipmentId: '222', awb: 'SR123' };
    await expect(shiprocket().schedulePickup(ref)).resolves.toEqual({ scheduledAt: null });
    await expect(shiprocket().schedulePickup(ref, true)).rejects.toThrow('Already in Pickup');
    expect(calls.at(-1)!.body).toEqual({ shipment_id: [222], status: 'retry' });
  });
});

describe('shiprocket tracking', () => {
  const headers = new Headers({ 'x-api-key': 'hook-token' });
  const payload = {
    awb: 'SR123',
    current_status_id: 15,
    shipment_status_id: 17,
    scans: [
      { date: '2026-12-29 09:00:00', activity: 'OFD', 'sr-status-label': 'OUT FOR DELIVERY' },
      { date: '2026-12-29 10:00:00', status: 'lpd', 'sr-status-label': 'NA' },
    ],
  };

  it('accepts only the saved token', () => {
    const provider = shiprocket();
    for (const bad of [new Headers(), new Headers({ 'x-api-key': 'hook-tokeX' })]) {
      expect(() => provider.parseWebhook(JSON.stringify(payload), bad)).toThrow(
        'Invalid webhook token',
      );
    }
  });

  it('reads the shipment status and IST scan times', () => {
    const update = shiprocket().parseWebhook(JSON.stringify(payload), headers);
    expect(update).toMatchObject({ awb: 'SR123', status: 'out_for_delivery' });
    expect(update!.events).toEqual([
      expect.objectContaining({ at: '2026-12-29T03:30:00.000Z', message: 'OFD' }),
      expect.objectContaining({ status: 'lpd' }),
    ]);
  });

  it('ignores the test call Shiprocket sends when the URL is saved', () => {
    const test = JSON.stringify({ awb: '123456', shipment_status_id: 7 });
    expect(shiprocket().parseWebhook(test, headers)).toBeNull();
  });

  it('returns null until the courier has scans', async () => {
    fakeApi({ '/courier/track': () => ({ body: { tracking_data: { track_status: 0 } } }) });
    await expect(shiprocket().track('SR123')).resolves.toBeNull();
  });

  it('maps status ids', () => {
    const cases = [1, 19, '42', 18, 17, 7, 8, 9, 46, 21, 16, 'NA'].map(mapShiprocketStatus);
    expect(cases).toEqual([
      'created',
      'pickup_scheduled',
      'picked_up',
      'in_transit',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'rto',
      'rto',
      'exception',
      null,
      null,
    ]);
  });
});

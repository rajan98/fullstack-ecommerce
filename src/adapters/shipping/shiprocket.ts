/**
 * Shiprocket adapter (apidocs.shiprocket.in). Money goes in and out in rupees, weight in kg and
 * times in IST; callers only see paise, grams and Dates. Shiprocket has no sandbox: every write
 * acts on the live account and booking a courier costs money.
 */
import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { AppError, UnauthorizedError, ValidationError } from '@/core/errors';
import type {
  CreateShipmentInput,
  RateQuote,
  RatesInput,
  ServiceabilityInput,
  ShipmentRef,
  ShippingProvider,
  TrackingUpdate,
} from '@/core/ports/shipping';
import type { TrackingEvent } from '@/core/types';
import { formatLocalDateTime } from '@/lib/datetime';
import { getStateByGstCode } from '@/lib/india/states';
import { pincodeSchema } from '@/lib/india/validators';
import { fromMinor, toMinor } from '@/lib/money';
import { mapShiprocketStatus } from './shiprocket-status';

const BASE_URL = 'https://apiv2.shiprocket.in/v1/external';
const TIMEOUT_MS = 15_000;
const QUOTE_TTL_MS = 10 * 60_000;
// Tokens live about 10 days; renew a day early.
const TOKEN_LIFETIME_MS = 9 * 24 * 3_600_000;
const TOKEN_MARGIN_MS = 24 * 3_600_000;

export type TokenStore = {
  get(): Promise<{ token: string; expiresAt: Date } | null>;
  set(token: string, expiresAt: Date): Promise<void>;
};

export type ShiprocketOptions = {
  email: string;
  password: string;
  webhookToken: string;
  pickupLocation: string;
  pickupPincode: string;
  courierSelection: 'recommended' | 'cheapest' | 'fastest';
  codEnabled: boolean;
  tokenStore: TokenStore;
};

class ShiprocketError extends AppError {
  constructor(message: string, status = 502) {
    super('SHIPPING_PROVIDER', `Shiprocket: ${message}`, status);
  }
}

type Json = Record<string, unknown>;

type Courier = {
  courier_company_id: number;
  courier_name: string;
  rate: number | string;
  cod?: number;
  blocked?: number;
  estimated_delivery_days?: string;
};

type Scan = {
  date?: string;
  activity?: string;
  location?: string;
  status?: string;
  'sr-status'?: string | number;
  'sr-status-label'?: string;
};

const text = (value: unknown) =>
  typeof value === 'string' && value !== 'NA' && value.trim() ? value.trim() : undefined;

/** Shiprocket timestamps are IST without an offset: "2026-09-04 11:30:00". */
function parseIst(value: unknown): Date | null {
  const local = text(value);
  if (!local) return null;
  const date = new Date(`${local.replace(' ', 'T')}+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toEvent(scan: Scan): TrackingEvent | null {
  const at = parseIst(scan.date);
  const status = text(scan['sr-status-label']) ?? text(scan.status) ?? text(scan.activity);
  if (!at || !status) return null;
  return {
    at: at.toISOString(),
    status,
    location: text(scan.location),
    message: text(scan.activity) ?? status,
  };
}

const events = (scans: unknown): TrackingEvent[] =>
  Array.isArray(scans) ? scans.flatMap((s) => toEvent(s as Scan) ?? []) : [];

function reason(body: Json): string {
  const errors = body.errors as Record<string, string[]> | undefined;
  const detail = errors && Object.values(errors).flat()[0];
  const data = (body.response as Json | undefined)?.data as Json | undefined;
  return (
    text(data?.awb_assign_error) ??
    text(detail) ??
    text(body.message) ??
    text(body.response) ??
    'The request failed'
  );
}

export function createShiprocketShipping(options: ShiprocketOptions): ShippingProvider {
  const quotes = new Map<string, { expires: number; result: Promise<Json> }>();

  async function send(path: string, init: { method: string; body?: unknown; token?: string }) {
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}${path}`, {
        method: init.method,
        headers: {
          'Content-Type': 'application/json',
          ...(init.token && { Authorization: `Bearer ${init.token}` }),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: 'no-store',
      });
    } catch {
      throw new ShiprocketError('could not be reached. Try again in a minute.');
    }
    const body = (await response.json().catch(() => ({}))) as Json;
    return { response, body };
  }

  async function login(): Promise<string> {
    const { response, body } = await send('/auth/login', {
      method: 'POST',
      body: { email: options.email, password: options.password },
    });
    const token = text(body.token);
    if (!response.ok || !token) throw new ShiprocketError(`sign-in failed (${reason(body)})`);
    await options.tokenStore.set(token, new Date(Date.now() + TOKEN_LIFETIME_MS));
    return token;
  }

  async function getToken(): Promise<string> {
    const stored = await options.tokenStore.get();
    if (stored && stored.expiresAt.getTime() - Date.now() > TOKEN_MARGIN_MS) return stored.token;
    return login();
  }

  async function call(path: string, method = 'GET', body?: unknown): Promise<Json> {
    let result = await send(path, { method, body, token: await getToken() });
    if (result.response.status === 401) {
      result = await send(path, { method, body, token: await login() });
    }
    const { response } = result;
    if (response.status === 429) throw new ShiprocketError('too many requests. Try again shortly.');
    if (!response.ok) throw new ShiprocketError(reason(result.body), response.status);
    return result.body;
  }

  /** Cached for a few minutes: the checkout asks again on every change. */
  function serviceability(params: Record<string, string>): Promise<Json> {
    const query = new URLSearchParams(params).toString();
    const cached = quotes.get(query);
    if (cached && cached.expires > Date.now()) return cached.result;
    if (quotes.size > 500) quotes.clear();
    const result = call(`/courier/serviceability/?${query}`).catch((error: unknown) => {
      // "No courier serviceable" comes back as 404.
      if (error instanceof ShiprocketError && error.status === 404) return {};
      quotes.delete(query);
      throw error;
    });
    quotes.set(query, { expires: Date.now() + QUOTE_TTL_MS, result });
    return result;
  }

  async function couriers(input: ServiceabilityInput, declaredValue?: number) {
    if (!pincodeSchema.safeParse(input.deliveryPincode).success) {
      return { list: [], recommended: undefined };
    }
    const { weightGrams, lengthCm, breadthCm, heightCm } = input.parcel;
    const body = await serviceability({
      pickup_postcode: options.pickupPincode,
      delivery_postcode: input.deliveryPincode,
      weight: String(weightGrams / 1000),
      length: String(lengthCm),
      breadth: String(breadthCm),
      height: String(heightCm),
      cod: input.cod ? '1' : '0',
      ...(declaredValue !== undefined && { declared_value: String(fromMinor(declaredValue)) }),
    });
    const data = (body.data ?? {}) as {
      available_courier_companies?: Courier[];
      recommended_courier_company_id?: number;
      shiprocket_recommended_courier_id?: number;
    };
    return {
      list: (data.available_courier_companies ?? []).filter((c) => !c.blocked),
      recommended: data.recommended_courier_company_id ?? data.shiprocket_recommended_courier_id,
    };
  }

  const etaDays = (courier: Courier | undefined) =>
    Number(courier?.estimated_delivery_days) || null;

  async function getRates(input: RatesInput): Promise<RateQuote[]> {
    const { list, recommended } = await couriers(input, input.declaredValue);
    const rates = list
      // Couriers without a rate card entry answer "N/A".
      .filter((c) => Number.isFinite(Number(c.rate)))
      .map((c) => ({
        courierId: String(c.courier_company_id),
        courierName: c.courier_name,
        amount: toMinor(Number(c.rate)),
        etaDays: etaDays(c),
        codAvailable: c.cod === 1,
      }));
    const days = (quote: RateQuote) => quote.etaDays ?? Number.MAX_SAFE_INTEGER;
    if (options.courierSelection === 'cheapest') return rates.sort((a, b) => a.amount - b.amount);
    if (options.courierSelection === 'fastest') {
      return rates.sort((a, b) => days(a) - days(b) || a.amount - b.amount);
    }
    const preferred = String(recommended);
    return rates.sort(
      (a, b) => Number(b.courierId === preferred) - Number(a.courierId === preferred),
    );
  }

  function orderBody(input: CreateShipmentInput) {
    const address = input.shippingAddress;
    const [firstName = '', ...rest] = address.fullName.trim().split(/\s+/);
    const state = getStateByGstCode(address.stateCode);
    if (!state) throw new ValidationError('The delivery state is not recognised');
    return {
      order_id: input.reference,
      order_date: formatLocalDateTime(input.orderDate),
      pickup_location: options.pickupLocation,
      billing_customer_name: firstName,
      billing_last_name: rest.join(' '),
      billing_address: address.line1,
      billing_address_2: [address.line2, address.landmark].filter(Boolean).join(', '),
      billing_city: address.city,
      billing_pincode: address.postalCode,
      billing_state: state.name,
      billing_country: 'India',
      billing_email: input.email,
      billing_phone: address.phone.replace(/\D/g, '').slice(-10),
      shipping_is_billing: true,
      payment_method: input.paymentMode === 'cod' ? 'COD' : 'Prepaid',
      order_items: input.items.map((item) => ({
        name: item.name,
        sku: item.sku,
        units: item.quantity,
        selling_price: fromMinor(item.unitPrice),
        ...(item.hsn && { hsn: item.hsn }),
      })),
      // Shiprocket collects sub_total on COD, so it must be exactly what the buyer owes.
      sub_total: fromMinor(input.paymentMode === 'cod' ? input.codAmount : input.orderValue),
      length: input.parcel.lengthCm,
      breadth: input.parcel.breadthCm,
      height: input.parcel.heightCm,
      weight: input.parcel.weightGrams / 1000,
    };
  }

  return {
    id: 'shiprocket',
    automated: true,

    async checkServiceability(input) {
      const prepaid = await couriers({ ...input, cod: false });
      const serviceable = prepaid.list.length > 0;
      let codAvailable = false;
      if (serviceable && input.cod && options.codEnabled) {
        codAvailable = (await couriers({ ...input, cod: true })).list.length > 0;
      }
      const preferred =
        prepaid.list.find((c) => c.courier_company_id === prepaid.recommended) ?? prepaid.list[0];
      return { serviceable, codAvailable, etaDays: etaDays(preferred) };
    },

    getRates,

    /**
     * Creates the Shiprocket order, then books a courier. Repeating it with the same reference is
     * safe: Shiprocket returns the existing order, and an assigned AWB is reused.
     */
    async createShipment(input) {
      const created = await call('/orders/create/adhoc', 'POST', orderBody(input));
      const shipmentId = Number(created.shipment_id);
      if (!created.order_id || !shipmentId) throw new ShiprocketError(reason(created));
      if (/cancel/i.test(String(created.status))) {
        throw new ShiprocketError(`order ${input.reference} was already cancelled there`);
      }

      let awb = text(created.awb_code);
      let courierName = text(created.courier_name);
      if (!awb) {
        const cod = input.paymentMode === 'cod';
        const courierId =
          input.courierId ??
          (
            await getRates({
              deliveryPincode: input.shippingAddress.postalCode,
              parcel: input.parcel,
              cod,
              declaredValue: input.orderValue,
            })
          )[0]?.courierId;
        const assigned = await call('/courier/assign/awb', 'POST', {
          shipment_id: shipmentId,
          is_return: 0,
          ...(courierId && { courier_id: Number(courierId) }),
        });
        // Failures (e.g. low wallet balance) still answer HTTP 200.
        const data = (assigned.response as Json | undefined)?.data as Json | undefined;
        awb = text(data?.awb_code);
        if (assigned.awb_assign_status !== 1 || !awb) {
          throw new ShiprocketError(reason(assigned));
        }
        courierName = text(data?.courier_name);
      }

      return {
        providerShipmentId: String(shipmentId),
        providerOrderId: String(created.order_id),
        awb,
        courierName: courierName ?? 'Shiprocket',
        trackingUrl: `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`,
      };
    },

    async schedulePickup({ providerShipmentId }: ShipmentRef, retry = false) {
      let result: Json;
      try {
        result = await call('/courier/generate/pickup', 'POST', {
          shipment_id: [Number(providerShipmentId)],
          ...(retry && { status: 'retry' }),
        });
      } catch (error) {
        // Fine for a first request, but a retry that changed nothing must be reported.
        if (!retry && error instanceof AppError && /already in pickup queue/i.test(error.message)) {
          return { scheduledAt: null };
        }
        throw error;
      }
      // Retries are processed in the background and may answer without a pickup_status.
      if (retry ? result.pickup_status === 0 : result.pickup_status !== 1) {
        throw new ShiprocketError(reason(result));
      }
      const response = result.response as Json | undefined;
      return { scheduledAt: parseIst(response?.pickup_scheduled_date) };
    },

    async getLabelUrl(shipments) {
      const result = await call('/courier/generate/label', 'POST', {
        shipment_id: shipments.map((s) => Number(s.providerShipmentId)),
      });
      const url = text(result.label_url);
      if (result.label_created !== 1 || !url) throw new ShiprocketError(reason(result));
      return url;
    },

    async track(awb) {
      const body = await call(`/courier/track/awb/${encodeURIComponent(awb)}`);
      const data = (body.tracking_data ?? {}) as Json;
      // 0 means "no scans yet" (or an AWB that was cancelled).
      if (data.track_status !== 1) return null;
      return {
        awb,
        status: mapShiprocketStatus(data.shipment_status),
        events: events(data.shipment_track_activities),
      };
    },

    parseWebhook(rawBody, headers): TrackingUpdate | null {
      const received = Buffer.from(headers.get('x-api-key') ?? '');
      const expected = Buffer.from(options.webhookToken);
      if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
        throw new UnauthorizedError('Invalid webhook token');
      }
      let body: Json;
      try {
        body = JSON.parse(rawBody) as Json;
      } catch {
        throw new ValidationError('Invalid webhook body');
      }
      const awb = String(body.awb ?? '').trim();
      // Saving the webhook in Shiprocket sends a test with AWB 123456.
      if (!awb || awb === '123456') return null;
      return {
        awb,
        status: mapShiprocketStatus(body.shipment_status_id),
        events: events(body.scans),
      };
    },

    async cancelShipment({ providerOrderId }) {
      if (!providerOrderId) return;
      await call('/orders/cancel', 'POST', { ids: [Number(providerOrderId)] });
    },

    async checkSetup() {
      const body = await call('/settings/company/pickup');
      const data = body.data as { shipping_address?: { pickup_location?: string }[] } | undefined;
      const names = (data?.shipping_address ?? []).map((a) => a.pickup_location);
      if (!names.includes(options.pickupLocation)) {
        throw new ShiprocketError(
          `no pickup location named "${options.pickupLocation}" (found: ${names.join(', ') || 'none'})`,
        );
      }
    },
  };
}

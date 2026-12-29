'use client';

/**
 * Single-page checkout. The server computes every amount shown (previewCheckoutAction) and again
 * when the order is placed; `expectedTotal` only guards against showing a stale price.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { useForm, useWatch, type FieldPath } from 'react-hook-form';
import { toast } from 'sonner';
import { AddressForm } from '@/components/shared/forms/AddressForm';
import { FormInput, FormTextarea } from '@/components/shared/forms/FormInput';
import { FormCheckbox } from '@/components/shared/forms/FormSelect';
import { GstinInput, PhoneInput } from '@/components/shared/forms/IndiaInputs';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { track } from '@/lib/analytics';
import { formatDayMonth, addDaysInTz } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { priceSummary } from '@/lib/price-summary';
import { safely } from '@/lib/safely';
import { withoutKeys } from '@/lib/utils';
import { CouponBox } from '@/modules/coupons/components/storefront/CouponBox';
import { placeOrderAction, previewCheckoutAction } from '../actions';
import { checkoutSchema, type CheckoutData, type CheckoutInput } from '../schemas';
import type { CheckoutQuote } from '../service';
import { ChoiceList } from './ChoiceList';
import { OrderItemList } from './OrderItemList';
import { PriceDetails } from './PriceDetails';

type Address = CheckoutInput['shippingAddress'];
export type SavedAddress = Address & { id: string; label: string | null; gstin: string | null };

const NEW_ADDRESS = 'new';
const PINCODE = /^[1-9]\d{5}$/;

const emptyAddress = (): Address => ({
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  stateCode: '',
  postalCode: '',
  country: config.shipping.countries[0]!,
});

const toFields = (address: SavedAddress): Address => withoutKeys(address, ['id', 'label', 'gstin']);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function CheckoutForm({
  attemptId,
  quote: initialQuote,
  addresses,
  contact,
  signedIn,
}: {
  attemptId: string;
  quote: CheckoutQuote;
  addresses: SavedAddress[];
  contact: { email: string; phone: string };
  signedIn: boolean;
}) {
  const saved = addresses[0];
  const [quote, setQuote] = useState(initialQuote);
  const [addressId, setAddressId] = useState(saved?.id ?? NEW_ADDRESS);
  const [quoting, setQuoting] = useState(false);
  const [placing, startPlacing] = useTransition();

  const form = useForm<CheckoutInput, unknown, CheckoutData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      attemptId,
      email: contact.email,
      phone: contact.phone,
      shippingAddress: saved ? toFields(saved) : emptyAddress(),
      billingSameAsShipping: true,
      billingAddress: emptyAddress(),
      gstin: saved?.gstin ?? '',
      shippingMethodId: initialQuote.shippingMethodId ?? '',
      paymentMethod: initialQuote.paymentMethod ?? undefined,
      note: '',
      saveAddress: signedIn && !saved,
      expectedTotal: initialQuote.totals.total,
    },
  });
  const { control, setValue } = form;
  const [stateCode, postalCode, shippingMethodId, paymentMethod, billingSame] = useWatch({
    control,
    name: [
      'shippingAddress.stateCode',
      'shippingAddress.postalCode',
      'shippingMethodId',
      'paymentMethod',
      'billingSameAsShipping',
    ],
  });
  const pincode = PINCODE.test(postalCode) ? postalCode : undefined;

  // Re-price whenever a choice that changes the amounts changes.
  const selection = JSON.stringify({
    stateCode: stateCode || undefined,
    pincode,
    shippingMethodId: shippingMethodId || undefined,
    paymentMethod: paymentMethod || undefined,
  });
  const quoted = useRef(selection);
  const latestRequest = useRef(0);

  // Fetch a quote for the current choices and apply it; the latest request wins.
  const requote = useCallback(
    async (choices: string) => {
      quoted.current = choices;
      const request = ++latestRequest.current;
      setQuoting(true);
      const result = await safely(previewCheckoutAction(JSON.parse(choices)));
      if (request !== latestRequest.current) return;
      setQuoting(false);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setQuote(result.data);
      setValue('attemptId', result.data.attemptId);
      setValue('shippingMethodId', result.data.shippingMethodId ?? '');
      if (result.data.paymentMethod) setValue('paymentMethod', result.data.paymentMethod);
      setValue('expectedTotal', result.data.totals.total);
    },
    [setValue],
  );

  useEffect(() => {
    if (selection !== quoted.current) void requote(selection);
  }, [selection, requote]);

  // Next.js keeps left pages alive (Activity) and re-runs effects when they're shown again. The
  // cart may have changed or been ordered by then.
  const shownBefore = useRef(false);
  const onShow = useEffectEvent(() => {
    if (shownBefore.current) void requote(selection);
    else track('begin_checkout', { value: initialQuote.totals.total });
    shownBefore.current = true;
  });
  useEffect(() => onShow(), []);

  function chooseAddress(id: string) {
    setAddressId(id);
    const address = addresses.find((a) => a.id === id);
    setValue('shippingAddress', address ? toFields(address) : emptyAddress(), {
      shouldValidate: form.formState.isSubmitted,
    });
    setValue('gstin', address?.gstin ?? '');
    setValue('saveAddress', signedIn && !address);
  }

  function placeOrder() {
    startPlacing(async () => {
      // Redirects to the order page on success.
      const result = await safely(placeOrderAction(form.getValues()));
      if (result.ok) return;
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as FieldPath<CheckoutInput>, { message: messages[0] });
      }
      toast.error(result.error);
      // Prices or stock may have changed.
      await requote(selection);
    });
  }

  const unavailable = quote.lines.some((line) => !line.available);
  const blocked =
    unavailable || quote.serviceable === false || !quote.paymentMethod || !quote.shippingMethodId;
  const summary = priceSummary({ ...quote.totals, pricesIncludeTax: quote.pricesIncludeTax });
  const selectedPayment = quote.paymentMethods.find((m) => m.id === quote.paymentMethod);

  return (
    <form
      onSubmit={(event) =>
        void form.handleSubmit(placeOrder, () =>
          toast.error('Please check the highlighted fields'),
        )(event)
      }
      noValidate
      className="grid gap-6 lg:grid-cols-[1fr_22rem]"
    >
      <details className="rounded-lg border p-4 lg:hidden">
        <summary className="cursor-pointer font-semibold">
          Price details · {formatMoney(quote.totals.total)}
        </summary>
        <div className="mt-3">
          <PriceDetails summary={summary} />
        </div>
      </details>

      <div className="min-w-0 space-y-6">
        <Section title="Contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              control={control}
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              description="Your order confirmation is sent here."
            />
            <PhoneInput control={control} name="phone" label="Mobile number" />
          </div>
        </Section>

        <Section title="Delivery address">
          {addresses.length > 0 && (
            <ChoiceList
              label="Saved addresses"
              value={addressId}
              onChange={chooseAddress}
              choices={[
                ...addresses.map((a) => ({
                  value: a.id,
                  label: a.label ? `${a.fullName} (${a.label})` : a.fullName,
                  hint: `${a.line1}, ${a.city} ${a.postalCode}`,
                })),
                { value: NEW_ADDRESS, label: 'Deliver to a new address' },
              ]}
            />
          )}
          {/* Saved addresses are still validated; show the fields when one needs fixing. */}
          {(addressId === NEW_ADDRESS || form.formState.errors.shippingAddress) && (
            <AddressForm control={control} prefix="shippingAddress" extras={false} />
          )}
          {quote.serviceable === false && (
            <p role="alert" className="text-sm text-destructive">
              We don’t deliver to PIN code {postalCode} yet.
            </p>
          )}
          {signedIn && addressId === NEW_ADDRESS && (
            <FormCheckbox
              control={control}
              name="saveAddress"
              label="Save this address to my account"
            />
          )}
        </Section>

        <Section title="Billing">
          <FormCheckbox
            control={control}
            name="billingSameAsShipping"
            label="Billing address is the same as the delivery address"
          />
          {!billingSame && <AddressForm control={control} prefix="billingAddress" extras={false} />}
          {config.localization.country === 'IN' && (
            <GstinInput
              control={control}
              name="gstin"
              label="GSTIN (optional, for business purchases)"
            />
          )}
        </Section>

        <Section title="Delivery method">
          {quote.shippingOptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No delivery options for this address.</p>
          ) : (
            <ChoiceList
              label="Delivery method"
              value={shippingMethodId}
              onChange={(value) => setValue('shippingMethodId', value)}
              choices={quote.shippingOptions.map((option) => ({
                value: option.id,
                label: option.label,
                hint:
                  option.etaDays && pincode
                    ? `Arrives by ${formatDayMonth(addDaysInTz(new Date(), option.etaDays))}`
                    : undefined,
                aside: <span>{option.price === 0 ? 'Free' : formatMoney(option.price)}</span>,
              }))}
            />
          )}
        </Section>

        <Section title="Payment">
          <ChoiceList
            label="Payment method"
            value={paymentMethod ?? ''}
            onChange={(value) => setValue('paymentMethod', value as CheckoutInput['paymentMethod'])}
            choices={quote.paymentMethods.map((method) => ({
              value: method.id,
              label: method.label,
              disabled: Boolean(method.disabledReason),
              hint:
                method.disabledReason ??
                (method.fee > 0 ? `${formatMoney(method.fee)} fee applies` : undefined),
            }))}
          />
        </Section>

        <FormTextarea control={control} name="note" label="Order note (optional)" rows={2} />
      </div>

      <aside className="h-fit space-y-4 rounded-lg border p-4 lg:sticky lg:top-20">
        <h2 className="font-semibold">Your order</h2>
        <OrderItemList items={quote.lines} />
        {isEnabled('coupons') && (
          <CouponBox coupon={quote.coupon} onChange={() => requote(selection)} />
        )}
        <div className="hidden lg:block">
          <PriceDetails summary={summary} />
        </div>
        {unavailable && (
          <p className="text-sm text-destructive">
            Some items can’t be bought.{' '}
            <Link href="/cart" className="underline">
              Update your cart
            </Link>
            .
          </p>
        )}
        <SubmitButton
          size="lg"
          className="w-full"
          pending={placing}
          disabled={placing || quoting || blocked}
        >
          {selectedPayment?.id === 'cod' ? 'Place order' : 'Continue to payment'} ·{' '}
          {formatMoney(quote.totals.total)}
        </SubmitButton>
      </aside>
    </form>
  );
}

/** Checkout form and quote input, shared by the browser and the actions. */
import { z } from 'zod';
import { PAYMENT_METHOD_IDS } from '@/config/schema';
import {
  addressSchema,
  emailSchema,
  optionalGstinSchema,
  phoneSchema,
  uuidSchema,
} from '@/lib/validation';

export const deliveryAddressSchema = addressSchema.omit({ label: true, gstin: true });
export type DeliveryAddressInput = z.input<typeof deliveryAddressSchema>;

export const checkoutSchema = z
  .object({
    /** New per checkout page; a double submit creates one order. */
    attemptId: uuidSchema,
    email: emailSchema,
    phone: phoneSchema,
    shippingAddress: deliveryAddressSchema,
    billingSameAsShipping: z.boolean(),
    /** Checked only when it differs from the delivery address. */
    billingAddress: z.custom<DeliveryAddressInput>(),
    gstin: optionalGstinSchema,
    shippingMethodId: z.string().min(1, 'Choose a delivery method'),
    paymentMethod: z.enum(PAYMENT_METHOD_IDS, 'Choose how to pay'),
    note: z.string().trim().max(500, 'Use at most 500 characters').default(''),
    saveAddress: z.boolean(),
    /** The total shown to the buyer; the order is refused if the real total differs. */
    expectedTotal: z.number().int().nonnegative(),
  })
  .transform((data, ctx) => {
    if (data.billingSameAsShipping) return { ...data, billingAddress: data.shippingAddress };
    const billing = deliveryAddressSchema.safeParse(data.billingAddress);
    if (!billing.success) {
      for (const issue of billing.error.issues) {
        ctx.addIssue({
          code: 'custom',
          message: issue.message,
          path: ['billingAddress', ...issue.path],
        });
      }
      return z.NEVER;
    }
    return { ...data, billingAddress: billing.data };
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

export const quoteSchema = z.object({
  stateCode: z.string().max(2).optional(),
  pincode: z
    .string()
    .regex(/^[1-9]\d{5}$/)
    .optional(),
  shippingMethodId: z.string().max(100).optional(),
  paymentMethod: z.enum(PAYMENT_METHOD_IDS).optional(),
});
export type QuoteSelection = z.output<typeof quoteSchema>;

export const orderNumberSchema = z.object({ orderNumber: z.string().min(1).max(30) });

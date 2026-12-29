/** Zod schemas for profile and address forms; shared by forms and actions. */
import { z } from 'zod';
import { addressSchema, optionalPhoneSchema, uuidSchema } from '@/lib/validation';

export const addressFormSchema = addressSchema.extend({
  isDefaultShipping: z.boolean(),
  isDefaultBilling: z.boolean(),
});

export type AddressFormValues = z.input<typeof addressFormSchema>;
export type AddressData = z.output<typeof addressFormSchema>;

export const updateAddressSchema = addressFormSchema.extend({ id: uuidSchema });
export const addressIdSchema = z.object({ id: uuidSchema });
export const defaultAddressSchema = z.object({
  id: uuidSchema,
  kind: z.enum(['shipping', 'billing']),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  phone: optionalPhoneSchema,
});

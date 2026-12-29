'use client';

import { useRouter } from 'next/navigation';
import { Controller, useWatch } from 'react-hook-form';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { FormSection } from '@/components/shared/admin/FormSection';
import { FormInput, FormNumberInput } from '@/components/shared/forms/FormInput';
import { FormCheckbox, FormSelect } from '@/components/shared/forms/FormSelect';
import { MoneyInput } from '@/components/shared/forms/MoneyInput';
import { SubmitButton } from '@/components/shared/forms/SubmitButton';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useActionForm } from '@/hooks/useActionForm';
import { createCouponAction, deleteCouponAction, updateCouponAction } from '../../actions';
import { COUPON_TYPE_LABELS, COUPON_TYPES } from '../../labels';
import { couponSchema, type CouponFormValues } from '../../schemas';

export type CategoryChoice = { id: string; name: string; depth: number };

const emptyCoupon: CouponFormValues = {
  code: '',
  description: '',
  type: 'percent',
  value: null,
  minSubtotal: null,
  maxDiscount: null,
  usageLimit: null,
  usageLimitPerCustomer: 1,
  appliesTo: 'all',
  categoryIds: [],
  startsOn: '',
  endsOn: '',
  isActive: true,
};

type Props = {
  id?: string;
  values?: CouponFormValues;
  categories: CategoryChoice[];
  /** Coupons never used can be deleted. */
  deletable?: boolean;
};

export function CouponForm({ id, values = emptyCoupon, categories, deletable }: Props) {
  const router = useRouter();
  const { form, submit, pending } = useActionForm({
    schema: couponSchema,
    defaultValues: values,
    action: (input) => (id ? updateCouponAction({ ...input, id }) : createCouponAction(input)),
    successMessage: id ? 'Coupon saved' : 'Coupon created',
    onSuccess: () => {
      if (!id) form.reset(emptyCoupon);
      router.push('/admin/coupons');
    },
  });
  const [type, appliesTo] = useWatch({ control: form.control, name: ['type', 'appliesTo'] });

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={submit} className="space-y-6" noValidate>
        <FormSection title="Coupon">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              control={form.control}
              name="code"
              label="Code"
              description="Buyers type this at checkout."
              autoCapitalize="characters"
            />
            <FormInput control={form.control} name="description" label="Note (optional)" />
            <FormSelect
              control={form.control}
              name="type"
              label="Discount"
              options={COUPON_TYPES.map((value) => ({ value, label: COUPON_TYPE_LABELS[value] }))}
              onValueChange={() => form.setValue('value', null)}
            />
            {type === 'percent' && (
              <FormNumberInput
                key="percent"
                control={form.control}
                name="value"
                label="Percent off"
                min={1}
                max={100}
              />
            )}
            {type === 'fixed' && (
              <MoneyInput key="fixed" control={form.control} name="value" label="Amount off" />
            )}
            {type === 'percent' && (
              <MoneyInput
                control={form.control}
                name="maxDiscount"
                label="Maximum discount (optional)"
              />
            )}
          </div>
        </FormSection>

        <FormSection title="Limits (optional)">
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput control={form.control} name="minSubtotal" label="Minimum order subtotal" />
            <FormNumberInput control={form.control} name="usageLimit" label="Total uses" min={1} />
            <FormNumberInput
              control={form.control}
              name="usageLimitPerCustomer"
              label="Uses per customer"
              min={1}
            />
            <div />
            <FormInput control={form.control} name="startsOn" label="First day" type="date" />
            <FormInput control={form.control} name="endsOn" label="Last day" type="date" />
          </div>
          <FormCheckbox control={form.control} name="isActive" label="Active" />
        </FormSection>

        <FormSection title="Products">
          <FormSelect
            control={form.control}
            name="appliesTo"
            label="Applies to"
            options={[
              { value: 'all', label: 'Everything' },
              { value: 'categories', label: 'Chosen categories' },
            ]}
          />
          {appliesTo === 'categories' && (
            <Controller
              control={form.control}
              name="categoryIds"
              render={({ field, fieldState }) => (
                <fieldset className="max-h-72 space-y-2 overflow-y-auto rounded-md border p-3">
                  <legend className="px-1 text-sm font-medium">
                    Categories (with their subcategories)
                  </legend>
                  {categories.map((category) => (
                    <label
                      key={category.id}
                      className="flex items-center gap-2 text-sm"
                      style={{ paddingLeft: `${category.depth * 1.25}rem` }}
                    >
                      <Checkbox
                        checked={field.value.includes(category.id)}
                        onCheckedChange={(on) =>
                          field.onChange(
                            on === true
                              ? [...field.value, category.id]
                              : field.value.filter((c) => c !== category.id),
                          )
                        }
                      />
                      {category.name}
                    </label>
                  ))}
                  {fieldState.error && (
                    <p role="alert" className="text-sm text-destructive">
                      {fieldState.error.message}
                    </p>
                  )}
                </fieldset>
              )}
            />
          )}
        </FormSection>

        <SubmitButton pending={pending}>{id ? 'Save coupon' : 'Create coupon'}</SubmitButton>
      </form>

      {id && deletable && (
        <ActionDialog
          trigger={<Button variant="outline">Delete coupon</Button>}
          title="Delete this coupon?"
          description="It was never used, so nothing else changes."
          action={async (input) => {
            const result = await deleteCouponAction(input);
            if (result.ok) router.push('/admin/coupons');
            return result;
          }}
          values={{ id }}
          submitLabel="Delete"
          successMessage="Coupon deleted"
          destructive
        >
          {null}
        </ActionDialog>
      )}
    </div>
  );
}

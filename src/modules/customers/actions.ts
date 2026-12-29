'use server';

/** Profile and address mutations for the signed-in customer. */
import { revalidatePath } from 'next/cache';
import { defineAction } from '@/lib/action';
import {
  addressFormSchema,
  addressIdSchema,
  defaultAddressSchema,
  profileSchema,
  updateAddressSchema,
} from './schemas';
import {
  createAddress,
  deleteAddress,
  setDefaultAddress,
  updateAddress,
  updateProfile,
} from './service';

const refreshAddresses = () => revalidatePath('/account/addresses');

export const updateProfileAction = defineAction(
  { schema: profileSchema },
  async (input, { user }) => {
    await updateProfile(user!.id, input);
    revalidatePath('/account', 'layout'); // the header shows the name too
  },
);

export const createAddressAction = defineAction(
  { schema: addressFormSchema },
  async (input, { user }) => {
    await createAddress(user!.id, input);
    refreshAddresses();
  },
);

export const updateAddressAction = defineAction(
  { schema: updateAddressSchema },
  async ({ id, ...data }, { user }) => {
    await updateAddress(user!.id, id, data);
    refreshAddresses();
  },
);

export const deleteAddressAction = defineAction(
  { schema: addressIdSchema },
  async ({ id }, { user }) => {
    await deleteAddress(user!.id, id);
    refreshAddresses();
  },
);

export const setDefaultAddressAction = defineAction(
  { schema: defaultAddressSchema },
  async ({ id, kind }, { user }) => {
    await setDefaultAddress(user!.id, id, kind);
    refreshAddresses();
  },
);

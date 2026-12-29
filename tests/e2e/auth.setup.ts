import { expect, test as setup } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_STATE } from './support/data';

setup('sign in as admin', async ({ request, baseURL }) => {
  const response = await request.post('/api/auth/sign-in/email', {
    data: { email: ADMIN_EMAIL, password: process.env.E2E_PASSWORD },
    headers: { origin: baseURL! },
  });
  expect(response.ok()).toBeTruthy();
  await request.storageState({ path: ADMIN_STATE });
});

import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// Vendor SDKs belong behind the ports in src/adapters (AGENTS.md §5).
// A regex matches package names only, not local files such as adapters/payment/razorpay.
const vendorSdks = {
  regex: '^(@supabase/|@google-cloud/|@aws-sdk/|(stripe|resend|razorpay|nodemailer)(/|$))',
  message:
    'Use vendor SDKs only inside src/adapters/** (call getStorage(), getPayment() … instead).',
};

const dbImports = {
  group: ['@/db', '@/db/*'],
  message: 'UI code must not query the database; call a module service or action.',
};

// Dates and money must use the store's locale, currency and time zone (AGENTS.md §5).
const localFormatting = [
  'MemberExpression[property.name=/^toLocale(Date|Time)?String$/]',
  "NewExpression[callee.object.name='Intl']",
].map((selector) => ({
  selector,
  message: 'Format with src/lib/money.ts or src/lib/datetime.ts.',
}));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/money.ts', 'src/lib/datetime.ts', '**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...localFormatting] },
  },
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    ignores: ['src/adapters/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [vendorSdks] }] },
  },
  {
    // A later block replaces the rule options, so the vendor pattern is repeated.
    files: ['src/components/**', 'src/hooks/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [vendorSdks, dbImports] }] },
  },
  {
    // Playwright fixtures call `use()`, which isn't the React hook.
    files: ['tests/e2e/**'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'test-results/**',
    'playwright-report/**',
  ]),
]);

export default eslintConfig;

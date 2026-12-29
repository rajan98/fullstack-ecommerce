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

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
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
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
  ]),
]);

export default eslintConfig;

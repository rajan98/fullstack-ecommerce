/** Read-only view of site.config.ts and provider health. Secrets are only reported as set or not. */
import Image from 'next/image';
import type { ReactNode } from 'react';
import { StatusBadge, type StatusTone } from '@/components/shared/admin/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { config } from '@/config';
import { env } from '@/config/env';
import { formatMoney } from '@/lib/money';
import { humanize } from '@/lib/utils';
import { paymentMethodLabel } from '@/modules/orders/labels';
import { checkDatabase, checkEmail, checkShipping, checkStorage } from '../health';

function Section({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[10rem_1fr] gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

const badge = (text: string, tone: StatusTone) => <StatusBadge tone={tone}>{text}</StatusBadge>;
const onOff = (on: boolean) => badge(on ? 'On' : 'Off', on ? 'success' : 'neutral');
const health = (ok: boolean, detail = '') =>
  badge(ok ? `✓ Working${detail}` : '✗ Not working', ok ? 'success' : 'danger');

function razorpayStatus() {
  const { enabled } = config.payments.razorpay;
  const id = env.RAZORPAY_KEY_ID;
  const configured = id && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET;
  const mode = id?.startsWith('rzp_live_') ? 'live keys' : 'test keys';
  if (!configured)
    return badge(`✗ Keys not set${enabled ? '' : ' (off)'}`, enabled ? 'danger' : 'neutral');
  return badge(`✓ ${mode}${enabled ? '' : ' (off)'}`, mode === 'live keys' ? 'success' : 'warning');
}

async function providerRows(): Promise<[string, ReactNode][]> {
  const [database, storage, email, shipping] = await Promise.all([
    checkDatabase(),
    checkStorage(),
    checkEmail(),
    checkShipping(),
  ]);
  const shiprocket =
    env.SHIPROCKET_EMAIL && env.SHIPROCKET_PASSWORD && env.SHIPROCKET_WEBHOOK_TOKEN;
  return [
    ['Database', health(database)],
    [`Storage (${config.providers.storage})`, health(storage)],
    [
      `Email (${config.providers.email})`,
      config.providers.email === 'console'
        ? badge('Not sent: written to .emails/', 'warning')
        : health(email),
    ],
    [`Shipping (${config.providers.shipping})`, health(shipping)],
    ['Razorpay', razorpayStatus()],
    ['Shiprocket', badge(shiprocket ? '✓ Credentials set' : 'Not configured', 'neutral')],
    [
      'Cron secret',
      badge(env.CRON_SECRET ? '✓ Set' : '✗ Not set', env.CRON_SECRET ? 'success' : 'warning'),
    ],
  ];
}

export async function Settings() {
  const { site, contact, legal, localization, theme, tax, shipping, payments, features } = config;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Providers" rows={await providerRows()} />
      <Section
        title="Branding"
        rows={[
          ['Name', site.name],
          ['Tagline', site.tagline],
          ['Website', site.url],
          [
            'Logo',
            <Image
              key="logo"
              src={site.logo.light}
              alt={site.logo.alt}
              width={site.logo.width}
              height={site.logo.height}
              unoptimized
            />,
          ],
          [
            'Colors',
            <span key="colors" className="flex flex-wrap gap-2">
              {Object.entries(theme.colors).map(([name, color]) => (
                <span key={name} className="flex items-center gap-1">
                  <span className="size-4 rounded border" style={{ background: color }} />
                  {humanize(name)} {color}
                </span>
              ))}
            </span>,
          ],
          ['Font', theme.font],
        ]}
      />
      <Section
        title="Contact and legal"
        rows={[
          ['Support email', contact.email],
          ['Phone', contact.phone],
          ['Business name', legal.businessName],
          ['Registered address', legal.registeredAddress],
          ['Grievance officer', `${legal.grievanceOfficer.name} (${legal.grievanceOfficer.email})`],
          ['Order notifications', config.notifications.adminEmails.join(', ')],
        ]}
      />
      <Section
        title="Localization"
        rows={[
          ['Country', localization.country],
          ['Currency', localization.currency],
          ['Locale', localization.locale],
          ['Time zone', localization.timezone],
        ]}
      />
      <Section
        title="Tax"
        rows={[
          ['Mode', tax.mode.toUpperCase()],
          ['Prices include tax', tax.pricesIncludeTax ? 'Yes' : 'No'],
          ['GSTIN', tax.gst.gstin || 'Not registered'],
          ['State code', tax.gst.stateCode],
          ...Object.entries(tax.gst.classes).map(([, c]): [string, ReactNode] => [
            `${c.label} (HSN ${c.hsn})`,
            c.slabs
              .map((s) =>
                s.upToUnitValue === undefined
                  ? `${s.rate}% above`
                  : `${s.rate}% up to ${formatMoney(s.upToUnitValue)}`,
              )
              .join(', '),
          ]),
        ]}
      />
      <Section
        title="Shipping and payments"
        rows={[
          ['Delivers to', shipping.countries.join(', ')],
          ...shipping.methods.map((m): [string, ReactNode] => [
            m.label,
            `${formatMoney(m.amount)}${m.freeOver ? `, free from ${formatMoney(m.freeOver)}` : ''}`,
          ]),
          ['PIN code check', onOff(shipping.pincodeCheck)],
          ...Object.entries(payments).map(([id, p]): [string, ReactNode] => [
            paymentMethodLabel(id),
            onOff(p.enabled),
          ]),
        ]}
      />
      <Section
        title="Features"
        rows={Object.entries(features).map(([name, on]) => [humanize(name), onOff(on)])}
      />
    </div>
  );
}

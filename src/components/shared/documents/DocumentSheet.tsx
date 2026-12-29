/** The A4 sheet, header and seller block shared by all printable documents. */
import type { ReactNode } from 'react';
import { config } from '@/config';
import { PrintButton } from './PrintButton';

export function DocumentSheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <PrintButton />
      </div>
      <article className="mx-auto w-full max-w-[210mm] space-y-4 overflow-x-auto rounded-lg border bg-white p-6 text-xs text-black print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-4 border-b pb-3">
          <p className="text-lg font-bold">{config.site.name}</p>
          <h1 className="text-lg font-bold uppercase">{title}</h1>
        </header>
        {children}
      </article>
    </div>
  );
}

/** The registered business, with the GSTIN the order was sold under. */
export function SellerBlock({ gstin }: { gstin: string | null }) {
  const { legal, contact } = config;
  return (
    <div>
      <p className="font-semibold">Sold by</p>
      <p>{legal.businessName}</p>
      <p>{legal.registeredAddress}</p>
      {gstin && <p>GSTIN: {gstin}</p>}
      <p>
        {contact.email} · {contact.phone}
      </p>
    </div>
  );
}

export function Meta({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="font-semibold">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

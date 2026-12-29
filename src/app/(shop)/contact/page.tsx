import type { Metadata } from 'next';
import { config } from '@/config';
import { requireFeature } from '@/config/features';
import { ContactForm } from '@/modules/cms/components/storefront/ContactForm';

export const metadata: Metadata = {
  title: 'Contact us',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  requireFeature('cmsPages');
  const { contact } = config;
  return (
    <div className="mx-auto grid max-w-4xl gap-10 py-10 md:grid-cols-[1fr_16rem]">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Contact us</h1>
        <ContactForm />
      </div>
      <aside className="space-y-2 text-sm md:pt-16">
        <p>
          <a href={`mailto:${contact.email}`} className="underline">
            {contact.email}
          </a>
        </p>
        <p>
          <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="underline">
            {contact.phone}
          </a>
        </p>
        <p className="text-muted-foreground">{contact.address}</p>
        {contact.supportHours && <p className="text-muted-foreground">{contact.supportHours}</p>}
      </aside>
    </div>
  );
}

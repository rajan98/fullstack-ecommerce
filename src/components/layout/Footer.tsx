/** Storefront footer: links, CMS pages, newsletter, contact and the legal details required in India. */
import { cacheLife } from 'next/cache';
import Link from 'next/link';
import { Suspense } from 'react';
import { config } from '@/config';
import { isEnabled } from '@/config/features';
import { FooterPages } from '@/modules/cms/components/storefront/FooterPages';
import { NewsletterForm } from '@/modules/newsletter/components/NewsletterForm';

const SOCIAL_LABELS = { instagram: 'Instagram', facebook: 'Facebook', x: 'X', youtube: 'YouTube' };

const telHref = (phone: string) => `tel:${phone.replace(/\s/g, '')}`;

/** Links to CMS pages or the contact form, which don't exist with cmsPages off. */
const isCmsLink = (href: string) => href.startsWith('/pages/') || href === '/contact';

/** Current year in the store time zone; cached so pages can still be prerendered. */
async function CopyrightYear() {
  'use cache';
  cacheLife('hours');
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    timeZone: config.localization.timezone,
  }).format(new Date());
}

export function Footer() {
  const { contact, legal, social, navigation, site } = config;
  const socialLinks = Object.entries(SOCIAL_LABELS)
    .map(([key, label]) => ({ label, href: social[key as keyof typeof SOCIAL_LABELS] }))
    .filter((link) => link.href);
  const cms = isEnabled('cmsPages');
  const columns = navigation.footer
    .map((column) => ({
      ...column,
      links: column.links.filter((link) => cms || !isCmsLink(link.href)),
    }))
    .filter((column) => column.links.length > 0);

  return (
    <footer className="mt-16 border-t bg-muted/40 text-sm print:hidden">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-3 font-semibold">{column.title}</h2>
            <ul className="space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-muted-foreground hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {cms && (
          <Suspense>
            <FooterPages skip={columns.flatMap((c) => c.links.map((l) => l.href))} />
          </Suspense>
        )}

        <section className="space-y-2">
          <h2 className="mb-3 font-semibold">Contact us</h2>
          <p>
            <a href={`mailto:${contact.email}`}>{contact.email}</a>
          </p>
          <p>
            <a href={telHref(contact.phone)}>{contact.phone}</a>
          </p>
          {contact.whatsapp && (
            <p>
              <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`}>WhatsApp us</a>
            </p>
          )}
          <p className="text-muted-foreground">{contact.address}</p>
          {contact.supportHours && <p className="text-muted-foreground">{contact.supportHours}</p>}
          {socialLinks.length > 0 && (
            <ul className="flex gap-4 pt-2">
              {socialLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2 text-muted-foreground">
          <h2 className="mb-3 font-semibold text-foreground">Legal</h2>
          <p>{legal.businessName}</p>
          <p>{legal.registeredAddress}</p>
          <p className="pt-2 font-medium text-foreground">Grievance officer</p>
          <p>{legal.grievanceOfficer.name}</p>
          <p>
            <a href={`mailto:${legal.grievanceOfficer.email}`}>{legal.grievanceOfficer.email}</a>
          </p>
          <p>
            <a href={telHref(legal.grievanceOfficer.phone)}>{legal.grievanceOfficer.phone}</a>
          </p>
        </section>
      </div>
      {isEnabled('newsletter') && (
        <div className="mx-auto max-w-md px-4 pb-8">
          <NewsletterForm />
        </div>
      )}
      <p className="border-t px-4 py-4 text-center text-muted-foreground">
        © <CopyrightYear /> {site.name}
      </p>
    </footer>
  );
}

/**
 * Starter CMS pages built from site.config.ts. They are templates: review them with your own
 * advisor before launch. Existing pages (by slug) are left alone.
 */
import { config } from '@/config';
import { db } from '@/db/client';
import { pages } from '@/db/schema';
import { formatMoney } from '@/lib/money';

const { site, contact, legal, shipping, featureOptions } = config;
const officer = legal.grievanceOfficer;
const contactLines = `- Email: ${contact.email}\n- Phone: ${contact.phone}\n- Address: ${contact.address}`;

const deliveryOptions = shipping.methods
  .map((m) => {
    const free = m.freeOver ? `, free on orders of ${formatMoney(m.freeOver)} or more` : '';
    return `- **${m.label}**: ${formatMoney(m.amount)}${free}`;
  })
  .join('\n');

const templates = [
  {
    slug: 'about',
    title: 'About us',
    body: `${site.name} — ${site.description}\n\nWe are ${legal.businessName}, based at ${legal.registeredAddress}.\n\n## Talk to us\n\n${contactLines}`,
  },
  {
    slug: 'shipping',
    title: 'Shipping policy',
    body: `## Delivery options\n\n${deliveryOptions}\n\nOrders are packed within 1–2 business days. You get an email with the tracking link when your parcel leaves us. Check delivery to your PIN code on any product page.`,
  },
  {
    slug: 'returns',
    title: 'Returns and exchanges',
    body: `You can return or exchange most items within **${featureOptions.returns.windowDays} days** of delivery.\n\n- Items must be unused, unwashed and with tags.\n- Start from your order page (or look up the order with your email or mobile).\n- Refunds go to the original payment method within 5–7 business days after we receive the parcel; cash on delivery refunds are sent by bank transfer.\n\nQuestions? Write to ${contact.email}.`,
  },
  {
    slug: 'privacy',
    title: 'Privacy policy',
    body: `${legal.businessName} ("we") collects only what we need to sell and deliver to you: your name, contact details, delivery addresses and order history. Payments are processed by our payment partners; we don't store card details.\n\n## How we use it\n\n- To process, deliver and support your orders\n- To meet tax and legal duties (invoices are kept as required by law)\n- To send emails you asked for; you can unsubscribe at any time\n\nWe share data only with the services that run the store (hosting, payments, couriers, email). We don't sell your data.\n\n## Your rights\n\nUnder the Digital Personal Data Protection Act, 2023 you may ask to see, correct or delete your data. Write to ${officer.email}.`,
  },
  {
    slug: 'terms',
    title: 'Terms of service',
    body: `These terms apply when you use this website or buy from ${legal.businessName}.\n\n- Prices include applicable taxes unless stated otherwise.\n- An order is accepted when we confirm it. We may cancel orders that can't be fulfilled and refund any payment in full.\n- Product colours can differ slightly from photos.\n- Disputes are governed by the laws of India, with courts at our registered address having jurisdiction.\n\nContact: ${contact.email}.`,
  },
  {
    slug: 'grievance',
    title: 'Grievance redressal',
    body: `As required by the Consumer Protection (E-Commerce) Rules, 2020, complaints can be sent to our grievance officer:\n\n- **${officer.name}**, Grievance Officer\n- Email: ${officer.email}\n- Phone: ${officer.phone}\n- ${legal.businessName}, ${legal.registeredAddress}\n\nWe acknowledge complaints within 48 hours and resolve them within one month of receipt.`,
  },
];

const NOTE = '\n\n_Template text: review and edit it before launch._';

export async function seedPages(): Promise<number> {
  const rows = await db
    .insert(pages)
    .values(
      templates.map((page) => ({
        ...page,
        body: page.body + NOTE,
        isPublished: true,
        showInFooter: true,
      })),
    )
    .onConflictDoNothing({ target: pages.slug })
    .returning({ id: pages.id });
  return rows.length;
}

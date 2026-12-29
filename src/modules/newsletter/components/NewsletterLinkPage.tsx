/** The shared body of /newsletter/confirm and /newsletter/unsubscribe. */
import { newsletterTokenSchema } from '../schemas';
import { NewsletterTokenButton } from './NewsletterTokenButton';

export async function NewsletterLinkPage({
  kind,
  searchParams,
}: {
  kind: 'confirm' | 'unsubscribe';
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const input = newsletterTokenSchema.safeParse(await searchParams);
  if (!input.success) return <p>This link is not complete. Open it again from the email.</p>;
  return <NewsletterTokenButton kind={kind} token={input.data.token} />;
}

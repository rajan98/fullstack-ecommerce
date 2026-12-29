/** Double opt-in: the address is only added when the button is used. */
import { Heading, Link, Text } from 'react-email';
import { config } from '@/config';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';

export type NewsletterConfirmProps = { confirmUrl: string; unsubscribeUrl: string };

export function NewsletterConfirm({ confirmUrl, unsubscribeUrl }: NewsletterConfirmProps) {
  return (
    <EmailLayout preview="Confirm your subscription">
      <Heading as="h1" style={{ fontSize: 20 }}>
        Confirm your subscription
      </Heading>
      <Text>Get news and offers from {config.site.name}.</Text>
      <EmailButton href={confirmUrl}>Confirm subscription</EmailButton>
      <Text style={{ color: '#737373', fontSize: 12 }}>
        Didn’t ask for this? Ignore this email, or <Link href={unsubscribeUrl}>unsubscribe</Link>.
      </Text>
    </EmailLayout>
  );
}

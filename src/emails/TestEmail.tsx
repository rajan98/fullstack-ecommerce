/** Test message used to verify email setup. */
import { Heading, Text } from 'react-email';
import { config } from '@/config';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';

export function TestEmail() {
  return (
    <EmailLayout preview="Your email setup works">
      <Heading as="h1" style={{ fontSize: 20 }}>
        Email is working
      </Heading>
      <Text>This is a test message from {config.site.name}.</Text>
      <EmailButton href={config.site.url}>Visit the store</EmailButton>
    </EmailLayout>
  );
}

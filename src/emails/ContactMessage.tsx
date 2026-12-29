/** A message from the contact form, sent to the store; replying answers the sender. */
import { Heading, Text } from 'react-email';
import { EmailLayout } from './components/EmailLayout';

export type ContactMessageProps = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

export function ContactMessage({ name, email, subject, message }: ContactMessageProps) {
  return (
    <EmailLayout preview={subject}>
      <Heading as="h1" style={{ fontSize: 20 }}>
        {subject}
      </Heading>
      <Text>
        From {name} ({email})
      </Text>
      <Text style={{ whiteSpace: 'pre-wrap' }}>{message}</Text>
    </EmailLayout>
  );
}

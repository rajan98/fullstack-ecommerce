/** Email asking a new customer to confirm their address. */
import { Heading, Text } from 'react-email';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';

export function VerifyEmail({ name, url }: { name: string; url: string }) {
  return (
    <EmailLayout preview="Confirm your email address">
      <Heading as="h1" style={{ fontSize: 20 }}>
        Confirm your email
      </Heading>
      <Text>Hi {name}, please confirm your email address to finish creating your account.</Text>
      <EmailButton href={url}>Verify email</EmailButton>
      <Text style={{ color: '#737373', fontSize: 12 }}>
        The link expires in 1 hour. If you didn’t sign up, you can ignore this email.
      </Text>
    </EmailLayout>
  );
}

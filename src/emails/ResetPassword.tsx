/** Email with a password reset link. */
import { Heading, Text } from 'react-email';
import { EmailButton } from './components/EmailButton';
import { EmailLayout } from './components/EmailLayout';

export function ResetPassword({ name, url }: { name: string; url: string }) {
  return (
    <EmailLayout preview="Reset your password">
      <Heading as="h1" style={{ fontSize: 20 }}>
        Reset your password
      </Heading>
      <Text>Hi {name}, use the button below to choose a new password.</Text>
      <EmailButton href={url}>Choose a new password</EmailButton>
      <Text style={{ color: '#737373', fontSize: 12 }}>
        The link expires in 1 hour. If you didn’t ask for this, you can ignore this email; your
        password stays the same.
      </Text>
    </EmailLayout>
  );
}

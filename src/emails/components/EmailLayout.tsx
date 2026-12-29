/** Branded wrapper for every email: header, content, footer with contact and legal details. */
import type { ReactNode } from 'react';
import { Body, Container, Head, Hr, Html, Img, Link, Preview, Section, Text } from 'react-email';
import { config } from '@/config';
import { absoluteUrl } from '@/lib/utils';

export function EmailLayout({ preview, children }: { preview: string; children: ReactNode }) {
  const { site, contact, legal, theme } = config;
  // Gmail and Outlook don't display SVG, so only raster logos are used in emails.
  const logo = site.logo.light.endsWith('.svg') ? null : absoluteUrl(site.logo.light);

  return (
    <Html lang={config.localization.locale}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: '#f5f5f5', fontFamily: 'Helvetica, Arial, sans-serif' }}>
        <Container style={{ backgroundColor: '#ffffff', maxWidth: 560, padding: 32 }}>
          <Section>
            {logo ? (
              <Img src={logo} alt={site.name} width={site.logo.width} height={site.logo.height} />
            ) : (
              <Text style={{ color: theme.colors.primary, fontSize: 22, fontWeight: 700 }}>
                {site.name}
              </Text>
            )}
          </Section>
          {children}
          <Hr style={{ borderColor: '#e5e5e5', marginTop: 32 }} />
          <Section style={{ color: '#737373', fontSize: 12 }}>
            <Text style={{ margin: '4px 0' }}>
              Questions? Write to <Link href={`mailto:${contact.email}`}>{contact.email}</Link> or
              call {contact.phone}.
            </Text>
            <Text style={{ margin: '4px 0' }}>
              {legal.businessName} · {legal.registeredAddress}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

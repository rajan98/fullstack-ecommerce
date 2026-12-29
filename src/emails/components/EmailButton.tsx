/** Primary call-to-action button in the store color. */
import type { ReactNode } from 'react';
import { Button } from 'react-email';
import { config } from '@/config';

export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  const { colors, radius } = config.theme;
  return (
    <Button
      href={href}
      style={{
        backgroundColor: colors.primary,
        color: colors.primaryForeground,
        borderRadius: radius,
        padding: '12px 24px',
        fontWeight: 600,
      }}
    >
      {children}
    </Button>
  );
}

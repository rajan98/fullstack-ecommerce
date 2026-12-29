'use client';

/** next-themes setup; used only when config.theme.darkMode is true. */
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';

// React 19 warns about scripts rendered on the client. The theme script only needs to run
// from the server HTML, so mark the client copy as inert data.
const scriptProps = typeof window === 'undefined' ? undefined : { type: 'application/json' };

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      scriptProps={scriptProps}
    >
      {children}
    </NextThemesProvider>
  );
}

/** Store logo (and name) linking home, from config.site.logo. */
import Image from 'next/image';
import Link from 'next/link';
import { config } from '@/config';

export function Logo() {
  const { light, dark, alt, width, height, showName } = config.site.logo;
  const darkSrc = config.theme.darkMode ? dark : undefined;
  // When the name is shown next to the image, the image is decorative.
  const imageAlt = showName ? '' : alt;
  const imageProps = { width, height, unoptimized: true, loading: 'eager' as const };

  return (
    <Link href="/" className="flex min-w-0 items-center gap-2 font-semibold tracking-tight">
      <Image
        {...imageProps}
        alt={imageAlt}
        src={light}
        className={darkSrc ? 'shrink-0 dark:hidden' : 'shrink-0'}
      />
      {darkSrc && (
        <Image
          {...imageProps}
          alt={imageAlt}
          src={darkSrc}
          className="hidden shrink-0 dark:block"
        />
      )}
      {showName && <span className="truncate text-lg">{config.site.name}</span>}
    </Link>
  );
}

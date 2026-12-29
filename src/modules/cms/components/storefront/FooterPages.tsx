/** The footer's column of published pages (render inside Suspense). */
import Link from 'next/link';
import { connection } from 'next/server';
import { listPublishedPages } from '../../cache';

/** `skip` holds links the configured footer columns already show. */
export async function FooterPages({ skip }: { skip: string[] }) {
  await connection(); // the build has no database
  const pages = (await listPublishedPages()).filter((p) => p.showInFooter);
  const links = [
    ...pages.map((p) => ({ href: `/pages/${p.slug}`, label: p.title })),
    { href: '/contact', label: 'Contact us' },
  ].filter((link) => !skip.includes(link.href));

  return (
    <nav aria-label="Information">
      <h2 className="mb-3 font-semibold">Information</h2>
      <ul className="space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-muted-foreground hover:text-foreground">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

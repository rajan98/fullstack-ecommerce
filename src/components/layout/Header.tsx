/** Storefront header: logo, category navigation and account actions. */
import { Search, ShoppingBag, User } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { config } from '@/config';
import { AccountMenu } from '@/modules/auth/components/AccountMenu';
import { Logo } from './Logo';
import { MobileNav } from './MobileNav';
import { ThemeToggle } from './ThemeToggle';

export function Header() {
  const { header } = config.navigation;

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-2 sm:gap-2 sm:px-4 md:gap-8">
        <MobileNav title={config.site.name} items={header} />
        <Logo />
        <nav aria-label="Main" className="hidden gap-6 md:flex">
          {header.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center sm:gap-1">
          {config.theme.darkMode && <ThemeToggle />}
          {/* Search (P04) and cart (P05) are placeholders for now. */}
          <Button variant="ghost" size="icon" aria-label="Search">
            <Search />
          </Button>
          <Suspense
            fallback={
              <Button variant="ghost" size="icon" aria-label="Account" disabled>
                <User />
              </Button>
            }
          >
            <AccountMenu />
          </Suspense>
          <Button variant="ghost" size="icon" aria-label="Cart">
            <ShoppingBag />
          </Button>
        </div>
      </div>
    </header>
  );
}

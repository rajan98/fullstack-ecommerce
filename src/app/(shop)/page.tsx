/** Home page: hero built from config (catalog sections arrive in P04). */
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { config } from '@/config';

export default function HomePage() {
  const primaryCategory = config.navigation.header[0];

  return (
    <section className="flex flex-col items-center gap-6 py-24 text-center md:py-32">
      <p className="text-sm font-semibold tracking-widest text-brand-accent uppercase">
        {config.site.name}
      </p>
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance md:text-6xl">
        {config.site.tagline}
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">{config.site.description}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/products">Shop all products</Link>
        </Button>
        {primaryCategory && (
          <Button asChild size="lg" variant="outline">
            <Link href={primaryCategory.href}>Shop {primaryCategory.label}</Link>
          </Button>
        )}
      </div>
    </section>
  );
}

'use client';

/** Search button in the header: a dialog with live suggestions; Enter shows all results. */
import { Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Price } from '@/components/shared/storefront/Price';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';
import type { Suggestion } from '../../storefront';

export function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const query = useDebounce(text.trim(), 250);
  const [results, setResults] = useState<{ query: string; items: Suggestion[] }>();

  useEffect(() => {
    if (!open || !query) return;
    const controller = new AbortController();
    fetch(`/api/search/suggest?q=${encodeURIComponent(query)}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { suggestions: [] }))
      .then((data: { suggestions: Suggestion[] }) => setResults({ query, items: data.suggestions }))
      .catch(() => {}); // aborted or offline: keep the previous list
    return () => controller.abort();
  }, [open, query]);

  const resultsUrl = `/search?q=${encodeURIComponent(text.trim())}`;
  const items = query && results?.query === query ? results.items : [];

  function close() {
    setOpen(false);
    setText('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    router.push(resultsUrl);
    close();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Search">
          <Search />
        </Button>
      </DialogTrigger>
      <DialogContent className="top-4 translate-y-0 sm:max-w-lg">
        <DialogTitle>Search products</DialogTitle>
        <form onSubmit={submit} role="search">
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Shirts, sneakers, navy kurta…"
            aria-label="Search products"
            maxLength={100}
            autoFocus
          />
        </form>
        {items.length > 0 && (
          <ul className="max-h-[60vh] divide-y overflow-y-auto">
            {items.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/products/${item.slug}`}
                  onClick={close}
                  className="flex items-center gap-3 rounded-md p-2 hover:bg-accent"
                >
                  <span className="relative aspect-[4/5] w-10 shrink-0 overflow-hidden rounded bg-muted">
                    {item.image && (
                      <Image
                        src={item.image.url}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.name}</span>
                    <Price price={item.price} mrp={item.mrp} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {query && results?.query === query && items.length === 0 && (
          <p className="text-sm text-muted-foreground">No matches for “{query}”.</p>
        )}
        {text.trim() && (
          <Link href={resultsUrl} onClick={close} className="text-sm font-medium hover:underline">
            See all results
          </Link>
        )}
      </DialogContent>
    </Dialog>
  );
}

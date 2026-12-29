'use client';

/**
 * Banner slideshow. It advances by itself unless paused, hovered, focused or the visitor prefers
 * reduced motion; arrows, dots and the keyboard move it.
 */
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Slide = {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
};

const INTERVAL_MS = 6000;
const REDUCED = '(prefers-reduced-motion: reduce)';

const subscribeMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

export function HeroCarousel({ slides }: { slides: Slide[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<boolean>();
  const [engaged, setEngaged] = useState(false);
  const playing = choice ?? !reducedMotion;
  const count = slides.length;
  const current = index % count;
  const go = (next: number) => setIndex((next + count) % count);

  useEffect(() => {
    if (!playing || engaged || count < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [playing, engaged, count, current]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') go(current - 1);
    if (event.key === 'ArrowRight') go(current + 1);
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Promotions"
      className="relative -mx-4 mt-4 mb-12 overflow-hidden md:mx-0 md:rounded-xl"
      onMouseEnter={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={(event) =>
        setEngaged(event.currentTarget.contains(event.relatedTarget as Node | null))
      }
      onKeyDown={onKeyDown}
    >
      <div
        aria-live={playing ? 'off' : 'polite'}
        className="relative aspect-[4/5] md:aspect-[16/6]"
      >
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            inert={i !== current}
            className={cn(
              'absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none',
              i === current ? 'opacity-100' : 'opacity-0',
            )}
          >
            <Image
              src={slide.imageUrl}
              alt=""
              fill
              sizes="(min-width: 1280px) 1248px, 100vw"
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : 'auto'}
              className="object-cover"
            />
            <div className="absolute inset-0 flex flex-col justify-end gap-3 bg-gradient-to-t from-black/70 via-black/20 to-transparent p-6 pb-16 text-white md:p-10 md:pb-16">
              <h2 className="max-w-2xl text-3xl font-bold text-balance md:text-5xl">
                {slide.title}
              </h2>
              {slide.subtitle && <p className="max-w-xl md:text-lg">{slide.subtitle}</p>}
              {slide.ctaHref && (
                <div>
                  <Button asChild size="lg">
                    <Link href={slide.ctaHref}>{slide.ctaLabel}</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2">
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label="Previous slide"
            onClick={() => go(current - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
            onClick={() => setChoice(!playing)}
          >
            {playing ? <Pause /> : <Play />}
          </Button>
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Show slide ${i + 1}`}
              aria-current={i === current}
              onClick={() => go(i)}
              className="grid size-6 place-items-center"
            >
              <span
                className={cn('size-2 rounded-full bg-white/50', i === current && 'bg-white')}
              />
            </button>
          ))}
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label="Next slide"
            onClick={() => go(current + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </section>
  );
}

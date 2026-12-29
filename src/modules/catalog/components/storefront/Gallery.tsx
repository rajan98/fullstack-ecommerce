'use client';

/** Swipeable product photos with thumbnails; hover zooms on desktop. */
import Image from 'next/image';
import { useRef, useState, type MouseEvent } from 'react';

type Props = { images: { url: string; alt: string }[] };

function zoomAtPointer(event: MouseEvent<HTMLImageElement>) {
  const box = event.currentTarget.parentElement!.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * 100;
  const y = ((event.clientY - box.top) / box.height) * 100;
  event.currentTarget.style.transformOrigin = `${x}% ${y}%`;
}

export function Gallery({ images }: Props) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLUListElement>(null);

  function show(index: number) {
    const element = track.current;
    element?.scrollTo({ left: index * element.clientWidth, behavior: 'smooth' });
    setActive(index);
  }

  if (images.length === 0) return <div className="aspect-[4/5] rounded-lg bg-muted" />;

  return (
    <div className="flex flex-col gap-3 md:flex-row-reverse">
      <ul
        ref={track}
        tabIndex={0}
        aria-label="Product photos"
        onScroll={({ currentTarget }) =>
          setActive(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))
        }
        className="flex min-w-0 flex-1 snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-lg"
      >
        {images.map((image, i) => (
          <li
            key={image.url}
            className="relative aspect-[4/5] w-full shrink-0 snap-center overflow-hidden bg-muted"
          >
            <Image
              src={image.url}
              alt={image.alt}
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              // The first photo is the largest paint, so it's preloaded from <head>.
              {...(i === 0
                ? { preload: true, fetchPriority: 'high' as const }
                : { loading: 'lazy' as const })}
              onMouseMove={zoomAtPointer}
              className="object-cover transition-transform duration-200 md:hover:scale-[1.8]"
            />
          </li>
        ))}
      </ul>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto md:w-16 md:flex-col">
          {images.map((image, i) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === active}
                className="relative block aspect-[4/5] w-16 overflow-hidden rounded-md border-2 border-transparent aria-[current=true]:border-primary"
              >
                <Image src={image.url} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

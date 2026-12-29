/** Small count on the corner of a header icon; the parent needs `relative`. */
export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-brand-accent px-1 text-[10px] leading-4 font-semibold text-brand-accent-foreground"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

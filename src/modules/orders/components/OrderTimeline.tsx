/** What happened to an order, oldest first. */
import { formatDateTime } from '@/lib/datetime';
import type { OrderEvent } from '../queries';

export function OrderTimeline({
  events,
  showActors = false,
}: {
  events: OrderEvent[];
  showActors?: boolean;
}) {
  return (
    <ol className="space-y-3 border-l pl-4 text-sm">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            aria-hidden
            className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-muted-foreground"
          />
          <p className="break-words">{event.message}</p>
          <p className="text-xs text-muted-foreground">
            {formatDateTime(event.createdAt)}
            {showActors && ` · ${event.actor}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

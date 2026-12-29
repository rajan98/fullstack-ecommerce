/** "From" and "to" day inputs for a DataTable toolbar (values are YYYY-MM-DD). */
import { Input } from '@/components/ui/input';

export function DateRangeFields({ from, to }: { from?: string; to?: string }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-1 text-sm sm:w-auto">
      <Input
        key={`from-${from}`}
        type="date"
        name="from"
        defaultValue={from}
        aria-label="From date"
        className="w-auto min-w-36 flex-1"
      />
      <span aria-hidden>–</span>
      <Input
        key={`to-${to}`}
        type="date"
        name="to"
        defaultValue={to}
        aria-label="To date"
        className="w-auto min-w-36 flex-1"
      />
    </div>
  );
}

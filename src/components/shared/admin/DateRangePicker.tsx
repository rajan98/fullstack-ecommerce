/**
 * Preset date ranges as links, plus a custom from–to form; the choice lives in the URL.
 * Usage: <DateRangePicker basePath="/admin/reports" range={range} keep={{ report: 'day' }} />
 */
import Form from 'next/form';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { RANGE_PRESETS, type DateRange, type RangePreset } from '@/lib/date-range';
import { formatDate, parseDay } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { DateRangeFields } from './DateRangeFields';

type Props = {
  basePath: string;
  range: DateRange;
  /** Other query values to carry along. */
  keep?: Record<string, string>;
};

export function DateRangePicker({ basePath, range, keep = {} }: Props) {
  const href = (preset: RangePreset) =>
    `${basePath}?${new URLSearchParams({ ...keep, range: preset })}`;
  const presets = (Object.keys(RANGE_PRESETS) as RangePreset[]).filter((p) => p !== 'custom');

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Date range" className="flex flex-wrap gap-1">
          {presets.map((preset) => (
            <Link
              key={preset}
              href={href(preset)}
              aria-current={preset === range.preset ? 'true' : undefined}
              className={cn(
                'rounded-md border px-3 py-1.5 text-sm hover:bg-muted',
                preset === range.preset && 'border-primary bg-muted font-medium',
              )}
            >
              {RANGE_PRESETS[preset]}
            </Link>
          ))}
        </nav>
        <Form action={basePath} className="flex flex-wrap items-center gap-2" replace>
          {Object.entries({ ...keep, range: 'custom' }).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <DateRangeFields from={range.fromDay} to={range.toDay} />
          <Button type="submit" variant="outline" size="sm">
            Apply
          </Button>
        </Form>
      </div>
      <p className="text-sm text-muted-foreground">
        {formatDate(range.from)}
        {range.fromDay !== range.toDay && ` – ${formatDate(parseDay(range.toDay))}`}
      </p>
    </div>
  );
}

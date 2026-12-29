/** A single number on the admin dashboard, optionally linking to its list. */
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
  label: string;
  value: string | number;
  href?: string;
  /** Percent change from the previous period; null when there's nothing to compare. */
  change?: number | null;
  hint?: string;
};

export function KpiCard({ label, value, href, change, hint }: Props) {
  const card = (
    <Card className={href ? 'transition-colors hover:border-primary/50' : undefined}>
      <CardHeader>
        <CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-xl font-semibold break-words sm:text-2xl">{value}</p>
        {change !== undefined && (
          <p className="text-xs text-muted-foreground">
            {change === null
              ? 'No earlier data'
              : `${change > 0 ? '▲' : change < 0 ? '▼' : ''} ${Math.abs(change).toFixed(0)}% vs previous`}
          </p>
        )}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}

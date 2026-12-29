/** A single number on the admin dashboard, optionally linking to its list. */
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = { label: string; value: string | number; href?: string };

export function KpiCard({ label, value, href }: Props) {
  const card = (
    <Card className={href ? 'transition-colors hover:border-primary/50' : undefined}>
      <CardHeader>
        <CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="text-3xl font-semibold">{value}</CardContent>
    </Card>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}

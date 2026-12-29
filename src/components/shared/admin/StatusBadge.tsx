/** Colored label for record and stock states. */
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const STYLES = {
  success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  warning: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  danger: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  neutral: 'bg-muted text-muted-foreground',
};

export type StatusTone = keyof typeof STYLES;

export function StatusBadge({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  return <Badge className={cn('border-0', STYLES[tone])}>{children}</Badge>;
}

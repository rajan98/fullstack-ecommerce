/** Centered card used by every auth page. */
import { Suspense, type ReactNode } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Boundary for pages that read the query string or session at request time. */
export function AuthSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={<Skeleton className="h-80 w-full max-w-sm" role="status" aria-label="Loading" />}
    >
      {children}
    </Suspense>
  );
}

type Props = { title: string; description?: ReactNode; footer?: ReactNode; children?: ReactNode };

export function AuthCard({ title, description, footer, children }: Props) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">{title}</h1>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {children && <CardContent className="space-y-4">{children}</CardContent>}
      {footer && (
        <CardFooter className="justify-center gap-1 text-sm text-muted-foreground">
          {footer}
        </CardFooter>
      )}
    </Card>
  );
}

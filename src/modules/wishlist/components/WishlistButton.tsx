'use client';

/**
 * Heart button that saves a product. The saved ids of the visitor are streamed once by the shop
 * layout (WishlistProvider), so cached product cards can show each buyer's own hearts.
 */
import { Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  createContext,
  Suspense,
  use,
  useOptimistic,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { safely } from '@/lib/safely';
import { cn } from '@/lib/utils';
import { signInPath } from '@/modules/auth/next-path';
import { toggleWishlistAction } from '../actions';

/** null for guests. */
const WishlistContext = createContext<Promise<string[] | null>>(Promise.resolve(null));

export function WishlistProvider({
  ids,
  children,
}: {
  ids: Promise<string[] | null>;
  children: ReactNode;
}) {
  return <WishlistContext value={ids}>{children}</WishlistContext>;
}

type Props = { productId: string; name: string; className?: string };

function HeartButton({
  saved,
  name,
  className,
  ...props
}: ComponentProps<typeof Button> & { saved: boolean; name: string }) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      className={cn('rounded-full', className)}
      {...props}
    >
      <Heart className={cn(saved && 'fill-brand-accent text-brand-accent')} />
    </Button>
  );
}

function Toggle({ productId, name, className }: Props) {
  const ids = use(use(WishlistContext));
  const [saved, setSaved] = useOptimistic(ids?.includes(productId) ?? false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    if (!ids) {
      router.push(signInPath(window.location.pathname + window.location.search));
      return;
    }
    startTransition(async () => {
      setSaved(!saved);
      const result = await safely(toggleWishlistAction({ productId }));
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <HeartButton
      saved={saved}
      name={name}
      className={className}
      aria-busy={pending}
      onClick={toggle}
    />
  );
}

export function WishlistButton(props: Props) {
  return (
    <Suspense
      fallback={
        <HeartButton saved={false} name={props.name} className={props.className} disabled />
      }
    >
      <Toggle {...props} />
    </Suspense>
  );
}

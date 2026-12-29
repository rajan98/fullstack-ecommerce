/** Minimal centered layout for sign-in, sign-up and password flows. */
import { Logo } from '@/components/layout/Logo';

export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 bg-muted/40 px-4 py-12">
      <Logo />
      <main className="flex w-full justify-center">{children}</main>
    </div>
  );
}

/** Off-screen trap for bots on public forms. Usage: <Honeypot {...form.register('website')} /> */
import type { UseFormRegisterReturn } from 'react-hook-form';

export function Honeypot(field: UseFormRegisterReturn) {
  return (
    <input
      {...field}
      tabIndex={-1}
      autoComplete="off"
      aria-hidden
      className="absolute -left-[9999px]"
    />
  );
}

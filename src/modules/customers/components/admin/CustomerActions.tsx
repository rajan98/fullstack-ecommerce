'use client';

/** Change a customer's role, or ban and unban them (admin only, never yourself). */
import { useTransition } from 'react';
import { toast } from 'sonner';
import { ActionButton } from '@/components/shared/ActionButton';
import { ActionDialog } from '@/components/shared/ActionDialog';
import { DialogInput } from '@/components/shared/DialogFields';
import { Button } from '@/components/ui/button';
import type { Role } from '@/core/types';
import { safely } from '@/lib/safely';
import { humanize } from '@/lib/utils';
import { banUserAction, changeRoleAction, unbanUserAction } from '../../admin-actions';

export function CustomerActions({
  userId,
  role,
  banned,
}: {
  userId: string;
  role: Role;
  banned: boolean;
}) {
  const [pending, start] = useTransition();

  function change(next: string) {
    start(async () => {
      const result = await safely(changeRoleAction({ userId, role: next }));
      if (!result.ok) toast.error(result.error);
      else toast.success('Role changed');
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        Role
        <select
          key={role}
          defaultValue={role}
          disabled={pending}
          onChange={(e) => change(e.target.value)}
          className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
        >
          {(['customer', 'staff', 'admin'] as const).map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </select>
      </label>
      {banned ? (
        <ActionButton
          action={unbanUserAction}
          input={{ userId }}
          successMessage="Unbanned"
          variant="outline"
        >
          Unban
        </ActionButton>
      ) : (
        <ActionDialog
          trigger={<Button variant="destructive">Ban</Button>}
          title="Ban this account?"
          description="They are signed out everywhere and can’t sign in again."
          action={banUserAction}
          values={{ userId }}
          submitLabel="Ban"
          successMessage="Banned"
          destructive
        >
          <DialogInput label="Reason" name="reason" required maxLength={200} />
        </ActionDialog>
      )}
    </div>
  );
}

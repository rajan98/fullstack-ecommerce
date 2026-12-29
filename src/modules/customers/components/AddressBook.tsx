'use client';

/** Saved addresses with add, edit, delete and default selection. */
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionResult } from '@/core/types';
import { getStateByGstCode } from '@/lib/india/states';
import { deleteAddressAction, setDefaultAddressAction } from '../actions';
import type { Address } from '../service';
import { AddressEditor } from './AddressEditor';

function EditorDialog({
  title,
  trigger,
  address,
}: {
  title: string;
  trigger: ReactNode;
  address?: Address;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <AddressEditor address={address} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

async function run(action: Promise<ActionResult<void>>, success: string) {
  const result = await action;
  if (result.ok) toast.success(success);
  else toast.error(result.error);
  return result.ok;
}

function AddressCard({ address }: { address: Address }) {
  const state = getStateByGstCode(address.stateCode)?.name ?? address.stateCode;
  const lines = [address.line1, address.line2, address.landmark].filter(Boolean).join(', ');

  return (
    <Card>
      <CardContent className="space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{address.fullName}</span>
          {address.label && <Badge variant="outline">{address.label}</Badge>}
          {address.isDefaultShipping && <Badge>Default shipping</Badge>}
          {address.isDefaultBilling && <Badge variant="secondary">Default billing</Badge>}
        </div>
        <p>{lines}</p>
        <p>
          {address.city}, {state} {address.postalCode}
        </p>
        <p className="text-muted-foreground">{address.phone}</p>
        {address.gstin && <p className="text-muted-foreground">GSTIN {address.gstin}</p>}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <EditorDialog
          title="Edit address"
          address={address}
          trigger={
            <Button variant="outline" size="sm">
              Edit
            </Button>
          }
        />
        <ConfirmDialog
          title="Delete this address?"
          description={`${lines}, ${address.city}`}
          trigger={
            <Button variant="ghost" size="sm">
              Delete
            </Button>
          }
          onConfirm={() => run(deleteAddressAction({ id: address.id }), 'Address deleted')}
        />
        {!address.isDefaultShipping && (
          <Button
            variant="link"
            size="sm"
            onClick={() =>
              run(
                setDefaultAddressAction({ id: address.id, kind: 'shipping' }),
                'Default shipping address updated',
              )
            }
          >
            Ship here by default
          </Button>
        )}
        {!address.isDefaultBilling && (
          <Button
            variant="link"
            size="sm"
            onClick={() =>
              run(
                setDefaultAddressAction({ id: address.id, kind: 'billing' }),
                'Default billing address updated',
              )
            }
          >
            Bill here by default
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

export function AddressBook({ addresses }: { addresses: Address[] }) {
  return (
    <div className="space-y-4">
      <EditorDialog
        title="Add address"
        trigger={
          <Button>
            <Plus /> Add address
          </Button>
        }
      />
      {addresses.length === 0 ? (
        <p className="text-sm text-muted-foreground">No saved addresses yet.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {addresses.map((address) => (
            <AddressCard key={address.id} address={address} />
          ))}
        </div>
      )}
    </div>
  );
}

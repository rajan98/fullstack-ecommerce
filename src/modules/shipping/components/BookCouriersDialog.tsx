'use client';

/** Book couriers for several waiting orders at once (each booking costs money, so confirm). */
import { ActionDialog } from '@/components/shared/ActionDialog';
import { Button } from '@/components/ui/button';
import { bookShipmentsAction } from '../actions';

export function BookCouriersDialog({ orders }: { orders: { id: string; orderNumber: string }[] }) {
  return (
    <ActionDialog
      trigger={<Button>Book couriers ({orders.length})</Button>}
      title="Book couriers"
      description="Each booking is charged to your courier wallet. The preferred courier is used."
      action={bookShipmentsAction}
      toInput={(data) => ({ orderIds: data.getAll('orderIds') })}
      submitLabel="Book"
      successMessage="Couriers booked"
    >
      <fieldset className="max-h-60 space-y-2 overflow-y-auto">
        <legend className="sr-only">Orders</legend>
        {orders.map((order) => (
          <label key={order.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="orderIds" value={order.id} defaultChecked />
            {order.orderNumber}
          </label>
        ))}
      </fieldset>
    </ActionDialog>
  );
}

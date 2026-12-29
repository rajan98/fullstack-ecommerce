/** Load an order for a buyer page: the owner or the browser that placed or looked it up. */
import 'server-only';
import { redirect } from 'next/navigation';
import { canViewOrder } from './access';
import { findOrderByNumber } from './service';

/** Otherwise ask for the email or mobile on the lookup page. */
export async function loadBuyerOrder(params: Promise<{ number: string }>) {
  const { number } = await params;
  const order = await findOrderByNumber(decodeURIComponent(number));
  if (!order || !(await canViewOrder(order))) {
    redirect(`/orders/lookup?order=${encodeURIComponent(number)}`);
  }
  return order;
}

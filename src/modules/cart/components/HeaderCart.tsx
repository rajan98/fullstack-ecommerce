/** The header cart for the current user or guest (render inside Suspense). */
import { getCurrentCartView } from '../identity';
import { CartButton } from './CartButton';

export async function HeaderCart() {
  return <CartButton cart={await getCurrentCartView()} />;
}

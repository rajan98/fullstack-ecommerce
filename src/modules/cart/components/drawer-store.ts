/** Whether the header's cart drawer is open, so any add-to-cart button can open it. */
import { useSyncExternalStore } from 'react';

let open = false;
let opener: HTMLElement | null = null;
const listeners = new Set<() => void>();

export function setCartDrawer(next: boolean) {
  open = next;
  listeners.forEach((listener) => listener());
}

/** Open the drawer; focus returns to `from` when it closes. */
export function openCartDrawer(from: HTMLElement) {
  opener = from;
  setCartDrawer(true);
}

/** The element that opened the drawer, if it is still on the page. */
export function takeDrawerOpener(): HTMLElement | null {
  const element = opener?.isConnected ? opener : null;
  opener = null;
  return element;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useCartDrawerOpen = () =>
  useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );

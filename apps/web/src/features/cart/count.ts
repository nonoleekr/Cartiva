import { useSyncExternalStore } from 'react';

// The cart API publishes every total it receives, so the header stays current without a shared provider.
let count: number | null = null;
const listeners = new Set<() => void>();

export function setCartCount(next: number | null) {
  if (next === count) return;
  count = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useCartCount() {
  return useSyncExternalStore(subscribe, () => count);
}

import { useEffect } from 'react';
import { NavLink } from 'react-router';
import { useSession } from '../auth/useSession';
import { fetchCart } from './api';
import { setCartCount, useCartCount } from './count';

export function CartLink({ className }: { className: string }) {
  const { user } = useSession();
  const count = useCartCount();
  const userId = user?.id;

  useEffect(() => {
    setCartCount(null);
    if (!userId) return;
    const controller = new AbortController();
    // The count is a hint. The cart page reports any real loading problem.
    fetchCart(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [userId]);

  return <NavLink to="/cart" className={className}><span className="nav-label">Cart</span>{userId && count ? <>
    <span aria-hidden="true" className="ml-2 inline-block h-6 min-w-6 rounded-full bg-emerald-900 px-1.5 text-center text-[13px] leading-6 text-white">{count}</span>
    <span className="sr-only">, {count} {count === 1 ? 'item' : 'items'}</span>
  </> : null}</NavLink>;
}

import { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { useSession } from '../features/auth/useSession';
import { CartLink } from '../features/cart/CartLink';

const item = 'flex min-h-11 items-center text-emerald-950 sm:px-3';

export function SiteHeader() {
  const { user, status } = useSession();
  const [open, setOpen] = useState(false);
  return <header className="flex flex-wrap items-center gap-x-1 border-b border-stone-200 py-2 text-[15px] font-semibold sm:py-3.5">
    <Link to="/" className="mr-auto flex min-h-11 items-center gap-2.5 text-2xl font-bold tracking-tight text-emerald-950 sm:text-[26px]">
      <img src="/favicon.svg" alt="" width={30} height={30} />Cartiva
    </Link>
    <nav id="site-nav" aria-label="Main navigation" onClick={() => setOpen(false)}
      className={`site-nav order-last basis-full flex-col sm:order-none sm:flex sm:basis-auto sm:flex-row ${open ? 'flex' : 'hidden'}`}>
      <NavLink to="/" end className={item}><span className="nav-label">Shop</span></NavLink>
      {user && <NavLink to="/orders" className={item}><span className="nav-label">My Orders</span></NavLink>}
      {status !== 'loading' && <NavLink to={user ? '/account' : '/sign-in'} className={item}><span className="nav-label">{user ? 'Account' : 'Sign in'}</span></NavLink>}
    </nav>
    <div className="site-nav"><CartLink className={item + ' px-2 sm:pr-0'} /></div>
    <button type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-nav"
      onClick={() => setOpen((value) => !value)} className="-mr-2.5 grid size-11 cursor-pointer place-items-center text-emerald-950 sm:hidden">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d={open ? 'M5 5l12 12M17 5L5 17' : 'M3 7h16M3 15h16'} />
      </svg>
    </button>
  </header>;
}

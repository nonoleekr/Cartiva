import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { authenticate } from './api';
import { useSession } from './useSession';
import { mutateCart } from '../cart/api';
import { readPendingItem } from '../cart/pending';
import type { CartResult } from '../cart/pending';

export function AuthPage({ mode, admin = false }: { admin?: boolean; mode: 'sign-in' | 'sign-up' }) {
  const { user, status, refresh } = useSession();
  const [params] = useSearchParams();
  const location = useLocation();
  const pendingItem = admin ? undefined : readPendingItem(location.state);
  const requested = params.get('returnTo') ?? '';
  const returnTo = admin ? '/admin' : ['/cart', '/checkout', '/orders', '/admin'].includes(requested) || /^\/orders\/[a-f0-9-]{36}$/i.test(requested) || /^\/products\/[a-z0-9-]+$/.test(requested) ? requested : '/account';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cartResult, setCartResult] = useState<CartResult>();
  const signup = mode === 'sign-up';
  // The session can refresh while the item is still being added, so wait for that first.
  if (user && !busy) return <Navigate to={returnTo} replace state={cartResult ? { cartResult } : null} />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      const input = { email: String(values.get('email')).trim(), password: String(values.get('password')),
        ...(signup ? { name: String(values.get('name')).trim() } : {}) };
      await authenticate(signup ? 'sign-up/email' : 'sign-in/email', input);
      if (pendingItem && !cartResult) {
        const error = await mutateCart('add', pendingItem.productId, pendingItem.quantity).then(() => '',
          (reason: unknown) => reason instanceof Error ? reason.message : 'Unable to add this item. Please try again.');
        setCartResult({ quantity: pendingItem.quantity, error });
      }
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to continue.'); }
    finally { setBusy(false); }
  }

  return <section className={admin ? "admin-auth admin-panel" : "mx-auto my-10 max-w-md rounded-xl border border-stone-300 p-6 sm:my-16 sm:p-8"}>
    <h1 className={admin ? "text-3xl font-semibold tracking-tight" : "page-title sm:text-[32px]"}>{admin ? signup ? 'Register for portal access' : 'Sign in to Admin Portal' : signup ? 'Create your account' : 'Welcome back'}</h1>
    <p className="mt-4 leading-7 text-stone-600">{admin ? signup ? 'New accounts require an administrator role granted by the store operator before they can access the portal.' : 'Use your authorized Cartiva account to manage the store.' : pendingItem ? `${signup ? 'Create an account' : 'Sign in'} to add ${pendingItem.name} to your cart.` : signup ? 'Create a customer account to save your Cartiva cart.' : 'Sign in to your Cartiva account.'}</p>
    {status === 'error' && <p role="alert" className="mt-4 text-red-800">Session check unavailable. You can still try signing in.</p>}
    <form onSubmit={submit} className="mt-8 grid gap-5">
      {signup && <label className="grid gap-2 font-medium">Name<input name="name" autoComplete="name" required maxLength={100} className="field" /></label>}
      <label className="grid gap-2 font-medium">Email<input name="email" type="email" autoComplete="email" required maxLength={254} className="field" /></label>
      <label className="grid gap-2 font-medium">Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 12 : 1} maxLength={128} aria-describedby={signup ? 'password-help' : undefined} className="field" /></label>
      {signup && <p id="password-help" className="text-sm text-stone-600">Use 12–128 characters. This demo does not offer password recovery yet.</p>}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">{error}</p>}
      <button disabled={busy || status === 'loading'} className="btn btn-primary">{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
    </form>
    <p className="mt-6 text-sm"><Link className="font-medium text-emerald-900 underline underline-offset-4" state={location.state as unknown} to={admin ? (signup ? '/admin/sign-in' : '/admin/sign-up') : `${signup ? '/sign-in' : '/sign-up'}?returnTo=${encodeURIComponent(returnTo)}`}>{signup ? 'Already registered? Sign in' : 'New here? Create an account'}</Link></p>
  </section>;
}

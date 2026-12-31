import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { Product } from '../catalog/api';
import { useSession } from '../auth/useSession';
import { HttpError } from '../../lib/http';
import { mutateCart } from './api';
import { readCartResult } from './pending';
import type { PendingItem } from './pending';

function AddForm({ product, withQuantity }: { product: Product; withQuantity: boolean }) {
  const { user, status, refresh } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  // Signing in adds the item the shopper picked before, then returns here with the result.
  const [result] = useState(() => withQuantity ? readCartResult(location.state) : undefined);
  const [quantity, setQuantity] = useState(result?.error ? String(result.quantity) : '1');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(result && !result.error ? 'Added to your cart.' : '');
  const [error, setError] = useState(result?.error ?? '');
  const returnTo = `/sign-in?returnTo=${encodeURIComponent(`/products/${product.slug}`)}`;

  // Forget the result, so a refresh does not announce it again.
  useEffect(() => {
    if (result) void navigate(`/products/${product.slug}`, { replace: true, state: null });
  }, [result, navigate, product.slug]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(''); setError('');
    const desired = Number(quantity);
    if (!Number.isInteger(desired) || desired < 1 || desired > 99) { setError('Choose a whole quantity from 1 to 99.'); return; }
    const pendingItem: PendingItem = { productId: product.id, name: product.name, quantity: desired };
    if (!user) { navigate(returnTo, { state: { pendingItem } }); return; }
    setBusy(true);
    try { await mutateCart('add', product.id, desired); setNotice('Added to your cart.'); }
    catch (reason) {
      if (reason instanceof HttpError && reason.status === 401) { await refresh(); navigate(returnTo, { state: { pendingItem } }); }
      else setError(reason instanceof Error ? reason.message : 'Unable to add this item. Please try again.');
    } finally { setBusy(false); }
  }

  return <form onSubmit={submit} noValidate>
    {withQuantity && <label className="mb-4 grid max-w-32 gap-2 text-sm font-medium">Quantity<input type="number" min={1} max={99} step={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} disabled={busy || product.stockQuantity < 1} className="field" /></label>}
    <button type="submit" aria-label={`Add ${product.name} to cart`} disabled={busy || status === 'loading' || product.stockQuantity < 1} className={`btn w-full ${withQuantity ? 'btn-primary' : 'btn-outline'}`}>{busy ? 'Adding…' : product.stockQuantity < 1 ? 'Out of stock' : notice && !withQuantity ? 'Added. Add another' : 'Add to cart'}</button>
    {/* Cards confirm inside the button so the grid does not shift. */}
    {notice && <p role="status" className={withQuantity ? 'mt-2 text-sm text-emerald-900' : 'sr-only'}>{notice}{withQuantity && <> <Link to="/cart" className="font-semibold underline">View cart</Link></>}</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
  </form>;
}

export function AddToCart({ product, withQuantity = false }: { product: Product; withQuantity?: boolean }) {
  const { user } = useSession();
  return <AddForm key={user?.id ?? 'guest'} product={product} withQuantity={withQuantity} />;
}

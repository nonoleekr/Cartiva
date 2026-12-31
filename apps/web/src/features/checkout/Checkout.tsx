import { CustomerOrderDetail, CustomerOrderHistory } from './CustomerOrders';
import { shippingSchema } from './shipping';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { useSession } from '../auth/useSession';
import { HttpError, requestJson } from '../../lib/http';
import { money } from '../../lib/money';
import { useRemote } from '../../lib/useRemote';
import { fetchCart } from '../cart/api';
import { ErrorState, LoadingState } from '../../components/RequestState';

const line = z.object({ productId: z.uuid(), name: z.string(), quantity: z.number().int(), unitPriceMinor: z.number().int() });
const quoteSchema = z.object({ id: z.uuid(), totalMinor: z.number().int(), items: z.array(line), expiresAt: z.string() });
const wrap = <T extends z.ZodType>(data: T) => z.object({ data });
type Shipping = z.infer<typeof shippingSchema>;
type Quote = z.infer<typeof quoteSchema>;
type Intent = { quoteId: string; shipping: Shipping; saveShipping: boolean; key: string };

async function post<T extends z.ZodType>(path: string, schema: T, body: object, key?: string) {
  const { data } = await requestJson('/api/v1/csrf', wrap(z.object({ token: z.string() })));
  return requestJson(path, wrap(schema), { method: 'POST', body: JSON.stringify(body), headers: {
    'Content-Type': 'application/json', 'X-CSRF-Token': data.token, ...(key ? { 'Idempotency-Key': key } : {})
  } });
}

type SummaryLine = { id: string; name: string; quantity: number; totalMinor: number; image: string | undefined };

function OrderSummary({ lines, totalMinor, children }: { lines: SummaryLine[] | null; totalMinor: number; children: ReactNode }) {
  return <aside aria-label="Order summary" className="rounded-xl border border-stone-300 p-5 sm:p-6">
    <h2 className="text-[22px] font-bold">Order summary</h2>
    {lines ? <>
      <ul className="mt-4 grid gap-3.5">{lines.map(item => <li key={item.id} className="flex items-center gap-4">
        {item.image && <img src={item.image} alt="" width={80} height={64} className="h-16 w-20 shrink-0 rounded-lg bg-stone-200 object-cover" />}
        <div className="min-w-0 flex-1"><p className="font-semibold break-words">{item.name}</p><p className="text-sm text-stone-600">Quantity {item.quantity}</p></div>
        <span className="whitespace-nowrap">{money(item.totalMinor)}</span>
      </li>)}</ul>
      <dl className="mt-5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2.5 border-t border-stone-200 pt-4">
        <dt className="text-stone-600">Subtotal</dt><dd className="text-right">{money(totalMinor)}</dd>
        <dt className="text-stone-600">Shipping</dt><dd className="text-right">{money(0)}</dd>
        <dt className="pt-1 text-[22px] font-bold">Total</dt><dd className="pt-1 text-right text-[22px] font-bold">{money(totalMinor)}</dd>
      </dl>
    </> : <p role="status" className="mt-3 text-stone-600">Your items will appear when you review the order.</p>}
    <div className="mt-5 grid gap-3">{children}</div>
  </aside>;
}

function Steps({ reviewing }: { reviewing: boolean }) {
  return <ol className="flex items-center gap-3 text-[15px]">{['Shipping', 'Review'].map((label, index) => {
    const current = reviewing === (index === 1);
    return <li key={label} aria-current={current ? 'step' : undefined} className={`flex items-center gap-2 ${current ? 'font-bold text-emerald-900' : 'text-stone-600'}`}>
      {index > 0 && <span aria-hidden="true" className="mr-1 h-px w-10 bg-stone-400" />}
      <span aria-hidden="true" className={`grid size-7 place-items-center rounded-full border text-sm ${current ? 'border-emerald-900 bg-emerald-900 text-white' : 'border-stone-500'}`}>{index + 1}</span>{label}
    </li>;
  })}</ol>;
}

// Stable identity, so React runs it once when the step mounts instead of on every render.
const focusOnMount = (element: HTMLElement | null) => { element?.focus(); };
const createCartLoader = () => (signal: AbortSignal) => fetchCart(signal);
const button = 'btn btn-primary';
const fields = [
  { name: 'recipientName', label: 'Recipient', autoComplete: 'name', wide: true },
  { name: 'addressLine1', label: 'Address', autoComplete: 'street-address', wide: true },
  { name: 'postalCode', label: 'Postcode', autoComplete: 'postal-code', wide: false },
  { name: 'city', label: 'City', autoComplete: 'address-level2', wide: false }
] as const;

const postcodeHint = '5 digits, such as 50000';

const loadSavedShipping = (signal: AbortSignal) =>
  requestJson('/api/v1/checkout/saved-shipping', wrap(shippingSchema.nullable()), { signal });

function CheckoutShipping() {
  const [attempt, setAttempt] = useState(0);
  return <ShippingLoader key={attempt} retry={() => setAttempt(value => value + 1)} />;
}

function ShippingLoader({ retry }: { retry: () => void }) {
  const result = useRemote(loadSavedShipping);
  const [manual, setManual] = useState(false);
  if (result.status === 'loading') return <LoadingState message="Loading shipping details…" />;
  if (result.status === 'error' && !manual) return <section className="space-y-4 py-10">
    <ErrorState message="Saved shipping is unavailable." retry={retry} />
    <button className={button} onClick={() => setManual(true)}>Enter shipping manually</button>
  </section>;
  return <CheckoutForm saved={result.status === 'ready' ? result.data.data : null} />;
}

function CheckoutForm({ saved }: { saved: Shipping | null }) {
  const navigate = useNavigate();
  const [loadCart, setLoadCart] = useState(createCartLoader);
  const cart = useRemote(loadCart);
  const [quote, setQuote] = useState<Quote>();
  const [intent, setIntent] = useState<Intent>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const shipping = {
      recipientName: String(form.get('recipientName')), addressLine1: String(form.get('addressLine1')),
      city: String(form.get('city')), postalCode: String(form.get('postalCode')), country: 'MY' as const
    };
    setBusy(true);
    setError('');
    try {
      const { data } = await post('/api/v1/checkout/quotes', quoteSchema, {});
      setQuote(data);
      setIntent({ quoteId: data.id, shipping, saveShipping: form.get('saveShipping') === 'on', key: crypto.randomUUID() });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to review checkout.');
    } finally { setBusy(false); }
  }

  async function place() {
    if (!intent || busy) return;
    setBusy(true);
    setError('');
    try {
      const { key, ...body } = intent;
      const { data } = await post('/api/v1/orders', z.object({ id: z.uuid() }), body, key);
      void fetchCart().catch(() => undefined); // Refreshes the header count.
      navigate('/orders/' + data.id, { replace: true, state: { placed: true } });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to place the order.');
      if (reason instanceof HttpError && reason.status === 409) {
        setQuote(undefined);
        setIntent(undefined);
        setLoadCart(createCartLoader);
      }
    } finally { setBusy(false); }
  }

  const cartItems = cart.status === 'ready' ? cart.data.data.items : null;
  if (!quote && cartItems?.length === 0) return <section className="py-10">
    <h1 className="page-title">Checkout</h1>
    <h2 className="mt-8 text-xl font-semibold">Your cart is empty</h2>
    <p className="mt-3 text-stone-600">Add something to your cart before checking out.</p>
    <Link to="/" className="btn btn-primary mt-6">Browse products</Link>
  </section>;

  const images = new Map(cartItems?.map(item => [item.productId, item.imagePath]));
  const lines: SummaryLine[] | null = quote
    ? quote.items.map(item => ({ id: item.productId, name: item.name, quantity: item.quantity, totalMinor: item.unitPriceMinor * item.quantity, image: images.get(item.productId) }))
    : cartItems?.map(item => ({ id: item.productId, name: item.productName, quantity: item.quantity, totalMinor: item.lineTotalMinor, image: item.imagePath })) ?? null;
  const totalMinor = quote?.totalMinor ?? (cart.status === 'ready' ? cart.data.data.subtotalMinor : 0);
  const reviewing = Boolean(quote && intent);

  return <section className="py-8 sm:py-10">
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"><h1 className="page-title">Checkout</h1><Steps reviewing={reviewing} /></div>
    <p className="notice mt-5"><strong>This is a demo.</strong> Use a fictional address. No payment is collected.</p>
    <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <div>
        <form id="shipping-form" onSubmit={review} hidden={reviewing}>
          <h2 className="text-[22px] font-bold">Shipping address</h2>
          {saved && <p className="mt-2 text-[15px] text-stone-600">Your saved shipping details are prefilled. You can edit them for this order.</p>}
          <fieldset disabled={busy} className="mt-5 grid gap-5 items-start sm:grid-cols-[1fr_2fr]">
            {fields.map(({ name, label, autoComplete, wide }) => <label key={name} className={`grid gap-1.5 text-[15px] font-semibold ${wide ? 'sm:col-span-2' : ''}`}>{label}
              <input name={name} defaultValue={saved?.[name] ?? ''} required autoComplete={autoComplete} maxLength={name === 'postalCode' ? 5 : 120}
                pattern={name === 'postalCode' ? '[0-9]{5}' : undefined} inputMode={name === 'postalCode' ? 'numeric' : undefined}
                title={name === 'postalCode' ? postcodeHint : undefined} aria-describedby={name === 'postalCode' ? 'postcode-hint' : undefined} className="field w-full" />
              {name === 'postalCode' && <span id="postcode-hint" aria-hidden="true" className="text-sm font-normal text-stone-600">{postcodeHint}</span>}</label>)}
            <p className="text-[15px] text-stone-600 sm:col-span-2">Ships within Malaysia only.</p>
            <label className="flex min-h-11 items-center gap-3 sm:col-span-2"><input type="checkbox" name="saveShipping" className="size-5 accent-emerald-900" /> Save this address for future orders</label>
          </fieldset>
        </form>
        {reviewing && quote && intent && <div>
          <h2 ref={focusOnMount} tabIndex={-1} className="text-[22px] font-bold outline-none">Review your order</h2>
          <div className="mt-5 flex items-start justify-between gap-4 rounded-xl border border-stone-300 p-5">
            <div><h3 className="font-semibold">Ship to</h3>
              <address className="mt-1.5 leading-7 text-stone-700 not-italic">{intent.shipping.recipientName}<br />{intent.shipping.addressLine1}<br />{intent.shipping.postalCode} {intent.shipping.city}<br />Malaysia</address>
              {intent.saveShipping && <p className="mt-2 text-sm text-stone-600">This address will be saved when the order is placed.</p>}</div>
            <button type="button" className="min-h-11 cursor-pointer font-semibold text-emerald-900 underline underline-offset-4 disabled:opacity-50" disabled={busy}
              onClick={() => { setQuote(undefined); setIntent(undefined); setError(''); }}>Edit<span className="sr-only"> shipping</span></button>
          </div>
          <p className="mt-5 text-[15px] text-stone-600">Review expires at {new Date(quote.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>
        </div>}
        <Link to="/cart" className="mt-6 inline-flex min-h-11 items-center underline underline-offset-4">Back to cart</Link>
      </div>
      <OrderSummary lines={lines} totalMinor={totalMinor}>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">{error}</p>}
        {reviewing ? <button key="place" type="button" className={button} disabled={busy} onClick={() => void place()}>{busy ? 'Placing…' : 'Place simulated order'}</button>
          : <button key="review" form="shipping-form" className={button} disabled={busy}>{busy ? 'Checking…' : 'Review order'}</button>}
        {!reviewing && <p className="text-center text-sm text-stone-600">You can check everything before placing the order.</p>}
      </OrderSummary>
    </div>
  </section>;
}

export function CheckoutScreen({ mode }: { mode: 'checkout' | 'history' | 'order' }) {
  const { user, status, refresh } = useSession();
  const { id = '' } = useParams();
  if (status === 'loading') return <LoadingState message="Checking your account…" />;
  if (status === 'error') return <ErrorState message="Unable to check your account." retry={() => void refresh()} />;
  const path = mode === 'checkout' ? '/checkout' : mode === 'history' ? '/orders' : '/orders/' + id;
  if (!user) return <p className="py-10"><Link className="underline" to={'/sign-in?returnTo=' + encodeURIComponent(path)}>Sign in to continue</Link></p>;
  if (mode === 'checkout') return <CheckoutShipping key={user.id} />;
  if (mode === 'history') return <CustomerOrderHistory key={user.id} />;
  return <CustomerOrderDetail key={user.id + ':' + id} id={id} />;
}

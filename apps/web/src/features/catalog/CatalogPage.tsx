import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Pagination } from '../../components/Pagination';
import { ErrorState } from '../../components/RequestState';
import { useRemote } from '../../lib/useRemote';
import { fetchCategories, fetchProducts } from './api';
import { ProductCard } from './ProductCard';

const grid = 'grid grid-cols-2 gap-x-3.5 gap-y-6 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-4';

function CategoryChips({ selected, choose, retry }: { selected: string; choose: (slug: string) => void; retry: () => void }) {
  const state = useRemote(fetchCategories);
  const categories = state.status === 'ready' ? state.data.data : [];
  return <div role="group" aria-label="Category" className="col-span-2 flex flex-wrap items-center gap-2 lg:col-span-1 lg:row-start-2">
    {[{ slug: '', name: 'All' }, ...categories].map(({ slug, name }) => <button key={slug} type="button" aria-pressed={slug === selected} onClick={() => choose(slug)}
      className={`min-h-11 cursor-pointer rounded-full border px-4.5 text-[15px] font-semibold ${slug === selected ? 'border-emerald-900 bg-emerald-900 text-white' : 'border-stone-400 bg-white hover:bg-stone-100'}`}>{name}</button>)}
    {state.status === 'error' && <><p role="alert" className="text-[15px] text-red-800">Categories didn’t load.</p>
      <button type="button" onClick={retry} className="min-h-11 text-[15px] font-semibold underline underline-offset-4">Try again</button></>}
  </div>;
}

function LoadingGrid() {
  return <><p role="status" className="sr-only">Loading products…</p>
    <div aria-hidden="true" className={grid}>{Array.from({ length: 8 }, (_, index) => <div key={index}>
      <div className="aspect-square rounded-lg bg-stone-200 sm:aspect-4/3" /><div className="mt-3 h-5 w-2/3 rounded bg-stone-200" /><div className="mt-4 h-11 rounded-lg bg-stone-100" />
    </div>)}</div></>;
}

function CatalogResults({ query, retry, onTotal, changePage }: {
  query: string; retry: () => void; onTotal: (total: number) => void; changePage: (page: number) => void;
}) {
  const load = useCallback(async (signal: AbortSignal) => {
    const page = await fetchProducts(query, signal);
    if (!signal.aborted) onTotal(page.meta.totalItems);
    return page;
  }, [query, onTotal]);
  const state = useRemote(load);
  if (state.status === 'loading') return <LoadingGrid />;
  if (state.status === 'error') return <><ErrorState message={state.message} retry={retry} /><Link to="/" className="underline">Reset filters</Link></>;
  const { data, meta } = state.data;
  return <>
    {data.length ? <div className={grid}>{data.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      : <div className="py-12"><h2 className="text-xl font-semibold">No products on this page</h2><p className="mt-3 text-stone-600">Try another search or reset your filters.</p><Link to="/" className="btn btn-outline mt-5">Reset filters</Link></div>}
    {meta.totalPages > 0 && <Pagination label="Catalog pages" page={meta.page} total={meta.totalPages} hasNext={meta.page < meta.totalPages} change={changePage} />}
  </>;
}

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const [attempt, setAttempt] = useState(0);
  const [categoryAttempt, setCategoryAttempt] = useState(0);
  const [total, setTotal] = useState<number>();
  const query = new URLSearchParams(params); query.set('pageSize', '8');
  const serialized = query.toString();
  const search = params.get('q') ?? '';

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key !== 'page') next.delete('page');
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update('q', String(new FormData(event.currentTarget).get('q') ?? '').trim());
  }

  return <section className="pt-5 pb-4 sm:pt-11">
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-3 sm:mb-6 lg:gap-x-12 lg:gap-y-7">
      <div className="col-span-2 mb-1 lg:col-span-1 lg:mb-0">
        <h1 className="page-title max-sm:text-[25px]">Find your everyday essentials.</h1>
        <p className="mt-2 hidden text-lg text-stone-600 sm:block">Simple things for desk, home and travel.</p>
      </div>
      <form key={search} role="search" onSubmit={submit} className="flex gap-2 lg:w-95">
        <label htmlFor="catalog-search" className="sr-only">Search products</label>
        <input id="catalog-search" name="q" type="search" defaultValue={search} maxLength={100} placeholder="Search products" className="field min-w-0 flex-1" />
        <button aria-label="Search" className="btn btn-primary w-11 px-0 max-sm:hidden"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="9" cy="9" r="5.5" /><path d="M13.2 13.2 17 17" /></svg></button>
      </form>
      <div className="flex items-center justify-end gap-4 text-[15px] lg:col-start-2 lg:row-start-2">
        <p role="status" className="text-stone-600 max-sm:sr-only">{total !== undefined && `${total} ${total === 1 ? 'product' : 'products'}`}</p>
        <label className="flex items-center gap-2 font-semibold"><span className="max-sm:sr-only">Sort by</span>
          <select value={params.get('sort') ?? 'newest'} onChange={(event) => update('sort', event.target.value === 'newest' ? '' : event.target.value)} className="field max-sm:w-28">
            <option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name</option>
          </select></label>
      </div>
      <CategoryChips key={categoryAttempt} retry={() => setCategoryAttempt((value) => value + 1)} selected={params.get('category') ?? ''} choose={(slug) => update('category', slug)} />
    </div>
    <CatalogResults key={`${serialized}:${attempt}`} query={serialized} retry={() => setAttempt((value) => value + 1)} onTotal={setTotal} changePage={(page) => update('page', String(page))} />
  </section>;
}

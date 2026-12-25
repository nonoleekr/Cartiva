import { Link } from 'react-router';
import type { Product } from './api';
import { money } from '../../lib/money';
import { AddToCart } from '../cart/AddToCart';

// Matches the low-stock threshold shown in the Admin Portal.
const LOW_STOCK = 5;

export function ProductCard({ product }: { product: Product }) {
  const low = product.stockQuantity > 0 && product.stockQuantity <= LOW_STOCK;
  return <article className="flex min-w-0 flex-col">
    <Link to={`/products/${product.slug}`} className="block" aria-label={`View ${product.name}`}>
      <img src={product.imagePath} alt="" width={960} height={720} loading="lazy" className="aspect-square w-full rounded-lg bg-stone-200 object-cover sm:aspect-4/3" />
    </Link>
    <div className="mt-3 leading-snug sm:flex sm:justify-between sm:gap-3">
      <h2 className="min-w-0 font-semibold break-words"><Link to={`/products/${product.slug}`} className="text-emerald-950 hover:underline">{product.name}</Link></h2>
      <p className="font-bold whitespace-nowrap">{money(product.priceMinor)}</p>
    </div>
    <p className="mt-1 text-sm text-stone-600"><span className="hidden sm:inline">{product.category.name}</span>
      {low && <span className="font-semibold text-amber-800"><span aria-hidden="true" className="hidden sm:inline"> · </span>Only {product.stockQuantity} left</span>}</p>
    <div className="mt-auto pt-3"><AddToCart product={product} /></div>
  </article>;
}

import { useState } from 'react';
import { Filter, Search as SearchIcon, SlidersHorizontal, Star, X } from 'lucide-react';
import { products } from '../data/productData';
import { substituteRecommendations } from '../services/recommendations';
import { ProductVisual } from '../components/ProductVisual';
import type { Product, SearchFilters } from '../types';

interface SearchProps {
  filters: SearchFilters;
  onFiltersChange: (filters: SearchFilters) => void;
  onAddProduct: (product: Product, source?: 'search' | 'suggestion' | 'manual') => void;
}

export function Search({ filters, onFiltersChange, onAddProduct }: SearchProps) {
  const [selected, setSelected] = useState<Product | null>(null);
  const results = products.filter((product) => {
    const query = filters.query.toLocaleLowerCase();
    const matchesQuery = !query || [product.name, product.brand, ...product.aliases].some((value) => value.toLocaleLowerCase().includes(query));
    const matchesBrand = !filters.brand || product.brand.toLocaleLowerCase().includes(filters.brand.toLocaleLowerCase());
    const matchesMax = filters.maxPrice === undefined || product.price <= filters.maxPrice;
    const matchesMin = filters.minPrice === undefined || product.price >= filters.minPrice;
    return matchesQuery && matchesBrand && matchesMax && matchesMin && (!filters.onlyAvailable || product.available);
  });

  return (
    <div className="screen-page search-page">
      <header className="screen-header"><div><span className="eyebrow">VOICE-ACTIVATED SEARCH</span><h1>Find something</h1></div><button className="icon-button"><SlidersHorizontal size={18} /></button></header>
      <label className="search-field search-field-large"><SearchIcon size={18} /><input autoFocus value={filters.query} onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })} placeholder="Search products, brands…" /><button onClick={() => onFiltersChange({ ...filters, query: '' })} aria-label="Clear search"><X size={16} /></button></label>
      <div className="filter-row"><button className={filters.maxPrice !== undefined ? 'filter-chip active' : 'filter-chip'} onClick={() => onFiltersChange({ ...filters, maxPrice: filters.maxPrice ? undefined : 5 })}><Filter size={14} /> Under $5</button><button className={filters.onlyAvailable ? 'filter-chip active' : 'filter-chip'} onClick={() => onFiltersChange({ ...filters, onlyAvailable: !filters.onlyAvailable })}>In stock</button><span className="result-count">{results.length} results</span></div>
      {filters.brand && <div className="active-filter">Brand: {filters.brand} <button onClick={() => onFiltersChange({ ...filters, brand: undefined })}><X size={13} /></button></div>}
      <div className="search-results">{results.map((product) => <article className="product-card" key={product.id} onClick={() => setSelected(product)}><ProductVisual product={product} size="medium" /><div className="product-card-body"><div className="product-card-top"><span className="category-label">{product.category}</span>{product.onSale && <span className="sale-label">SALE</span>}</div><h3>{product.name}</h3><p>{product.brand} · {product.size}</p><div className="product-meta"><span className="rating"><Star size={13} fill="currentColor" /> {product.rating}</span><strong>${product.price.toFixed(2)}</strong></div></div><button className="add-product-button" onClick={(event) => { event.stopPropagation(); onAddProduct(product, 'search'); }} aria-label={`Add ${product.name}`}>+</button></article>)}{results.length === 0 && <div className="empty-state compact-empty"><SearchIcon size={26} /><h3>No products found</h3><p>Try a broader phrase or remove a filter.</p></div>}</div>
      {selected && <div className="detail-sheet" role="dialog"><button className="sheet-close" onClick={() => setSelected(null)} aria-label="Close product details"><X size={18} /></button><ProductVisual product={selected} size="large" /><span className="eyebrow">PRODUCT DETAIL</span><h2>{selected.name}</h2><p>{selected.brand} · {selected.size} · ${selected.price.toFixed(2)}</p><button className="primary-button" onClick={() => { onAddProduct(selected, 'search'); setSelected(null); }}>Add to list <PlusGlyph /></button>{substituteRecommendations(selected.id).length > 0 && <div className="substitute-box"><strong>Prefer an alternative?</strong><span>Try these substitutes if this one is unavailable.</span>{substituteRecommendations(selected.id).slice(0, 2).map((substitute) => substitute && <button key={substitute.id} onClick={() => { onAddProduct(substitute, 'search'); setSelected(null); }}><ProductVisual product={substitute} size="small" /><span>{substitute.name}</span><strong>${substitute.price.toFixed(2)}</strong></button>)}</div>}</div>}
    </div>
  );
}

function PlusGlyph() { return <span aria-hidden="true">+</span>; }

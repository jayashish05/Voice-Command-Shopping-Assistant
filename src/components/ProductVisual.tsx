import type { Product } from '../types';

export function ProductVisual({ product, size = 'medium' }: { product: Product; size?: 'small' | 'medium' | 'large' }) {
  return <span className={`product-visual product-visual-${size}`} aria-hidden="true">{product.emoji}</span>;
}

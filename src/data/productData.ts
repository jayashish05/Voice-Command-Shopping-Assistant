import rawProducts from './products.seed.json';
import kaggleProducts from './products.kaggle.json';
import { additionalProducts } from './additionalProducts';
import type { Product } from '../types';

export const products = [...(rawProducts as Product[]), ...additionalProducts, ...(kaggleProducts as Product[])];

export const productById = new Map(products.map((product) => [product.id, product]));

const productSearchTerms = products
  .flatMap((product) => [product.name, ...product.aliases].map((term) => ({ product, term: term.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') })))
  .filter(({ term }) => term.length > 1)
  .sort((a, b) => b.term.length - a.term.length || b.product.name.length - a.product.name.length);

export function findProductByText(text: string): Product | undefined {
  const normalized = text.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return productSearchTerms.find(({ term }) => normalized.includes(term))?.product;
}

export function categoryForProduct(name: string): Product['category'] {
  return findProductByText(name)?.category ?? 'Pantry';
}

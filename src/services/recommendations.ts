import { recipes } from '../data/recipeData';
import { findProductByText, productById, products } from '../data/productData';
import type { Recommendation, ShoppingHistory, ShoppingItem } from '../types';

function daysSince(timestamp: number) {
  return Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
}

const pairingMap: Record<string, string[]> = {
  sourdough: ['butter', 'eggs', 'cheddar', 'avocado'],
  eggs: ['whole-milk', 'cheddar', 'spinach', 'sourdough', 'onion'],
  'whole-milk': ['eggs', 'sourdough', 'coffee', 'greek-yogurt'],
  butter: ['sourdough', 'eggs', 'all-purpose-flour', 'honey'],
  spinach: ['eggs', 'onion', 'cheddar', 'mushrooms'],
  pasta: ['tomato-sauce', 'olive-oil', 'onion', 'parmesan'],
  tomato: ['onion', 'olive-oil', 'cheddar', 'sourdough'],
  'chicken-breast': ['white-rice', 'broccoli', 'lemon', 'olive-oil'],
  avocado: ['sourdough', 'lemon', 'tomato', 'eggs'],
};

export function buildRecommendations(history: ShoppingHistory[], items: ShoppingItem[]): Recommendation[] {
  const currentMonth = new Date().getMonth() + 1;
  const openItems = items.filter((item) => !item.checked);
  // A new account should look genuinely empty. Catalog data is never a reason
  // by itself to show mock-looking picks before the shopper has a list/history.
  if (openItems.length === 0 && history.length === 0) return [];
  const inList = new Set(openItems.map((item) => item.productId ?? findProductByText(item.name)?.id).filter(Boolean));
  const result: Recommendation[] = [];
  const added = new Set<string>();

  const addRecommendation = (recommendation: Recommendation, allowListedItem = false) => {
    if (added.has(recommendation.product.id)) return;
    if (!allowListedItem && inList.has(recommendation.product.id)) return;
    result.push(recommendation);
    added.add(recommendation.product.id);
  };

  const historyByProduct = new Map<string, ShoppingHistory[]>();
  history.forEach((entry) => {
    if (!entry.productId) return;
    const existing = historyByProduct.get(entry.productId) ?? [];
    existing.push(entry);
    historyByProduct.set(entry.productId, existing);
  });

  [...historyByProduct.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5)
    .forEach(([productId, entries]) => {
      const product = productById.get(productId);
      const latest = [...entries].sort((a, b) => b.purchasedAt - a.purchasedAt)[0];
      if (!product) return;
      if (!inList.has(product.id)) {
        if (latest && daysSince(latest.purchasedAt) >= product.reorderAfterDays) {
          addRecommendation({ id: `low-${product.id}`, type: 'low-stock', title: `Running low on ${product.name}?`, reason: `It’s been ${daysSince(latest.purchasedAt)} days since your last purchase`, product });
        } else {
          addRecommendation({ id: `history-${product.id}`, type: 'history', title: `Bring back ${product.name}`, reason: `You’ve bought it ${entries.length} times before`, product });
        }
      }
    });

  // If several ingredients for a known recipe are already present, suggest the missing one.
  // The full catalog is searched on demand by the recipe resolver. Keep the
  // synchronous render-time heuristic bounded so a 25k-record dataset never
  // makes opening the List screen expensive.
  recipes.slice(0, 500).forEach((recipe) => {
    const present = recipe.ingredients.filter((ingredient) => Boolean(ingredient.productId) && inList.has(ingredient.productId as string));
    const missing = recipe.ingredients.find((ingredient) => Boolean(ingredient.productId) && !inList.has(ingredient.productId as string));
    const product = missing?.productId ? productById.get(missing.productId) : undefined;
    const minimumPresent = Math.max(2, Math.ceil(recipe.ingredients.length * 0.5));
    if (present.length < minimumPresent || !product) return;
    addRecommendation({ id: `recipe-${recipe.id}-${product.id}`, type: 'recipe', title: `Finish your ${recipe.name}`, reason: `You already have ${present.length} of ${recipe.ingredients.length} ingredients; add ${product.name} to complete it`, product });
  });

  // Explainable pairings make the list feel useful immediately after a voice add.
  openItems.slice(0, 4).forEach((item) => {
    const resolvedProductId = item.productId ?? findProductByText(item.name)?.id;
    const pairings = pairingMap[resolvedProductId ?? ''] ?? [];
    pairings.forEach((pairingId) => {
      const product = productById.get(pairingId);
      if (!product) return;
      addRecommendation({ id: `pairing-${item.id}-${product.id}`, type: 'pairing', title: `${product.name} goes well with ${item.name}`, reason: `A practical pairing for the items already on your list`, product });
    });
  });

  // A quantity of one is useful context even before the user has a purchase history.
  openItems
    .filter((item) => item.quantity <= 1 && item.productId)
    .slice(0, 2)
    .forEach((item) => {
      const product = productById.get(item.productId as string);
      if (!product) return;
      addRecommendation({ id: `low-list-${product.id}`, type: 'low-stock', title: `Running low on ${product.name}?`, reason: `You only have ${item.quantity} ${item.unit} on your active list`, product }, true);
    });

  products
    .filter((product) => product.seasonMonths.includes(currentMonth))
    .forEach((product) => addRecommendation({ id: `season-${product.id}`, type: 'seasonal', title: `${product.name} is in season`, reason: 'Fresh, well-timed, and ready for your list', product }));

  products
    .filter((product) => product.onSale)
    .forEach((product) => addRecommendation({ id: `sale-${product.id}`, type: 'sale', title: `${product.name} is on sale`, reason: 'A smart add for your next shop', product }));

  // Always provide one explainable local suggestion after the first list item,
  // even when the item is a free-text ingredient or an AI provider is offline.
  if (result.length === 0 && openItems.length > 0) {
    const fallback = products.find((product) => product.available && !inList.has(product.id));
    if (fallback) addRecommendation({ id: `fallback-${fallback.id}`, type: 'pairing', title: `Consider ${fallback.name}`, reason: 'A practical catalog suggestion based on your active shopping list', product: fallback });
  }

  return result.slice(0, 8);
}

export function substituteRecommendations(productId: string) {
  return (productById.get(productId)?.substituteIds ?? []).map((id) => productById.get(id)).filter(Boolean);
}

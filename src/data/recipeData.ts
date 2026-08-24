import rawRecipes from './recipes.kaggle.json';
import type { Recipe } from '../types';

// Small, transparent recipe bundles keep the demo useful without requiring an AI call.
// The ingredient model can later be populated from the selected recipe dataset.
const curatedRecipes: Recipe[] = [
  {
    id: 'vegetable-omelette',
    name: 'Vegetable omelette',
    aliases: ['omelette', 'omelet', 'omlette', 'egg omelette', 'egg omelet'],
    summary: 'A quick omelette with eggs, cheese, greens, onion, milk, and butter.',
    ingredients: [
      { productId: 'eggs', quantity: 1, unit: 'dozen' },
      { productId: 'whole-milk', quantity: 1, unit: 'carton' },
      { productId: 'cheddar', quantity: 1, unit: 'block' },
      { productId: 'spinach', quantity: 1, unit: 'bag' },
      { productId: 'onion', quantity: 1, unit: 'bag' },
      { productId: 'butter', quantity: 1, unit: 'box' },
    ],
  },
  {
    id: 'pancakes',
    name: 'Pancakes',
    aliases: ['pancake', 'pancakes', 'hotcakes'],
    summary: 'Classic pancakes with flour, eggs, milk, butter, and honey.',
    ingredients: [
      { productId: 'all-purpose-flour', quantity: 1, unit: 'bag' },
      { productId: 'eggs', quantity: 1, unit: 'dozen' },
      { productId: 'whole-milk', quantity: 1, unit: 'carton' },
      { productId: 'butter', quantity: 1, unit: 'box' },
      { productId: 'honey', quantity: 1, unit: 'bottle' },
    ],
  },
  {
    id: 'tomato-pasta',
    name: 'Tomato pasta',
    aliases: ['pasta dinner', 'tomato pasta', 'spaghetti dinner'],
    summary: 'A pantry-friendly pasta with tomato sauce, onion, garlic, and olive oil.',
    ingredients: [
      { productId: 'pasta', quantity: 1, unit: 'box' },
      { productId: 'tomato-sauce', quantity: 1, unit: 'jar' },
      { productId: 'onion', quantity: 1, unit: 'bag' },
      { productId: 'olive-oil', quantity: 1, unit: 'bottle' },
    ],
  },
  {
    id: 'avocado-toast',
    name: 'Avocado toast',
    aliases: ['avocado toast', 'avocado sandwich'],
    summary: 'Sourdough toast with avocado, lemon, and olive oil.',
    ingredients: [
      { productId: 'sourdough', quantity: 1, unit: 'loaf' },
      { productId: 'avocado', quantity: 2, unit: 'count' },
      { productId: 'lemon', quantity: 1, unit: 'bag' },
      { productId: 'olive-oil', quantity: 1, unit: 'bottle' },
    ],
  },
  {
    id: 'chicken-biryani',
    name: 'Chicken biryani',
    aliases: ['chicken biryani', 'biryani with chicken', 'chicken biriyani', 'biriyani'],
    summary: 'A fragrant chicken and rice biryani with aromatics, yogurt, herbs, and warm spices.',
    ingredients: [
      { productId: 'chicken-breast', quantity: 1, unit: 'pack' },
      { productId: 'basmati-rice', quantity: 1, unit: 'bag' },
      { productId: 'onion', quantity: 1, unit: 'bag' },
      { productId: 'garlic', quantity: 1, unit: 'bag' },
      { productId: 'ginger', quantity: 1, unit: 'piece' },
      { productId: 'plain-yogurt', quantity: 1, unit: 'tub' },
      { productId: 'tomato', quantity: 1, unit: 'box' },
      { productId: 'cilantro', quantity: 1, unit: 'bunch' },
      { productId: 'mint', quantity: 1, unit: 'bunch' },
      { productId: 'garam-masala', quantity: 1, unit: 'jar' },
      { productId: 'cinnamon', quantity: 1, unit: 'jar' },
      { productId: 'cardamom', quantity: 1, unit: 'jar' },
      { productId: 'cloves', quantity: 1, unit: 'jar' },
      { productId: 'lemon', quantity: 1, unit: 'bag' },
    ],
  },
];

export let recipes: Recipe[] = [...curatedRecipes, ...(rawRecipes as Recipe[])];

export const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));

export interface RecipeCandidate {
  recipe: Recipe;
  score: number;
}

const recipeStopWords = new Set(['a', 'an', 'the', 'i', 'want', 'to', 'make', 'cook', 'prepare', 'some', 'for', 'my', 'list', 'ingredients', 'ingredient', 'recipe', 'please', 'add', 'get', 'need', 'of', 'with', 'and']);
const recipeTokenSynonyms: Record<string, string[]> = {
  mutton: ['lamb', 'goat', 'gosht'],
  lamb: ['mutton', 'goat', 'gosht'],
  goat: ['mutton', 'lamb', 'gosht'],
  gosht: ['mutton', 'lamb', 'goat'],
  biriyani: ['biryani'],
  biryani: ['biriyani'],
};

function normalize(value: string) {
  return value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function findRecipeByText(text: string) {
  const normalized = normalize(text);
  return recipes
    .flatMap((recipe) => [recipe.name, ...recipe.aliases].map((term) => ({ recipe, term: normalize(term) })))
    .filter((candidate) => normalized.includes(candidate.term))
    .sort((a, b) => b.term.length - a.term.length)[0]?.recipe;
}

export function registerRecipes(nextRecipes: Recipe[]) {
  const additions = nextRecipes.filter((recipe) => !recipeById.has(recipe.id));
  if (additions.length === 0) return;
  recipes = [...recipes, ...additions];
  additions.forEach((recipe) => recipeById.set(recipe.id, recipe));
}

let fullCatalogPromise: Promise<Recipe[]> | null = null;

/** Load the full normalized dataset only when a recipe command/list analysis needs it. */
export async function loadRecipeCatalog(): Promise<Recipe[]> {
  if (!fullCatalogPromise) {
    fullCatalogPromise = fetch('/data/recipes.catalog.json')
      .then((response) => response.ok ? response.json() as Promise<Recipe[]> : [])
      .catch(() => []);
  }
  const loaded = await fullCatalogPromise;
  registerRecipes(loaded);
  return recipes;
}

function recipeTokens(value: string) {
  return normalize(value).split(' ').filter((token) => token.length > 1 && !recipeStopWords.has(token));
}

function recipeTokensMatch(queryToken: string, termToken: string) {
  return queryToken === termToken || recipeTokenSynonyms[queryToken]?.includes(termToken) === true;
}

/**
 * Find likely recipes across the complete catalog. The caller can pass the
 * small instant catalog without waiting, while this function transparently
 * expands to all normalized Kaggle records on first use.
 */
export async function findRecipeCandidates(text: string, limit = 12): Promise<RecipeCandidate[]> {
  await loadRecipeCatalog();
  const normalized = normalize(text);
  const queryTokens = new Set(recipeTokens(text));
  if (queryTokens.size === 0) return [];

  const scored = recipes
    .map((recipe) => {
      const terms = [recipe.name, ...recipe.aliases];
      const exact = terms.some((term) => normalized.includes(normalize(term)));
      const best = terms.reduce((score, term) => {
        const termTokens = new Set(recipeTokens(term));
        const overlap = [...queryTokens].filter((token) => [...termTokens].some((termToken) => recipeTokensMatch(token, termToken))).length;
        if (!overlap) return score;
        return Math.max(score, (overlap / queryTokens.size) * 70 + (overlap / Math.max(1, termTokens.size)) * 30);
      }, 0);
      return { recipe, score: exact ? 100 : best };
    })
    .filter((candidate) => candidate.score >= 35);

  // Keep the first record for duplicate titles. Curated, transparent bundles
  // are registered before the imported dataset and therefore win ties when a
  // source row is incomplete or has noisy ingredient extraction.
  const unique = new Map<string, RecipeCandidate>();
  scored.forEach((candidate) => {
    const key = normalize(candidate.recipe.name);
    if (!unique.has(key)) unique.set(key, candidate);
  });

  return [...unique.values()]
    .sort((a, b) => b.score - a.score || a.recipe.name.localeCompare(b.recipe.name))
    .slice(0, limit);
}

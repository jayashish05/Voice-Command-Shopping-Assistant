export type Screen = 'home' | 'list' | 'search' | 'suggestions' | 'profile';

export type Category =
  | 'Produce'
  | 'Dairy'
  | 'Bakery'
  | 'Pantry'
  | 'Meat & Protein'
  | 'Snacks'
  | 'Beverages'
  | 'Household';

export type LocaleCode = 'en-US' | 'hi-IN' | 'es-ES' | 'fr-FR' | 'de-DE' | 'ja-JP';

export type VoicePhase = 'idle' | 'listening' | 'processing' | 'confirmation' | 'error';

export interface Product {
  id: string;
  name: string;
  aliases: string[];
  category: Category;
  brand: string;
  size: string;
  unit: string;
  price: number;
  currency: string;
  available: boolean;
  rating: number;
  emoji: string;
  substituteIds: string[];
  seasonMonths: number[];
  onSale: boolean;
  reorderAfterDays: number;
}

export interface ShoppingItem {
  id: string;
  productId?: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  brand?: string;
  size?: string;
  checked: boolean;
  addedVia: 'voice' | 'manual' | 'suggestion' | 'search';
  createdAt: number;
  updatedAt: number;
}

export interface ShoppingHistory {
  id: string;
  productId?: string;
  name: string;
  category: Category;
  quantity: number;
  purchasedAt: number;
}

export interface UserProfile {
  uid: string;
  handle: string;
  email?: string;
  locale: LocaleCode;
  onboardingComplete: boolean;
  isGuest: boolean;
  createdAt: number;
}

export interface SearchFilters {
  query: string;
  brand?: string;
  maxPrice?: number;
  minPrice?: number;
  onlyAvailable?: boolean;
}

export interface RecipeIngredient {
  productId?: string;
  name?: string;
  quantity: number;
  unit?: string;
}

export interface Recipe {
  id: string;
  name: string;
  aliases: string[];
  summary: string;
  ingredients: RecipeIngredient[];
}

export type VoiceIntent =
  | { type: 'add'; itemName: string; quantity: number; unit?: string; filters?: { brand?: string; size?: string }; rawTranscript: string }
  | { type: 'addRecipe'; recipeId: string; recipeName: string; rawTranscript: string }
  | { type: 'remove'; itemName: string; rawTranscript: string }
  | { type: 'updateQuantity'; itemName: string; quantity: number; unit?: string; rawTranscript: string }
  | { type: 'complete'; itemName: string; rawTranscript: string }
  | { type: 'search'; filters: SearchFilters; rawTranscript: string }
  | { type: 'undo'; rawTranscript: string }
  | { type: 'unknown'; rawTranscript: string };

export type VoiceIntentBatch = VoiceIntent[];

export interface Recommendation {
  id: string;
  type: 'history' | 'low-stock' | 'seasonal' | 'sale' | 'substitute' | 'pairing' | 'recipe' | 'ai';
  title: string;
  reason: string;
  product: Product;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

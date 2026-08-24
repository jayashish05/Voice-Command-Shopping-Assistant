import { productById, findProductByText } from '../data/productData';
import { findRecipeByText, findRecipeCandidates, recipeById, type RecipeCandidate } from '../data/recipeData';
import type { LocaleCode, Recommendation, ShoppingHistory, ShoppingItem, VoiceIntentBatch } from '../types';

interface AiSuggestionShape {
  productId?: string;
  title?: string;
  reason?: string;
}

interface AiVoiceShape {
  type?: string;
  recipeId?: string;
  recipeName?: string;
  productId?: string;
  itemName?: string;
  quantity?: number;
  unit?: string;
}

export class AiProviderError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'AiProviderError';
  }
}

const aiProvider = (import.meta.env.VITE_AI_PROVIDER?.trim().toLowerCase() || (import.meta.env.VITE_GROQ_API_KEY ? 'groq' : 'gemini')) as 'groq' | 'gemini';
const geminiModel = import.meta.env.VITE_GEMINI_MODEL?.trim() || 'gemini-3.6-flash';
const groqModel = import.meta.env.VITE_GROQ_MODEL?.trim() || 'openai/gpt-oss-20b';

function providerApiKey() {
  return aiProvider === 'groq'
    ? import.meta.env.VITE_GROQ_API_KEY?.trim()
    : import.meta.env.VITE_GEMINI_API_KEY?.trim();
}

function providerLabel() {
  return aiProvider === 'groq' ? 'Groq' : 'Gemini';
}

export function aiInsightsEnabled() {
  return Boolean(import.meta.env.VITE_INSIGHTS_API_URL || providerApiKey());
}

function providerUrl() {
  return `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`;
}

function promptFromBody(body: unknown) {
  if (!body || typeof body !== 'object') return String(body ?? '');
  const candidate = body as { prompt?: unknown; contents?: Array<{ parts?: Array<{ text?: string }> }> };
  if (typeof candidate.prompt === 'string') return candidate.prompt;
  return candidate.contents?.flatMap((content) => content.parts ?? []).map((part) => part.text ?? '').join('\n') ?? JSON.stringify(body);
}

async function requestProvider(endpoint: string | undefined, apiKey: string | undefined, body: unknown, useWebSearch = false) {
  if (!endpoint && aiProvider === 'groq') {
    const prompt = promptFromBody(body);
    return fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey ?? ''}`,
      },
      body: JSON.stringify({
        model: groqModel,
        messages: [
          { role: 'system', content: 'You are VoiceCart, a precise grocery assistant. Follow the user contract exactly and return JSON only.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.1,
        max_completion_tokens: 1024,
        // Let Groq decide whether browsing is useful. Requiring a tool call
        // causes valid recipe requests to fail when the model can answer from
        // its culinary knowledge without searching.
        ...(useWebSearch ? { tools: [{ type: 'browser_search' }], tool_choice: 'auto' } : {}),
      }),
    });
  }
  const requestBody = endpoint
    ? body
    : useWebSearch && body && typeof body === 'object'
      ? { ...(body as Record<string, unknown>), tools: [{ google_search: {} }] }
      : body;
  return fetch(endpoint ?? providerUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { 'x-goog-api-key': apiKey } : {}),
    },
    body: JSON.stringify(requestBody),
  });
}

async function providerError(response: Response) {
  let providerMessage = '';
  try {
    const payload = await response.json() as { error?: { message?: string } };
    providerMessage = payload.error?.message ?? '';
  } catch {
    providerMessage = '';
  }
  if (response.status === 401 || response.status === 403) {
    return new AiProviderError(response.status, `${providerLabel()} rejected the API key. Check the key and rebuild the app.`);
  }
  if (response.status === 404) {
    return new AiProviderError(response.status, `The configured ${providerLabel()} model is unavailable. Check the model name and rebuild the app.`);
  }
  if (response.status === 429) {
    return new AiProviderError(response.status, `${providerLabel()} quota is exhausted for this API key. Check provider limits or billing, then try again.`);
  }
  return new AiProviderError(response.status, providerMessage || `${providerLabel()} is temporarily unavailable.`);
}

function parseJsonArray(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start < 0 || end <= start) return undefined;
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    } catch {
      return undefined;
    }
  }
}

function parseJson(text: string): AiSuggestionShape[] {
  const parsed = parseJsonArray(text);
  if (Array.isArray(parsed)) return parsed as AiSuggestionShape[];
  if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { suggestions?: unknown }).suggestions)) {
    return (parsed as { suggestions: AiSuggestionShape[] }).suggestions;
  }
  return [];
}

function parseVoiceJson(text: string): AiVoiceShape[] {
  const parsed = parseJsonArray(text);
  if (Array.isArray(parsed)) return parsed as AiVoiceShape[];
  if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { intents?: unknown }).intents)) {
    return (parsed as { intents: AiVoiceShape[] }).intents;
  }
  return [];
}

function responseText(payload: unknown) {
  const data = payload as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };
  const geminiText = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('');
  if (geminiText) return geminiText;
  const content = data.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  return content?.map((part) => part.text ?? '').join('') ?? '';
}

function toRecommendations(suggestions: AiSuggestionShape[]): Recommendation[] {
  return suggestions
    .filter((suggestion) => suggestion.productId && productById.has(suggestion.productId))
    .map((suggestion, index) => {
      const product = productById.get(suggestion.productId as string) as NonNullable<ReturnType<typeof productById.get>>;
      return {
        id: `ai-${product.id}-${index}`,
        type: 'ai' as const,
        title: suggestion.title?.trim() || `Consider ${product.name}`,
        reason: suggestion.reason?.trim() || 'A contextual suggestion based on your current list and shopping history',
        product,
      };
  });
}

function normalizedTokens(value: string) {
  return new Set(value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((token) => token.length > 2));
}

/** Keep provider prompts below free-tier token limits while retaining relevant IDs. */
function compactCatalog(queryText: string, recipeCandidates: RecipeCandidate[], limit = 80) {
  const queryTokens = normalizedTokens(queryText);
  const recipeProductIds = new Set(recipeCandidates.flatMap(({ recipe }) => recipe.ingredients.map((ingredient) => ingredient.productId).filter(Boolean)));
  const ranked = Array.from(productById.values()).map((product, index) => {
    const productTokens = normalizedTokens([product.name, ...product.aliases].join(' '));
    const overlap = [...queryTokens].filter((token) => productTokens.has(token)).length;
    return { product, score: (recipeProductIds.has(product.id) ? 1000 : 0) + overlap * 10, index };
  });
  return ranked
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(({ product }) => ({ productId: product.id, name: product.name, category: product.category, unit: product.unit }));
}

function contextFor(items: ShoppingItem[], history: ShoppingHistory[], locale: LocaleCode, recipeCandidates: RecipeCandidate[]) {
  const queryText = [...items.map((item) => item.name), ...history.slice(-10).map((entry) => entry.name)].join(' ');
  return {
    locale,
    catalog: compactCatalog(queryText, recipeCandidates),
    activeList: items.filter((item) => !item.checked).map((item) => ({ productId: item.productId, name: item.name, quantity: item.quantity, unit: item.unit })),
    recentHistory: history.slice(-20).map((entry) => ({ productId: entry.productId, name: entry.name, quantity: entry.quantity, purchasedAt: entry.purchasedAt })),
    recipeCandidates: recipeCandidates.map(({ recipe, score }) => ({
      recipeId: recipe.id,
      name: recipe.name,
      score,
      ingredients: recipe.ingredients.map((ingredient) => ({ productId: ingredient.productId, name: ingredient.name })),
    })),
    outputContract: 'Return only a JSON array of up to 3 objects with productId, title, and reason. productId must be one of the supplied catalog product IDs.',
  };
}

export async function requestAiRecommendations(items: ShoppingItem[], history: ShoppingHistory[], locale: LocaleCode): Promise<Recommendation[]> {
  const endpoint = import.meta.env.VITE_INSIGHTS_API_URL?.trim();
  const apiKey = providerApiKey();
  if (!endpoint && !apiKey) return [];

  const recipeCandidates = await findRecipeCandidates([...items.map((item) => item.name), ...history.slice(-10).map((entry) => entry.name)].join(' '), 6);
  const context = contextFor(items, history, locale, recipeCandidates);
  const prompt = `You are a careful grocery shopping assistant. Use only the supplied catalog IDs. Identify useful, explainable suggestions such as missing ingredients for a likely meal, a complementary item, a reorder hint, or a substitute. Never invent a product ID.\n${JSON.stringify(context)}`;

  try {
    const response = await requestProvider(endpoint, apiKey, endpoint
      ? { prompt, ...context }
      : { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } });
    if (!response.ok) return [];
    const payload = await response.json() as { suggestions?: AiSuggestionShape[] };
    if (Array.isArray(payload.suggestions)) return toRecommendations(payload.suggestions);
    return toRecommendations(parseJson(responseText(payload)));
  } catch {
    return [];
  }
}

function voiceContext(transcript: string, locale: LocaleCode, recipeCandidates: RecipeCandidate[]) {
  return {
    locale,
    transcript,
    recipes: recipeCandidates.map(({ recipe, score }) => ({
      recipeId: recipe.id,
      name: recipe.name,
      score,
      ingredientNames: recipe.ingredients.map((ingredient) => ingredient.name).filter(Boolean).slice(0, 12),
    })),
    catalog: compactCatalog(transcript, recipeCandidates),
    outputContract: 'Return only a JSON array. For a known supplied recipe return {type:"addRecipe",recipeId,recipeName}. For a recipe not present in the supplied candidates, return one {type:"add",itemName,quantity,unit} object per grocery ingredient. Use a supplied productId when available; otherwise use a concise grocery itemName. Never return prose.',
  };
}

function resolveRecipeSuggestion(suggestion: AiVoiceShape, recipeCandidates: RecipeCandidate[]) {
  if (suggestion.recipeId) {
    const byId = recipeById.get(suggestion.recipeId);
    if (byId) return byId;
  }
  const recipeName = suggestion.recipeName?.trim();
  if (!recipeName) return undefined;
  return findRecipeByText(recipeName)
    ?? recipeCandidates.find(({ recipe }) => recipe.name.toLocaleLowerCase() === recipeName.toLocaleLowerCase())?.recipe
    ?? recipeCandidates[0]?.recipe;
}

function toVoiceIntents(suggestions: AiVoiceShape[], rawTranscript: string, recipeCandidates: RecipeCandidate[]): VoiceIntentBatch {
  const intents: VoiceIntentBatch = [];
  suggestions.forEach((suggestion) => {
    const recipe = resolveRecipeSuggestion(suggestion, recipeCandidates);
    if (recipe && (suggestion.type === 'addRecipe' || suggestion.type === 'recipe' || Boolean(suggestion.recipeId))) {
      intents.push({ type: 'addRecipe', recipeId: recipe.id, recipeName: recipe.name, rawTranscript });
      return;
    }

    const product = (suggestion.productId ? productById.get(suggestion.productId) : undefined)
      ?? (suggestion.itemName ? findProductByText(suggestion.itemName) : undefined);
    const itemName = product?.name ?? suggestion.itemName?.trim();
    if (!itemName || itemName.length > 80) return;
    intents.push({
      type: 'add',
      itemName,
      quantity: Math.max(1, Math.min(100, Number(suggestion.quantity) || 1)),
      unit: suggestion.unit || product?.unit,
      filters: product ? { brand: product.brand, size: product.size } : undefined,
      rawTranscript,
    });
  });
  return intents;
}

/**
 * Optional AI fallback for phrases outside the deterministic parser, such as
 * “add everything I need for shakshuka”. Known recipes use the bundled
 * dataset; unknown recipes can be grounded with Google Search and returned
 * as validated grocery ingredient intents.
 */
export async function requestAiVoiceIntents(transcript: string, locale: LocaleCode): Promise<VoiceIntentBatch> {
  const endpoint = import.meta.env.VITE_INSIGHTS_API_URL?.trim();
  const apiKey = providerApiKey();
  const recipeCandidates = await findRecipeCandidates(transcript, 4);
  const localRecipeFallback = () => {
    const best = recipeCandidates[0];
    return best && best.score >= 70
      ? [{ type: 'addRecipe' as const, recipeId: best.recipe.id, recipeName: best.recipe.name, rawTranscript: transcript }]
      : [];
  };
  // The complete local index remains useful when no provider is configured.
  // Gemini adds semantic disambiguation between close recipe candidates.
  if (!endpoint && !apiKey) return localRecipeFallback();

  const context = voiceContext(transcript, locale, recipeCandidates);
  const prompt = `You convert a grocery voice command into safe structured intents. Prefer a matching supplied recipe when the user wants to make, cook, prepare, or get ingredients for a dish. If no supplied recipe matches, use Google Search grounding when available and your culinary knowledge to identify the requested dish, then return every normal grocery ingredient required to make it. For an external recipe, return add intents with concise grocery names and practical quantities; do not return only the main protein. Use the recipe ingredient bundle when a supplied recipe matches. Return JSON only.\n${JSON.stringify(context)}`;

  try {
    const response = await requestProvider(endpoint, apiKey, endpoint
      ? { type: 'voice-intents', prompt, ...context }
      : { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } }, true);
    if (!response.ok) {
      const fallback = localRecipeFallback();
      if (fallback.length > 0) return fallback;
      throw await providerError(response);
    }
    const payload = await response.json() as { intents?: AiVoiceShape[] } | AiVoiceShape[];
    if (Array.isArray(payload)) return toVoiceIntents(payload, transcript, recipeCandidates);
    if (Array.isArray(payload.intents)) return toVoiceIntents(payload.intents, transcript, recipeCandidates);
    const parsed = toVoiceIntents(parseVoiceJson(responseText(payload)), transcript, recipeCandidates);
    return parsed.length > 0 ? parsed : localRecipeFallback();
  } catch (error) {
    if (error instanceof AiProviderError) throw error;
    return localRecipeFallback();
  }
}

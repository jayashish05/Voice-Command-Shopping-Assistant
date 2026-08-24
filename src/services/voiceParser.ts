import { findProductByText, products } from '../data/productData';
import { findRecipeByText } from '../data/recipeData';
import type { LocaleCode, SearchFilters, VoiceIntent, VoiceIntentBatch } from '../types';

const numbers: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5,
  uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5,
  ichi: 1, ni: 2, san: 3, yon: 4, go: 5,
};

const units = ['bottle', 'bottles', 'bag', 'bags', 'box', 'boxes', 'pack', 'packs', 'dozen', 'gallon', 'carton', 'can', 'cans', 'loaf', 'bar', 'bars', 'kg', 'lb', 'count', 'pieces', 'piece', 'फल', 'किलो', 'botella', 'bouteille', 'flasche'];

const stopWords = [
  'add', 'buy', 'get', 'need', 'want', 'to', 'my', 'list', 'please', 'i', 'would', 'like', 'of', 'some', 'for', 'me', 'find', 'search', 'look', 'show', 'organic', 'under', 'below', 'and',
  'añadir', 'agregar', 'comprar', 'necesito', 'quiero', 'lista', 'por', 'favor',
  'ajouter', 'acheter', 'besoin', 'veux', 'liste', 's’il', 'vous',
  'hinzufügen', 'kaufen', 'brauche', 'möchte', 'meine', 'liste', 'bitte',
  '追加', '買う', '欲しい', 'リスト', 'ください',
  'करो', 'चाहिए', 'खरीदना', 'सूची',
];

const removeWords = ['remove', 'delete', 'take', 'off', 'quitar', 'eliminar', 'borrar', 'supprimer', 'enlever', 'entfernen', 'löschen', '削除', 'entferne', 'हटा'];
const completeWords = ['done', 'complete', 'completed', 'bought', 'mark', 'hecho', 'completado', 'terminé', 'fini', 'erledigt', 'fertig', '完了', 'खरीद लिया'];
const updateWords = ['change', 'update', 'set', 'cambia', 'cambiar', 'modifier', 'ändern', '変更'];
const addWords = ['add', 'buy', 'get', 'need', 'want', 'añadir', 'agregar', 'comprar', 'necesito', 'quiero', 'ajouter', 'acheter', 'hinzufügen', 'kaufen', '追加', '買う', 'चाहिए'];
const searchWords = ['find', 'search', 'look', 'show', 'under', 'below', 'cheapest', 'buscar', 'encuentra', 'rechercher', 'trouver', 'suchen', 'finden', '探して', '検索', 'ढूंढ'];
const undoWords = ['undo', 'deshacer', 'annuler', 'rückgängig', '元に戻す', 'वापस'];
const recipeRequestWords = ['make', 'cook', 'prepare', 'ingredients', 'recipe', 'create', 'banao', 'hacer', 'cuisiner', '作る', 'बनाना'];

interface ProductMention {
  product: (typeof products)[number];
  start: number;
  end: number;
  phrase: string;
}

function normalize(value: string) {
  return value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim();
}

function includesAny(value: string, words: string[]) {
  return words.some((word) => value.includes(word));
}

const numberWords = Object.entries(numbers).map(([name, value]) => [normalize(name), value] as const);

function quantityTokenFrom(text: string) {
  const normalized = normalize(text);
  const digit = normalized.match(/\b(\d+(?:\.\d+)?)\b/);
  if (digit) return Number(digit[1]);
  const word = numberWords.find(([name]) => new RegExp(`(?:^|\\s)${name}(?:$|\\s)`, 'i').test(normalized));
  return word?.[1];
}

function quantityFrom(text: string) {
  return quantityTokenFrom(text) ?? 1;
}

function quantityFromContext(action: ListAction, before: string, after: string) {
  // “Set apples to 5 and milk to 2” puts the quantity after each product.
  if (action === 'updateQuantity') {
    const afterQuantity = quantityTokenFrom(after.replace(/^\s*(?:to|at|=|of)\s+/i, ''));
    if (afterQuantity !== undefined) return afterQuantity;
  }
  return quantityFrom(before);
}

function unitFrom(text: string) {
  return [...units].sort((a, b) => b.length - a.length).find((unit) => text.includes(unit));
}

function cleanItemText(text: string) {
  return text
    .split(' ')
    .filter((word) => !stopWords.includes(word) && !units.includes(word) && !/^\d+(?:\.\d+)?$/.test(word) && !Object.prototype.hasOwnProperty.call(numbers, word))
    .join(' ')
    .replace(/\b(under|below|less than|below|de menos|moins de|unter|weniger als)\b.*$/g, '')
    .trim();
}

function isAsciiWordCharacter(value: string | undefined) {
  return Boolean(value && /[a-z0-9]/i.test(value));
}

function hasBoundary(text: string, start: number, end: number) {
  return !isAsciiWordCharacter(text[start - 1]) && !isAsciiWordCharacter(text[end]);
}

/** Find every catalog item in the transcript, preferring longer names over aliases. */
function findProductMentions(text: string): ProductMention[] {
  const candidates = products
    .flatMap((product) => [product.name, ...product.aliases].map((term) => ({ product, phrase: normalize(term) })))
    .filter((candidate) => candidate.phrase.length > 1)
    .sort((a, b) => b.phrase.length - a.phrase.length);
  const mentions: ProductMention[] = [];

  for (const candidate of candidates) {
    let fromIndex = 0;
    while (fromIndex < text.length) {
      const start = text.indexOf(candidate.phrase, fromIndex);
      if (start === -1) break;
      const end = start + candidate.phrase.length;
      const overlaps = mentions.some((mention) => start < mention.end && end > mention.start);
      if (!overlaps && hasBoundary(text, start, end)) mentions.push({ ...candidate, start, end });
      fromIndex = end;
    }
  }

  return mentions.sort((a, b) => a.start - b.start);
}

function searchIntent(transcript: string, text: string): VoiceIntent {
  const maxMatch = text.match(/(?:under|below|less than|menos de|moins de|unter|weniger als|below)\s*\$?\s*(\d+(?:\.\d+)?)/);
  const brandMatch = text.match(/(?:brand|marca|marque|marke|ブランド)\s+([a-z0-9' -]+)/i);
  const filters: SearchFilters = {
    query: cleanItemText(text.replace(/(?:under|below|less than|menos de|moins de|unter|weniger als)\s*\$?\s*\d+(?:\.\d+)?/g, '').replace(/(?:brand|marca|marque|marke|ブランド)\s+[a-z0-9' -]+/gi, '')),
    maxPrice: maxMatch ? Number(maxMatch[1]) : undefined,
    brand: brandMatch?.[1]?.trim(),
    onlyAvailable: true,
  };
  return { type: 'search', filters, rawTranscript: transcript };
}

type ListAction = 'add' | 'remove' | 'updateQuantity' | 'complete';

function actionFor(text: string, mentionCount: number): ListAction | null {
  if (includesAny(text, removeWords)) return 'remove';
  if (includesAny(text, completeWords)) return 'complete';
  if (includesAny(text, updateWords)) return 'updateQuantity';
  if (includesAny(text, addWords)) return 'add';
  // A bare list such as “2 apples, one milk, 2 tomatoes” is an add command.
  if (mentionCount > 0 && (/\d/.test(text) || Object.keys(numbers).some((number) => text.includes(number)))) return 'add';
  return null;
}

function intentForMention(action: ListAction, mention: ProductMention, prefix: string, suffix: string, transcript: string): VoiceIntent {
  if (action === 'remove') return { type: 'remove', itemName: mention.product.name, rawTranscript: transcript };
  if (action === 'complete') return { type: 'complete', itemName: mention.product.name, rawTranscript: transcript };

  const quantity = quantityFromContext(action, prefix, suffix);
  const unit = action === 'updateQuantity' ? unitFrom(suffix) ?? unitFrom(prefix) : unitFrom(prefix);
  if (action === 'updateQuantity') return { type: 'updateQuantity', itemName: mention.product.name, quantity, unit, rawTranscript: transcript };
  return {
    type: 'add',
    itemName: mention.product.name,
    quantity,
    unit,
    filters: { brand: mention.product.brand, size: mention.product.size },
    rawTranscript: transcript,
  };
}

export function isRecipeRequestText(transcript: string) {
  return includesAny(normalize(transcript), recipeRequestWords);
}

export function parseVoiceCommands(transcript: string, _locale: LocaleCode): VoiceIntentBatch {
  const text = normalize(transcript);
  if (!text) return [{ type: 'unknown', rawTranscript: transcript }];
  if (includesAny(text, undoWords)) return [{ type: 'undo', rawTranscript: transcript }];
  if (includesAny(text, searchWords) || /\b(?:under|below|menos|moins|unter)\b/.test(text)) return [searchIntent(transcript, text)];

  const recipe = findRecipeByText(text);
  const isRecipeRequest = isRecipeRequestText(text);
  if (recipe && isRecipeRequest) {
    return [{ type: 'addRecipe', recipeId: recipe.id, recipeName: recipe.name, rawTranscript: transcript }];
  }

  // Never silently reduce an unknown dish to the one ingredient that happens
  // to match the catalog. This leaves the command eligible for the Gemini
  // recipe resolver instead of producing the screenshot's “set chicken to 1”.
  if (isRecipeRequest) return [{ type: 'unknown', rawTranscript: transcript }];

  const mentions = findProductMentions(text);
  const action = actionFor(text, mentions.length);
  if (!action) return [{ type: 'unknown', rawTranscript: transcript }];

  if (mentions.length > 0) {
    return mentions.map((mention, index) => {
      const prefixStart = index === 0 ? 0 : mentions[index - 1].end;
      const nextMentionStart = mentions[index + 1]?.start ?? text.length;
      return intentForMention(action, mention, text.slice(prefixStart, mention.start), text.slice(mention.end, nextMentionStart), transcript);
    });
  }

  const itemText = cleanItemText(text);
  const product = findProductByText(itemText) ?? findProductByText(text);
  const itemName = product?.name ?? itemText;
  if (!itemName) return [{ type: 'unknown', rawTranscript: transcript }];
  if (action === 'remove') return [{ type: 'remove', itemName, rawTranscript: transcript }];
  if (action === 'complete') return [{ type: 'complete', itemName, rawTranscript: transcript }];
  const quantity = quantityFrom(text);
  const unit = unitFrom(text);
  if (action === 'updateQuantity') return [{ type: 'updateQuantity', itemName, quantity, unit, rawTranscript: transcript }];
  return [{ type: 'add', itemName, quantity, unit, filters: { brand: product?.brand, size: product?.size }, rawTranscript: transcript }];
}

/** Backwards-compatible single-intent API for callers that only need one result. */
export function parseVoiceCommand(transcript: string, locale: LocaleCode): VoiceIntent {
  return parseVoiceCommands(transcript, locale)[0] ?? { type: 'unknown', rawTranscript: transcript };
}

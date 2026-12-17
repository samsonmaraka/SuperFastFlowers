// Shop search. A product matches when ANY meaningful word of the search matches it,
// so "Christmas gifts" finds Christmas products and "date flowers" finds flowers.
// Products that match more of the words (or match in the name) are listed first.

import { getGiftCategoryBySlug } from '@/lib/categories';

type SearchableProduct = {
  name: string;
  description?: string;
  category?: string;
  categories?: string[];
  tags?: string[];
};

// Words that carry no meaning for matching on their own.
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'the', 'of', 'for', 'to', 'in', 'on', 'at', 'with', 'my', 'me', 'i', 'her', 'his', 'him',
  'our', 'your', 'some', 'any', 'is', 'are', 'from', 'by', 'or'
]);

// Words true of almost every product. They only count when the search has nothing else,
// otherwise "christmas gifts" would match every product that mentions "gift".
const GENERIC_WORDS = new Set([
  'gift', 'present', 'send', 'sending', 'deliver', 'delivery', 'delivered', 'buy', 'order', 'online', 'shop',
  'uganda', 'kampala', 'best', 'cheap', 'nice', 'good', 'idea', 'ideas'
]);

// Everyday ways shoppers say what we already sell.
const SYNONYMS: Record<string, string[]> = {
  xmas: ['christmas'],
  bday: ['birthday'],
  date: ['romantic', 'valentine', 'anniversary'],
  girlfriend: ['romantic', 'valentine'],
  boyfriend: ['romantic', 'valentine'],
  wife: ['romantic', 'anniversary'],
  husband: ['romantic', 'anniversary'],
  love: ['romantic', 'valentine'],
  flower: ['bouquet', 'rose'],
  bouquet: ['flower'],
  rose: ['flower'],
  cake: ['cupcake'],
  cupcake: ['cake'],
  hamper: ['basket'],
  basket: ['hamper'],
  baby: ['newborn'],
  wedding: ['anniversary'],
  thanks: ['thank'],
  congrats: ['congratulation']
};

// Light English stemming so "flowers"/"flower" and "boxes"/"box" meet.
export function stemWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(xes|ches|shes|sses|zes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !/(ss|us|is|as)$/.test(word)) return word.slice(0, -1);
  return word;
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export type SearchTerm = { word: string; alternatives: string[] };

// Turns the raw search into the stemmed words that decide a match, each with its synonyms.
export function parseSearch(query: string): SearchTerm[] {
  const all = [...new Set(words(query).map(stemWord))].filter((w) => !STOP_WORDS.has(w));
  const specific = all.filter((w) => !GENERIC_WORDS.has(w));
  const chosen = specific.length > 0 ? specific : all;

  return chosen.map((word) => ({
    word,
    alternatives: [word, ...(SYNONYMS[word] ?? [])].map(stemWord)
  }));
}

function productStems(product: SearchableProduct) {
  const categoryText = [product.category, ...(product.categories ?? []), ...(product.tags ?? [])]
    .filter((value): value is string => Boolean(value))
    .map((value) => `${value} ${getGiftCategoryBySlug(value)?.label ?? ''}`)
    .join(' ');

  return {
    name: words(product.name).map(stemWord),
    category: words(categoryText).map(stemWord),
    description: words(product.description ?? '').map(stemWord)
  };
}

// Whole words match; 4+ letter searches also match the start of a longer word ("choc" → chocolate).
function hasWord(stems: string[], term: string) {
  return stems.some((stem) => stem === term || (term.length >= 4 && stem.startsWith(term)));
}

// 0 = no match. Name matches count most, then category/tag, then description.
export function scoreProduct(product: SearchableProduct, terms: SearchTerm[]): number {
  if (terms.length === 0) return 1;
  const stems = productStems(product);
  let score = 0;

  for (const term of terms) {
    let best = 0;
    term.alternatives.forEach((alt, index) => {
      // A synonym is a weaker signal than the word the shopper actually typed.
      const weight = index === 0 ? 1 : 0.6;
      if (hasWord(stems.name, alt)) best = Math.max(best, 3 * weight);
      else if (hasWord(stems.category, alt)) best = Math.max(best, 2 * weight);
      else if (hasWord(stems.description, alt)) best = Math.max(best, 1 * weight);
    });
    score += best;
  }

  return score;
}

export function matchesSearch(product: SearchableProduct, query: string) {
  return scoreProduct(product, parseSearch(query)) > 0;
}

// Best matches first. The sort is stable, so equally relevant products keep the order
// they arrive in (the shop's engagement ranking).
export function sortBySearchRelevance<T extends SearchableProduct>(products: T[], query: string): T[] {
  const terms = parseSearch(query);
  if (terms.length === 0) return products;
  return products
    .map((product, index) => ({ product, index, score: scoreProduct(product, terms) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ product }) => product);
}

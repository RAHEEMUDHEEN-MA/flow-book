// Which icon an entry gets. It is worked out from the person's own tags first, then from the words of what it was for,
// so nothing has to be chosen. Anything unknown gets a plain "other" icon. Nothing here is stored.

import type { EntryType } from './quickAdd/parse';

export type Category = 'Food' | 'Travel' | 'Groceries' | 'Home' | 'Bills' | 'Income' | 'Other';

const WORDS: Record<Exclude<Category, 'Other'>, string[]> = {
  Food: ['food', 'eat', 'eating', 'meal', 'chai', 'tea', 'coffee', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'biryani', 'dosa', 'idli', 'juice', 'pizza', 'burger', 'restaurant', 'hotel', 'cafe', 'sweets'],
  Travel: ['travel', 'trip', 'bus', 'auto', 'uber', 'ola', 'cab', 'taxi', 'petrol', 'diesel', 'fuel', 'train', 'metro', 'flight', 'parking', 'toll', 'bike'],
  Groceries: ['grocery', 'groceries', 'milk', 'rice', 'veg', 'vegetable', 'vegetables', 'fruit', 'fruits', 'egg', 'eggs', 'bread', 'supermarket', 'provisions'],
  Home: ['home', 'house', 'rent', 'maintenance', 'furniture', 'repair'],
  Bills: ['bill', 'bills', 'recharge', 'electricity', 'wifi', 'internet', 'water', 'gas', 'phone', 'emi', 'insurance', 'subscription', 'loan'],
  Income: ['salary', 'income', 'bonus', 'refund', 'interest', 'payment'],
};

const LOOKUP = new Map<string, Category>(Object.entries(WORDS).flatMap(([category, list]) => list.map((w) => [w, category as Category] as const)));

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** An entry's category: a known tag wins, then a known word in the description; money in with no known word is Income. */
export const categoryOf = (entry: { type: EntryType; description: string; tags: string[] }): Category => {
  for (const tag of entry.tags) {
    for (const w of wordsOf(tag)) {
      const hit = LOOKUP.get(w);
      if (hit) return hit;
    }
  }
  for (const w of wordsOf(entry.description)) {
    const hit = LOOKUP.get(w);
    if (hit) return hit;
  }
  return entry.type === 'income' ? 'Income' : 'Other';
};

/** The category of a bare word, for the usual-word chips. */
export const categoryOfWord = (word: string): Category => categoryOf({ type: 'expense', description: word, tags: [] });

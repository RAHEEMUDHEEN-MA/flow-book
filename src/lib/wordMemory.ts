// Word memory: once "chai" is tagged food, later entries with "chai" get the tag. Pure, so it is easy to test.

export interface WordRule {
  word: string;
  tags: string[];
  uses: number;
  updatedAt: number;
}

const MAX_TAGS = 5;

/** The words of a description that can carry a tag: lower case, at least two letters, no numbers. */
export const wordsOf = (description: string): string[] => [
  ...new Set(
    description
      .toLowerCase()
      .split(/[^\p{L}\p{M}\p{N}]+/u)
      .filter((w) => w.length >= 2 && !/\p{N}/u.test(w)),
  ),
];

/** "Food, travel  food" → ["food", "travel"]. */
export const parseTags = (text: string): string[] => [
  ...new Set(
    text
      .toLowerCase()
      .split(/[,#\s]+/)
      .filter(Boolean),
  ),
];

export const suggestTags = (description: string, rules: Map<string, WordRule>): string[] =>
  [...new Set(wordsOf(description).flatMap((w) => rules.get(w)?.tags ?? []))].slice(0, MAX_TAGS);

/** The rules to save after the user set `tags` on an entry. No tags clears what the words remembered. */
export const learn = (description: string, tags: string[], rules: Map<string, WordRule>, now: number): WordRule[] =>
  wordsOf(description)
    .filter((word) => tags.length > 0 || (rules.get(word)?.tags.length ?? 0) > 0)
    .map((word) => ({ word, tags, uses: (rules.get(word)?.uses ?? 0) + 1, updatedAt: now }));

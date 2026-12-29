/**
 * Turn typed text into a prefix tsquery for the 'simple' dictionary, matching plurals too.
 * toPrefixQuery('Navy shirts') → "navy:* & (shirts:* | shirt:*)"
 */
export function toPrefixQuery(text: string): string | null {
  const words =
    text
      .toLowerCase()
      .replace(/['’]s\b/g, '') // "men's" → "men"
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 8) ?? [];
  if (words.length === 0) return null;
  return words
    .map((word) => {
      const forms = [word, ...singulars(word)];
      return forms.length > 1 ? `(${forms.map((f) => `${f}:*`).join(' | ')})` : `${word}:*`;
    })
    .join(' & ');
}

/** Likely singulars: "shirts" → shirt; "dresses" → dresse, dress. */
function singulars(word: string): string[] {
  if (word.length <= 3 || !word.endsWith('s')) return [];
  return /(s|x|z|ch|sh)es$/.test(word)
    ? [word.slice(0, -1), word.slice(0, -2)]
    : [word.slice(0, -1)];
}

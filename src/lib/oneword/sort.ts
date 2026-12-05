import type { WordBubble } from "./api";
/** Most-liked first; ties keep their original (oldest-first) order. */
export function sortByLikes(words: WordBubble[]): WordBubble[] {
  return words.map((w, i) => ({ w, i })).sort((a, b) => b.w.likes.length - a.w.likes.length || a.i - b.i).map((x) => x.w);
}

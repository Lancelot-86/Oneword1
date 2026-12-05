// Rules for the single-word comment and the username. Kept pure for tests.

const WORD_RE = /^[\p{L}\p{N}\p{M}\p{Extended_Pictographic}\u200d\ufe0f]+$/u;

export type WordCheck = { ok: true; word: string } | { ok: false; error: string };

export function checkWord(raw: string): WordCheck {
  const word = raw.trim();
  if (!word) return { ok: false, error: "Type a word first!" };
  if (/\s/.test(word)) return { ok: false, error: "Whoa, that's more than one word! Just ONE." };
  if ([...word].length > 20) return { ok: false, error: "Too long! Keep it under 20 characters." };
  if (!WORD_RE.test(word)) return { ok: false, error: "Letters, numbers and emoji only, please!" };
  return { ok: true, word };
}

export function checkUsername(raw: string): string | null {
  const name = raw.trim();
  if (name.length < 3) return "At least 3 characters, please.";
  if (name.length > 20) return "20 characters max.";
  if (!/^[A-Za-z0-9_]+$/.test(name)) return "Letters, numbers and _ only.";
  return null;
}

export const CAPTION_MAX = 60;
export function cleanCaption(raw: string): string {
  // React escapes output, but strip angle brackets anyway so nothing HTML-like is stored.
  return raw.replace(/[<>]/g, "").trim().slice(0, CAPTION_MAX);
}

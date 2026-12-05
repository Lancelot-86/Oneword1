import { describe, expect, it } from "vitest";
import { checkWord, checkUsername, cleanCaption } from "@/lib/oneword/word";
import { sortByLikes } from "@/lib/oneword/sort";

describe("one-word comments", () => {
  it("accepts a single word", () => expect(checkWord(" Melancholy ").ok).toBe(true));
  it("accepts emoji and numbers", () => expect(checkWord("🔥42").ok).toBe(true));
  it("rejects more than one word", () => expect(checkWord("two words").ok).toBe(false));
  it("rejects over 20 characters", () => expect(checkWord("a".repeat(21)).ok).toBe(false));
  it("allows exactly 20 characters", () => expect(checkWord("a".repeat(20)).ok).toBe(true));
  it("rejects punctuation and HTML", () => expect(checkWord("<b>hi</b>").ok).toBe(false));
  it("rejects empty", () => expect(checkWord("   ").ok).toBe(false));
});

describe("usernames and captions", () => {
  it("rejects spaces", () => expect(checkUsername("a b c")).not.toBeNull());
  it("accepts letters, numbers, underscore", () => expect(checkUsername("quill_queen7")).toBeNull());
  it("caps captions at 60 and strips angle brackets", () => {
    expect(cleanCaption("x".repeat(80))).toHaveLength(60);
    expect(cleanCaption("<script>")).toBe("script");
  });
});

describe("word ranking", () => {
  it("puts the most-liked word first", () => {
    const w = (id: string, n: number) => ({ id, word: id, user_id: "u", username: "u", likes: Array(n).fill("x") });
    expect(sortByLikes([w("a", 1), w("b", 3), w("c", 0)]).map((x) => x.id)).toEqual(["b", "a", "c"]);
  });
});

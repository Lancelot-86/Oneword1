import { describe, expect, it } from "vitest";
import { checkWord, checkUsername, cleanCaption } from "@/lib/oneword/word";
import { checkFile, MAX_BYTES } from "@/lib/oneword/image";
import { cycleIndex } from "@/lib/oneword/feed-navigation";
import { friendlyError } from "@/lib/oneword/supabase";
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

describe("photo uploads", () => {
  const jpeg = (size: number) => ({ type: "image/jpeg", size }) as File;

  it("allows images up to 7 MiB", () => {
    expect(MAX_BYTES).toBe(7 * 1024 * 1024);
    expect(checkFile(jpeg(MAX_BYTES))).toBeNull();
  });

  it("rejects images larger than 7 MiB", () => {
    expect(checkFile(jpeg(MAX_BYTES + 1))).toContain("7 MB");
  });
});

describe("picture feed navigation", () => {
  it("wraps forward and backward through the full deck", () => {
    expect(cycleIndex(2, 3, 1)).toBe(0);
    expect(cycleIndex(0, 3, -1)).toBe(2);
  });

  it("keeps an empty feed at index zero", () => {
    expect(cycleIndex(0, 0, 1)).toBe(0);
  });
});

describe("database setup errors", () => {
  it("explains when the deployed database is missing the current RPC", () => {
    expect(friendlyError({ message: "PGRST202: function missing from schema cache" })).toContain("sql/setup.sql");
  });
});

describe("word ranking", () => {
  it("puts the most-liked word first", () => {
    const w = (id: string, n: number) => ({ id, word: id, user_id: "u", username: "u", likes: Array(n).fill("x") });
    expect(sortByLikes([w("a", 1), w("b", 3), w("c", 0)]).map((x) => x.id)).toEqual(["b", "a", "c"]);
  });
});

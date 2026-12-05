import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Crown, Heart } from "lucide-react";
import { addComment, listWords, toggleLike, type WordBubble } from "@/lib/oneword/api";
import { sb, friendlyError } from "@/lib/oneword/supabase";
import { checkWord } from "@/lib/oneword/word";
import { sortByLikes } from "@/lib/oneword/sort";
import type { Me } from "@/lib/oneword/session";
import { burst } from "./confetti";

const BUBBLE = ["bg-primary", "bg-secondary", "bg-accent", "bg-grape text-grape-foreground"];

export function Words({ imageId, me, banned, onNext }: { imageId: string; me: Me; banned: boolean; onNext: () => void }) {
  const [words, setWords] = useState<WordBubble[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const refresh = useCallback(() => {
    listWords(imageId)
      .then(setWords)
      .catch((e) => setError(friendlyError(e)));
  }, [imageId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live updates for this picture's words and hearts.
  const idsRef = useRef(new Set<string>());
  idsRef.current = new Set((words ?? []).map((w) => w.id));
  useEffect(() => {
    const ch = sb()
      .channel(`words-${imageId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "comments", filter: `image_id=eq.${imageId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "likes" }, (p) => {
        const row = (p.new && "comment_id" in p.new ? p.new : p.old) as { comment_id?: string };
        if (row.comment_id && idsRef.current.has(row.comment_id)) refresh();
      })
      .subscribe();
    return () => {
      sb().removeChannel(ch);
    };
  }, [imageId, refresh]);

  const mine = words?.find((w) => w.user_id === me.id);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    const c = checkWord(text);
    if (!c.ok) return setError(c.error);
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      await addComment(me, imageId, c.word);
      burst();
      setText("");
      refresh();
    } catch (err) {
      setError(friendlyError(err));
      refresh();
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  async function like(w: WordBubble) {
    if (w.user_id === me.id || banned) return;
    const liked = w.likes.includes(me.id);
    setWords((ws) => ws && ws.map((x) => (x.id === w.id ? { ...x, likes: liked ? x.likes.filter((u) => u !== me.id) : [...x.likes, me.id] } : x)));
    try {
      await toggleLike(me, w.id);
    } catch (err) {
      setError(friendlyError(err));
      refresh();
    }
  }

  if (words === null) return <p className="mt-4 px-1 text-muted-foreground">Fetching words...</p>;

  const sorted = sortByLikes(words);
  return (
    <div className="mt-4" onPointerDown={(e) => e.stopPropagation()}>
      {mine && (
        <p className="mb-2 px-1 text-sm font-semibold">
          Your word: <span className="text-primary">{mine.word}</span>
        </p>
      )}
      <section aria-label="Words on this picture">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-bold">Everyone's words</h3>
          <span className="text-sm text-muted-foreground">
            {words.length} {words.length === 1 ? "word" : "words"}
          </span>
        </div>
        {words.length ? (
          <BubbleList words={sorted} me={me} onLike={like} />
        ) : (
          <p className="mt-2 px-1 text-sm text-muted-foreground">No words yet. You can look around before adding one.</p>
        )}
      </section>

      {!mine ? (
        <form onSubmit={submit} className="mt-4" onPointerDown={(e) => e.stopPropagation()}>
          <label htmlFor={`word-${imageId}`} className="block px-1 font-bold">
            Leave your one word
          </label>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              id={`word-${imageId}`}
              value={text}
              disabled={banned}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              maxLength={40}
              autoComplete="off"
              placeholder={banned ? "Commenting is off for you" : "One word. Make it count."}
              className="h-14 min-w-0 rounded-2xl border-3 border-foreground bg-background px-4 text-lg outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <button type="submit" disabled={sending || banned} className="chunky press h-14 rounded-2xl bg-primary px-5 font-bold disabled:opacity-50">
              {sending ? "..." : "Stick it"}
            </button>
          </div>
        </form>
      ) : (
        <button onClick={onNext} className="chunky press mt-5 h-16 w-full rounded-2xl bg-grape text-xl font-bold text-grape-foreground">
          Next picture →
        </button>
      )}
      {error && <p className="mt-2 px-1 text-sm font-semibold text-destructive" aria-live="polite">{error}</p>}
    </div>
  );
}

/** Word stickers that slide smoothly into their new order when likes change (FLIP). */
function BubbleList({ words, me, onLike }: { words: WordBubble[]; me: Me; onLike: (w: WordBubble) => void }) {
  const refs = useRef(new Map<string, HTMLLIElement>());
  const last = useRef(new Map<string, DOMRect>());
  const [bounce, setBounce] = useState<string | null>(null);

  useLayoutEffect(() => {
    refs.current.forEach((el, id) => {
      const prev = last.current.get(id);
      const now = el.getBoundingClientRect();
      if (prev) {
        const dx = prev.left - now.left;
        const dy = prev.top - now.top;
        if (dx || dy) {
          el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0,0)" }], {
            duration: 450,
            easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
          });
        }
      }
      last.current.set(id, now);
    });
  });

  return (
    <ul className="mt-4 flex flex-wrap gap-2.5" aria-label="Everyone's words">
      {words.map((w, i) => {
        const liked = w.likes.includes(me.id);
        const own = w.user_id === me.id;
        const top = i === 0 && w.likes.length > 0;
        return (
          <li
            key={w.id}
            ref={(el) => {
              if (el) refs.current.set(w.id, el);
              else refs.current.delete(w.id);
            }}
            className={`chunky relative flex items-center gap-1.5 rounded-2xl py-1.5 pr-2 pl-3 ${BUBBLE[i % BUBBLE.length]}`}
            style={{ rotate: `${((i * 7) % 5) - 2}deg` }}
          >
            {top && <Crown className="absolute -top-4 -left-2 size-6 -rotate-12 fill-secondary" aria-label="Top word" />}
            <span className="text-lg font-bold break-all" title={`by @${w.username}`}>
              {w.word}
            </span>
            <button
              onClick={() => {
                onLike(w);
                setBounce(w.id);
              }}
              disabled={own}
              aria-pressed={liked}
              aria-label={own ? "Your own word" : liked ? `Unlike ${w.word}` : `Like ${w.word}`}
              className="flex min-h-9 min-w-9 items-center justify-center gap-0.5 rounded-xl bg-card/80 px-1.5 text-sm font-bold text-card-foreground focus-visible:outline-3 focus-visible:outline-ring disabled:opacity-60"
            >
              <Heart
                key={bounce === w.id ? `${w.id}-${liked}` : w.id}
                className={`size-4 ${liked ? "fill-primary text-primary" : ""} ${bounce === w.id ? "animate-heart" : ""}`}
              />
              {w.likes.length}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

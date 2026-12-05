import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, KeyRound, LogOut, Plus } from "lucide-react";
import { getPicture, listPictures, type Picture } from "@/lib/oneword/api";
import { sb, friendlyError } from "@/lib/oneword/supabase";
import type { Me } from "@/lib/oneword/session";
import { cycleIndex } from "@/lib/oneword/feed-navigation";
import { Logo } from "./Logo";
import { PictureCard } from "./PictureCard";
import { UploadSheet } from "./UploadSheet";
import { AccountSheet } from "./AccountSheet";
import { SectionTabs } from "./SectionTabs";

export function Feed({ me, banned, onSignOut }: { me: Me; banned: boolean; onSignOut: () => void }) {
  // Keep the full picture deck available and wrap navigation in either direction.
  const [deck, setDeck] = useState<Picture[]>([]);
  const [pos, setPos] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const deckIds = useRef(new Set<string>());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pics = await listPictures();
      deckIds.current = new Set(pics.map((p) => p.id));
      setDeck(pics);
      setPos(0);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Put a new picture next in line (newest first among those not yet shown).
  const enqueue = useCallback(
    (p: Picture) => {
      if (deckIds.current.has(p.id)) return;
      deckIds.current.add(p.id);
      setDeck((d) => {
        const next = [...d];
        next.splice(Math.min(pos + 1, next.length), 0, p);
        return next;
      });
    },
    [pos],
  );

  // Live: new uploads from anyone appear automatically.
  useEffect(() => {
    const ch = sb()
      .channel("images-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "images" }, async (payload) => {
        const pic = await getPicture((payload.new as { id: string }).id).catch(() => null);
        if (pic) enqueue(pic);
      })
      .subscribe();
    return () => {
      sb().removeChannel(ch);
    };
  }, [enqueue]);

  const current = deck[pos];

  const next = useCallback(() => setPos((p) => cycleIndex(p, deck.length, 1)), [deck.length]);
  const back = useCallback(() => setPos((p) => cycleIndex(p, deck.length, -1)), [deck.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || uploadOpen) return;
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, back, uploadOpen]);

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pt-4 pb-28">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <Logo />
        <div className="flex items-center gap-2">
          <span className="chunky max-w-32 truncate rounded-full bg-card px-3 py-1 text-sm font-semibold" title={me.username}>
            @{me.username}
          </span>
          <button onClick={() => setAccountOpen(true)} className="chunky press rounded-full bg-card p-2" aria-label="Set or change password" title="Set or change password">
            <KeyRound className="size-4" />
          </button>
          <button onClick={onSignOut} className="chunky press rounded-full bg-card p-2" aria-label="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>
      <SectionTabs active="feed" />

      {banned && (
        <p className="chunky mt-4 rounded-2xl bg-destructive p-3 text-center font-semibold text-destructive-foreground">
          You've been banned, so you can look but not post, comment or like.
        </p>
      )}

      <main className="mt-6 flex flex-1 flex-col">
        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="animate-wiggle text-2xl font-bold">Shuffling pictures...</p>
          </div>
        ) : error ? (
          <div className="chunky m-auto rounded-3xl bg-card p-6 text-center">
            <p className="text-xl font-bold">{error}</p>
            <button onClick={load} className="chunky press mt-4 rounded-2xl bg-secondary px-5 py-3 font-bold">
              Try again
            </button>
          </div>
        ) : current ? (
          <>
            <PictureCard key={current.id} pic={current} me={me} banned={banned} onNext={next} onBack={deck.length > 1 ? back : undefined} />
            <nav className="mt-5 grid grid-cols-2 gap-3" aria-label="Picture navigation">
              <button
                onClick={back}
                disabled={deck.length < 2}
                className="chunky press flex h-14 items-center justify-center gap-2 rounded-2xl bg-card font-bold disabled:opacity-40"
              >
                <ArrowLeft className="size-5" /> Back
              </button>
              <button onClick={next} disabled={deck.length < 2} className="chunky press flex h-14 items-center justify-center gap-2 rounded-2xl bg-grape font-bold text-grape-foreground disabled:opacity-40">
                Next <ArrowRight className="size-5" />
              </button>
            </nav>
            <p className="mt-3 text-center text-sm text-muted-foreground">Swipe, or use ← → keys</p>
          </>
        ) : (
          <NoPictures onUpload={() => setUploadOpen(true)} />
        )}
      </main>

      <button
        onClick={() => setUploadOpen(true)}
        className="chunky press fixed right-5 bottom-6 z-30 flex size-16 items-center justify-center rounded-full bg-primary"
        aria-label="Upload a picture"
      >
        <Plus className="size-8" strokeWidth={3} />
      </button>

      {uploadOpen && (
        <UploadSheet
          me={me}
          banned={banned}
          onClose={() => setUploadOpen(false)}
          onUploaded={(p) => {
            enqueue(p);
            if (!current) setPos(deck.length);
          }}
        />
      )}
      {accountOpen && <AccountSheet me={me} onClose={() => setAccountOpen(false)} />}
    </div>
  );
}

function NoPictures({ onUpload }: { onUpload: () => void }) {
  return (
    <div className="chunky m-auto rotate-1 rounded-3xl bg-secondary p-8 text-center">
      <p className="animate-wiggle text-6xl" aria-hidden>
        📷
      </p>
      <h2 className="mt-3 text-3xl font-bold">No pictures yet</h2>
      <p className="mt-2">Be the first to share a picture, then come back to explore everyone else's.</p>
      <button onClick={onUpload} className="chunky press mt-5 h-14 w-full rounded-2xl bg-primary text-lg font-bold">
        Share the first picture
      </button>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { myComments, type MyComment } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import type { Me } from "@/lib/oneword/session";
import { Logo } from "./Logo";
import { SectionTabs } from "./SectionTabs";

export function MyWords({ me }: { me: Me }) {
  const [rows, setRows] = useState<MyComment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setRows(null);
    setError(null);
    myComments(me)
      .then((comments) => active && setRows(comments))
      .catch((err) => active && setError(friendlyError(err)));
    return () => {
      active = false;
    };
  }, [me, attempt]);

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 pt-4 pb-12">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <a href="#/" className="chunky press rounded-full bg-card px-4 py-2 font-semibold">
          ← Pictures
        </a>
      </header>
      <SectionTabs active="my-words" />
      <main className="mt-6">
        <h1 className="text-3xl font-bold">My words</h1>
        <p className="mt-1 text-muted-foreground">Every one-word comment you have left, all in one place.</p>
        {rows && <p className="mt-4 text-sm font-semibold">{rows.length} {rows.length === 1 ? "word" : "words"} shared</p>}
        {rows === null && !error ? (
          <p className="mt-6 text-center font-semibold">Gathering your words...</p>
        ) : error ? (
          <div className="chunky mt-5 rounded-2xl bg-card p-5 text-center" role="alert">
            <p className="font-semibold">{error}</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="chunky press mt-4 rounded-xl bg-secondary px-4 py-2 font-bold">
              Try again
            </button>
          </div>
        ) : rows?.length === 0 ? (
          <div className="chunky mt-5 rounded-2xl bg-secondary p-6 text-center">
            <p className="text-xl font-bold">Your words are waiting to be written.</p>
            <p className="mt-2">Leave a word on any picture and it will show up here.</p>
            <a href="#/" className="chunky press mt-4 inline-flex rounded-xl bg-primary px-4 py-2 font-bold">
              Browse pictures
            </a>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {rows?.map((row) => (
              <li key={row.comment_id}>
                <a
                  href={`#/picture/${row.image_id}`}
                  aria-label={`Visit picture by @${row.picture_username}; your word was ${row.word}`}
                  className="chunky press grid h-full grid-cols-[6rem_minmax(0,1fr)] gap-3 rounded-2xl bg-card p-2"
                >
                  <img
                    src={row.image_url}
                    alt=""
                    className="size-24 rounded-xl bg-muted object-contain"
                    loading="lazy"
                  />
                  <span className="min-w-0 py-1">
                    <span className="block truncate text-sm text-muted-foreground">
                      {row.caption || `Picture by @${row.picture_username}`}
                    </span>
                    <span className="mt-2 block truncate text-xl font-bold">{row.word}</span>
                    <span className="mt-2 flex items-center gap-1 text-sm font-semibold">
                      <Heart className="size-4 fill-primary text-primary" /> {row.like_count} {row.like_count === 1 ? "like" : "likes"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">{new Date(row.commented_at).toLocaleDateString()}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

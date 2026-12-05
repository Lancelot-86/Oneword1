import { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { checkUsername } from "@/lib/oneword/word";
import { createUser, usernameAvailable } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import type { Me } from "@/lib/oneword/session";
import { Logo } from "./Logo";

type Status = "idle" | "checking" | "available" | "taken" | "invalid";

export function Welcome({ onDone }: { onDone: (me: Me) => void }) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formatError = name ? checkUsername(name) : null;

  // Debounced live availability check.
  useEffect(() => {
    if (!name) return setStatus("idle");
    if (formatError) return setStatus("invalid");
    setStatus("checking");
    let alive = true;
    const t = setTimeout(() => {
      usernameAvailable(name.trim())
        .then((ok) => alive && setStatus(ok ? "available" : "taken"))
        .catch(() => alive && setStatus("idle"));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [name, formatError]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (formatError) return setError(formatError);
    if (status === "taken") return setError("Someone beat you to that name! Try another.");
    setBusy(true);
    setError(null);
    try {
      onDone(await createUser(name.trim()));
    } catch (err) {
      setError(friendlyError(err));
      if (friendlyError(err).includes("beat you")) setStatus("taken");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <Logo size="lg" />
      <form onSubmit={submit} className="chunky w-full max-w-sm -rotate-1 rounded-3xl bg-card p-6">
        <h1 className="text-3xl font-bold">Pick a name!</h1>
        <p className="mt-1 text-muted-foreground">No password, no email. Just a name for your words.</p>
        <label htmlFor="username" className="mt-5 block font-semibold">
          Username
        </label>
        <div className="relative mt-1">
          <input
            id="username"
            autoFocus
            autoComplete="off"
            maxLength={20}
            value={name}
            onChange={(e) => {
              setName(e.target.value.replace(/\s/g, ""));
              setError(null);
            }}
            placeholder="e.g. quill_queen"
            className="h-14 w-full rounded-2xl border-3 border-foreground bg-background px-4 pr-12 text-lg outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            aria-describedby="name-status"
          />
          <span className="absolute top-1/2 right-4 -translate-y-1/2">
            {status === "checking" && <Loader2 className="size-5 animate-spin" />}
            {status === "available" && <Check className="size-6 text-accent-foreground" />}
            {(status === "taken" || status === "invalid") && <X className="size-6 text-destructive" />}
          </span>
        </div>
        <p id="name-status" className="mt-2 min-h-6 text-sm font-medium" aria-live="polite">
          {error ? (
            <span className="text-destructive">{error}</span>
          ) : status === "available" ? (
            <span className="rounded-full bg-accent px-2 py-0.5">Available! It's all yours.</span>
          ) : status === "taken" ? (
            <span className="text-destructive">Someone beat you to that name! Try another.</span>
          ) : status === "invalid" ? (
            <span className="text-destructive">{formatError}</span>
          ) : null}
        </p>
        <button
          type="submit"
          disabled={busy || status === "taken" || status === "invalid" || !name}
          className="chunky press mt-3 h-14 w-full rounded-2xl bg-primary text-xl font-bold disabled:opacity-50"
        >
          {busy ? "Saving..." : "Let's go!"}
        </button>
      </form>
      <p className="max-w-xs text-center text-sm text-muted-foreground">One word. Make it count.</p>
    </main>
  );
}

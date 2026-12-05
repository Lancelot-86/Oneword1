import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { checkUsername } from "@/lib/oneword/word";
import { createUser, loginUser, usernameAvailable } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import type { Me } from "@/lib/oneword/session";
import { Logo } from "./Logo";

type Status = "idle" | "checking" | "available" | "taken" | "invalid";
type Mode = "signup" | "login";

export function Welcome({ onDone }: { onDone: (me: Me) => void }) {
  const [mode, setMode] = useState<Mode>("signup");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formatError = name ? checkUsername(name) : null;

  useEffect(() => {
    if (mode !== "signup") {
      setStatus("idle");
      return;
    }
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
  }, [mode, name, formatError]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (formatError) return setError(formatError);
    if (mode === "signup" && status === "taken") return setError("Someone beat you to that name! Try another.");
    setBusy(true);
    setError(null);
    try {
      const me = mode === "signup" ? await createUser(name.trim(), password) : await loginUser(name.trim(), password);
      onDone(me);
    } catch (err) {
      setError(friendlyError(err));
      if (mode === "signup" && friendlyError(err).includes("beat you")) setStatus("taken");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div aria-hidden className="pointer-events-none absolute -top-20 left-1/2 size-72 -translate-x-1/2 rounded-full bg-secondary/60 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute right-0 bottom-0 size-64 rounded-full bg-accent/40 blur-3xl" />
      <div className="relative grid w-full max-w-5xl items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)] lg:gap-16">
        <header className="text-center md:text-left">
          <Logo size="lg" />
          <p className="mt-7 inline-flex items-center gap-2 rounded-full border-2 border-foreground/10 bg-card/80 px-4 py-2 text-sm font-bold">
            <Sparkles className="size-4 text-primary" />
            A little game for big feelings
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-bold sm:text-5xl">One picture. One word. Your turn.</h1>
          <p className="mx-auto mt-3 max-w-md text-lg text-muted-foreground md:mx-0">
            See a photo, find the word it gives you, and leave a tiny piece of yourself behind.
          </p>
          <p className="mt-6 text-sm font-semibold text-muted-foreground">A place for snapshots, small thoughts, and kind surprises.</p>
        </header>

        <form onSubmit={submit} className="chunky rounded-3xl bg-card p-5 sm:p-7">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5" aria-label="Account options">
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              aria-pressed={mode === "signup"}
              className={`rounded-xl px-3 py-3 font-bold transition ${mode === "signup" ? "chunky bg-primary" : "text-muted-foreground hover:text-foreground"}`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              aria-pressed={mode === "login"}
              className={`rounded-xl px-3 py-3 font-bold transition ${mode === "login" ? "chunky bg-primary" : "text-muted-foreground hover:text-foreground"}`}
            >
              Log in
            </button>
          </div>

          <h2 className="mt-6 text-2xl font-bold">{mode === "signup" ? "Make yourself at home" : "Welcome back"}</h2>
          <p className="mt-1 text-muted-foreground">
            {mode === "signup" ? "Choose a username and a password you'll remember." : "Pick up right where your words left off."}
          </p>

          <label htmlFor="username" className="mt-5 block font-semibold">
            Username
          </label>
          <div className="relative mt-1">
            <input
              id="username"
              autoComplete="username"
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
            {mode === "signup" && (
              <span className="absolute top-1/2 right-4 -translate-y-1/2">
                {status === "checking" && <Loader2 className="size-5 animate-spin" />}
                {status === "available" && <Check className="size-6 text-accent-foreground" />}
                {(status === "taken" || status === "invalid") && <X className="size-6 text-destructive" />}
              </span>
            )}
          </div>
          {mode === "signup" && (
            <p id="name-status" className="mt-2 min-h-5 text-sm font-medium" aria-live="polite">
              {status === "available" ? (
                <span className="rounded-full bg-accent px-2 py-0.5">Available! It's all yours.</span>
              ) : status === "taken" ? (
                <span className="text-destructive">Someone beat you to that name! Try another.</span>
              ) : status === "invalid" ? (
                <span className="text-destructive">{formatError}</span>
              ) : null}
            </p>
          )}

          <label htmlFor="password" className={`${mode === "signup" ? "mt-3" : "mt-5"} block font-semibold`}>
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            placeholder="Any non-empty password"
            className="mt-1 h-14 w-full rounded-2xl border-3 border-foreground bg-background px-4 text-lg outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          />
          <p className="mt-2 text-sm text-muted-foreground">No numbers or special characters required. No email needed.</p>
          {mode === "login" && (
            <p className="mt-2 rounded-xl bg-secondary/60 p-3 text-sm">
              Older accounts need a password set from a device that's still signed in.
            </p>
          )}

          <p className="mt-3 min-h-5 text-sm font-semibold text-destructive" aria-live="polite">
            {error}
          </p>
          <button
            type="submit"
            disabled={busy || !name || !password || (mode === "signup" && (status === "taken" || status === "invalid"))}
            className="chunky press mt-2 h-14 w-full rounded-2xl bg-primary text-lg font-bold disabled:opacity-50"
          >
            {busy ? "One moment..." : mode === "signup" ? "Create my account" : "Log in"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          One word for every photo. Keep it kind, keep it yours.
        </p>
      </div>
    </main>
  );
}

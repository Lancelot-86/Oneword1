import { useState } from "react";
import { X } from "lucide-react";
import { setPassword } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import type { Me } from "@/lib/oneword/session";

export function AccountSheet({ me, onClose }: { me: Me; onClose: () => void }) {
  const [password, setPasswordValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (password !== confirm) return setError("Those passwords don't match yet.");
    setBusy(true);
    setError(null);
    try {
      await setPassword(me, password);
      setSaved(true);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <div className="chunky animate-pop max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-card p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center">
          <h2 id="account-title" className="text-2xl font-bold">
            {saved ? "Login saved!" : "Keep your account"}
          </h2>
          <button onClick={onClose} className="chunky press rounded-full bg-muted p-2" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        {saved ? (
          <div className="mt-4">
            <p>
              You can now sign back in as <strong>@{me.username}</strong> with this password.
            </p>
            <button onClick={onClose} className="chunky press mt-5 h-12 w-full rounded-2xl bg-primary font-bold">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4">
            <p className="text-muted-foreground">
              Set or change the password for <strong>@{me.username}</strong>. Any non-empty password works.
            </p>
            <label htmlFor="account-password" className="mt-4 block font-semibold">
              New password
            </label>
            <input
              id="account-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => {
                setPasswordValue(e.target.value);
                setError(null);
              }}
              className="mt-1 h-12 w-full rounded-2xl border-3 border-foreground bg-background px-4 outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <label htmlFor="confirm-password" className="mt-3 block font-semibold">
              Type it again
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                setError(null);
              }}
              className="mt-1 h-12 w-full rounded-2xl border-3 border-foreground bg-background px-4 outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <p className="mt-2 min-h-5 text-sm font-semibold text-destructive" aria-live="polite">
              {error}
            </p>
            <button disabled={busy || !password || !confirm} className="chunky press mt-2 h-12 w-full rounded-2xl bg-primary font-bold disabled:opacity-50">
              {busy ? "Saving..." : "Save password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

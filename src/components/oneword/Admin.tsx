import { useState } from "react";
import { Ban, Trash2 } from "lucide-react";
import { adminDelete, adminList, adminLogin, adminSetBan, type AdminRow } from "@/lib/oneword/api";
import { friendlyError } from "@/lib/oneword/supabase";
import { Logo } from "./Logo";

/** The passcode is checked inside the database (admin_* functions); it's kept only in memory here. */
export function Admin() {
  const [pass, setPass] = useState("");
  const [authed, setAuthed] = useState(false);
  const [rows, setRows] = useState<AdminRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [banName, setBanName] = useState("");
  const [note, setNote] = useState<string | null>(null);

  async function load(p = pass) {
    setRows(await adminList(p));
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy("login");
    setError(null);
    try {
      await adminLogin(pass);
      setAuthed(true);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  async function del(r: AdminRow) {
    if (busy || !confirm(`Delete this picture by @${r.username} forever? Its words and hearts go too.`)) return;
    setBusy(r.id);
    try {
      await adminDelete(pass, r.id);
      setRows((rs) => rs && rs.filter((x) => x.id !== r.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  async function ban(name: string, banned: boolean) {
    if (busy || !name.trim()) return;
    setBusy("ban");
    setNote(null);
    try {
      const found = await adminSetBan(pass, name, banned);
      setNote(found ? `@${name.trim()} is now ${banned ? "banned" : "unbanned"}.` : `No user called @${name.trim()}.`);
      if (found) await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl p-4">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center">
        <Logo />
        <a href="#/" className="chunky press rounded-full bg-card px-4 py-2 font-semibold">
          ← Feed
        </a>
      </header>
      <h1 className="mt-6 text-3xl font-bold">Admin corner</h1>

      {!authed ? (
        <form onSubmit={login} className="chunky mt-4 max-w-sm rounded-3xl bg-card p-5">
          <label htmlFor="passcode" className="font-semibold">
            Passcode
          </label>
          <input
            id="passcode"
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            className="mt-1 h-12 w-full rounded-2xl border-3 border-foreground bg-background px-4 outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          />
          <p className="mt-2 min-h-5 text-sm font-semibold text-destructive">{error}</p>
          <button disabled={!pass || busy === "login"} className="chunky press mt-1 h-12 w-full rounded-2xl bg-primary font-bold disabled:opacity-50">
            {busy === "login" ? "Checking..." : "Enter"}
          </button>
        </form>
      ) : (
        <>
          <section className="chunky mt-4 rounded-3xl bg-card p-4">
            <h2 className="font-bold">Ban or unban a username</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                value={banName}
                onChange={(e) => setBanName(e.target.value)}
                placeholder="username"
                aria-label="Username to ban"
                className="h-11 min-w-0 flex-1 rounded-2xl border-3 border-foreground bg-background px-3 outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              />
              <button onClick={() => ban(banName, true)} className="chunky press h-11 rounded-2xl bg-destructive px-4 font-bold text-destructive-foreground">
                Ban
              </button>
              <button onClick={() => ban(banName, false)} className="chunky press h-11 rounded-2xl bg-accent px-4 font-bold">
                Unban
              </button>
            </div>
            {note && <p className="mt-2 text-sm font-semibold">{note}</p>}
          </section>
          {error && <p className="mt-3 font-semibold text-destructive">{error}</p>}
          <h2 className="mt-6 text-xl font-bold">All pictures ({rows?.length ?? 0})</h2>
          {rows && rows.length === 0 && <p className="mt-2 text-muted-foreground">No pictures yet.</p>}
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {rows?.map((r) => (
              <li key={r.id} className="chunky grid grid-cols-[6rem_minmax(0,1fr)] gap-3 rounded-2xl bg-card p-2">
                <img src={r.url} alt="" className="size-24 rounded-xl border-2 border-foreground object-contain" />
                <div className="min-w-0">
                  <p className="truncate font-bold">
                    @{r.username} {r.banned && <span className="rounded bg-destructive px-1 text-xs text-destructive-foreground">banned</span>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{r.caption ?? "No caption"}</p>
                  <p className="text-sm">
                    {r.comment_count} words · {new Date(r.created_at).toLocaleDateString()}
                  </p>
                  <div className="mt-1 flex gap-2">
                    <button onClick={() => del(r)} disabled={busy === r.id} className="flex items-center gap-1 rounded-lg bg-destructive px-2 py-1 text-sm font-bold text-destructive-foreground">
                      <Trash2 className="size-4" /> {busy === r.id ? "..." : "Delete"}
                    </button>
                    {!r.banned && (
                      <button onClick={() => ban(r.username, true)} className="flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-sm font-bold">
                        <Ban className="size-4" /> Ban
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

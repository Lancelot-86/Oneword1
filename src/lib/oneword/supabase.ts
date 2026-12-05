// Supabase client for OneWord. The URL and public anon key come from build-time
// env vars (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). The anon key is safe in
// the browser: every table is protected by Row Level Security (see sql/setup.sql).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ?? "";
export const SUPABASE_ANON_KEY = (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ?? "";
export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const BUCKET = "images";

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** Turn a Supabase/Postgres error into a friendly message. */
export function friendlyError(err: unknown): string {
  const msg = typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : String(err);
  if (msg.includes("PGRST202") || msg.toLowerCase().includes("schema cache") || msg.includes("42P01")) {
    return "Account setup is out of date. Run the latest sql/setup.sql in Supabase, then refresh.";
  }
  if (msg.includes("USERNAME_TAKEN")) return "Someone beat you to that name! Try another.";
  if (msg.includes("INVALID_CREDENTIALS")) return "That username and password don't match.";
  if (msg.includes("PASSWORD_REQUIRED")) return "Enter a password to continue.";
  if (msg.includes("ALREADY_COMMENTED")) return "You already left your word here!";
  if (msg.includes("WRONG_PASSCODE")) return "Nope, that's not the passcode.";
  if (msg.includes("banned")) return "You've been banned from OneWord.";
  if (msg.includes("Daily limit")) return "That's 10 pictures today! Come back tomorrow.";
  if (msg.includes("own word")) return "You can't like your own word, silly!";
  if (msg.includes("Failed to fetch")) return "Can't reach the internet. Check your connection!";
  return "Oops, something wobbled. Please try again.";
}

import { Logo } from "./Logo";

export function SetupNeeded() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="chunky max-w-md rotate-1 rounded-3xl bg-card p-8 text-center">
        <Logo size="lg" />
        <h1 className="mt-6 text-2xl font-bold">Almost there!</h1>
        <p className="mt-2 text-muted-foreground">
          OneWord needs its Supabase connection. Add <code className="font-mono text-sm">VITE_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-sm">VITE_SUPABASE_ANON_KEY</code>, then reload. The README walks you through it.
        </p>
      </div>
    </main>
  );
}

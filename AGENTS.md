<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## OneWord rules
- Ship as a static site on GitHub Pages with the owner's own Supabase (vite.pages.config.ts + .github/workflows/deploy.yml); no Lovable Cloud, no server functions. Why: owner's chosen hosting.
- The app is client-only: one TanStack route renders `OneWordApp` in `<ClientOnly>`; views switch on the URL hash (`#/admin`). Why: same code runs in the preview and the static build without 404s.
- All DB setup lives in `sql/setup.sql` (run by hand in Supabase), not supabase/migrations. Why: owner runs it on their own project.
- Public role only reads tables; every write is a SECURITY DEFINER RPC taking the user's localStorage token. Account passwords are bcrypt-hashed in the private schema; no impersonation by user id.
- Admin passcode is a bcrypt hash in `private.admin_secret`; never put it in code or the repo.

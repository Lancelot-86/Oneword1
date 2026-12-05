# OneWord

Share a picture. Everyone leaves exactly **one** word on it.
The best comment gets the most likes

Try it out : https://lancelot-86.github.io/Oneword1/

```
sql/setup.sql                 Full database setup: tables, indexes, triggers, RLS, functions, storage policies, realtime
src/lib/oneword/              Supabase client, API calls, word rules, image compression, local session
src/components/oneword/       UI: Welcome, Feed, MyWords, PictureView, PictureCard, Words, UploadSheet, Admin
pages/index.html              Entry for the static GitHub Pages build
src/pages-main.tsx            Mounts the app for that build
vite.pages.config.ts          GitHub Pages build config (base = repo name)
.github/workflows/deploy.yml  Builds and deploys on every push to main
```

The app uses hash URLs (`/#/`, `/#/my-words`, `/#/picture/<id>`, and `/#/admin`) so refreshing never 404s on GitHub Pages.
The **My words** tab lists your past comments and opens the corresponding picture, where all comments and their likes are visible.
The picture deck loops continuously in both directions; seeing a picture again never resets the one-comment-per-picture limit.

## Setup, step by step

### 1. Create the Supabase project
1. Sign up at https://supabase.com (free tier is fine) and click **New project**.
2. When it's ready, open **Project Settings → API** and copy the **Project URL** and the **anon public** key.

### 2. Create the storage bucket
**Storage → New bucket**
- Name: `images`
- Public bucket: **on** (anyone can view pictures)
- Restrict file size: **7 MB**
- Allowed MIME types: `image/jpeg, image/png, image/webp`

For an existing bucket, update its file size limit in the Supabase Storage settings too; rerunning the SQL does not change this dashboard setting.

### 3. Run the SQL
**SQL Editor → New query**, paste all of `sql/setup.sql`, click **Run**. The script can also be rerun on an existing OneWord project to add password login and comment history, and update its upload limit.

Existing users who are still signed in can set a password from the key icon in the feed header. Their username, pictures, comments, and current session are preserved. An account whose saved browser token has been lost cannot be safely claimed by username alone.

### 4. Set the admin passcode
In a new SQL query (do **not** save this in the repo), run with your own passcode:

```sql
insert into private.admin_secret (passcode_hash)
values (extensions.crypt('YOUR-PASSCODE', extensions.gen_salt('bf')))
on conflict (id) do update set passcode_hash = excluded.passcode_hash;
```

Run it again any time to change the passcode. Only the hash is stored.

### 5. Put the code on GitHub
Create a repository (e.g. `oneword`) and push this code to its `main` branch.

### 6. Add the secrets
Repository → **Settings → Secrets and variables → Actions → New repository secret**:
- `VITE_SUPABASE_URL` = your Project URL
- `VITE_SUPABASE_ANON_KEY` = your anon public key

### 7. Turn on Pages
Repository → **Settings → Pages → Source: GitHub Actions**. Then push to `main` (or run the workflow from the **Actions** tab).

### 8. Done!
Your site lives at `https://<your-github-username>.github.io/<repo-name>/`
and the admin page at `https://<your-github-username>.github.io/<repo-name>/#/admin`.

## Running locally
Create `.env` with `VITE_SUPABASE_URL=...` and `VITE_SUPABASE_ANON_KEY=...`, then `bun install` and `bun run dev:pages`.

## How safety works
- Passwords are hashed in the private database schema. Sign-in gives the browser a secret token; all account writes go through database functions that check it.
- The public can only read. Uploads are limited to 10 per user per 24 hours and banned users are blocked, both enforced in the database.
- One account can leave only one word per picture; the database enforces this even if multiple devices try to comment at once.
- Login has no email-based recovery. A signed-in device can set a new password from the account button.
- The admin passcode is checked inside the database; it is never in the website code.

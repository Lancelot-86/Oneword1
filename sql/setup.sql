-- =====================================================================
-- OneWord — full Supabase setup. Paste this whole file into
-- Supabase → SQL Editor → New query → Run. Safe to run once on a fresh project.
--
-- Security model (no passwords, no server code):
--   * Every visitor picks a username. create_user() returns a random secret
--     token that the browser keeps in localStorage. All writes go through
--     SECURITY DEFINER functions that take that token, so nobody can post
--     as someone else just by knowing their id.
--   * The public (anon) role can READ content tables but cannot insert,
--     update or delete them directly. Only the functions below can.
--   * Admin functions require the passcode, stored as a bcrypt hash in a
--     private schema the public API cannot see.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Private schema (not exposed through the API) ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_secret (
  id boolean primary key default true check (id), -- single row
  passcode_hash text not null
);

create table if not exists private.user_tokens (
  user_id uuid primary key,
  token_hash text not null unique
);

-- ---------- Public tables ----------
create table public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index users_username_lower_idx on public.users (lower(username));

create table public.images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  url text not null,
  path text not null,
  caption text check (caption is null or char_length(caption) <= 60),
  created_at timestamptz not null default now()
);
create index images_created_at_idx on public.images (created_at desc);
create index images_user_created_idx on public.images (user_id, created_at);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  image_id uuid not null references public.images(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  word text not null check (char_length(word) between 1 and 20 and word !~ '[[:space:]<>&"''/\\`]'),
  created_at timestamptz not null default now(),
  unique (image_id, user_id)
);
create index comments_image_idx on public.comments (image_id);

create table public.likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  unique (comment_id, user_id)
);
create index likes_comment_idx on public.likes (comment_id);

create table public.seen (
  user_id uuid not null references public.users(id) on delete cascade,
  image_id uuid not null references public.images(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, image_id)
);

-- Storage paths the admin has approved for deletion (see storage policy below).
create table public.pending_file_deletes (
  path text primary key,
  created_at timestamptz not null default now()
);

-- ---------- Grants: read-only for the public ----------
grant usage on schema public to anon, authenticated;
grant select on public.users, public.images, public.comments, public.likes to anon, authenticated;
grant all on public.users, public.images, public.comments, public.likes, public.seen, public.pending_file_deletes to service_role;
-- seen and pending_file_deletes: no direct public access at all.

-- ---------- Row Level Security ----------
alter table public.users enable row level security;
alter table public.images enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.seen enable row level security;
alter table public.pending_file_deletes enable row level security;

create policy "Anyone can read users" on public.users for select to anon, authenticated using (true);
create policy "Anyone can read images" on public.images for select to anon, authenticated using (true);
create policy "Anyone can read comments" on public.comments for select to anon, authenticated using (true);
create policy "Anyone can read likes" on public.likes for select to anon, authenticated using (true);
-- No insert/update/delete policies: writes only happen inside the functions below.

-- ---------- Triggers: safety rules enforced on every insert ----------
create or replace function private.block_banned() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.users where id = new.user_id and banned) then
    raise exception 'You have been banned from OneWord.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger images_block_banned before insert on public.images for each row execute function private.block_banned();
create trigger comments_block_banned before insert on public.comments for each row execute function private.block_banned();
create trigger likes_block_banned before insert on public.likes for each row execute function private.block_banned();

create or replace function private.upload_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.images
      where user_id = new.user_id and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'Daily limit reached: 5 pictures per day. Come back tomorrow!' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger images_rate_limit before insert on public.images for each row execute function private.upload_rate_limit();

create or replace function private.no_self_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.comments where id = new.comment_id and user_id = new.user_id) then
    raise exception 'You can''t like your own word.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger likes_no_self before insert on public.likes for each row execute function private.no_self_like();

-- ---------- Helper: token -> user id ----------
create or replace function private.user_from_token(p_token text) returns uuid
language sql stable security definer set search_path = public, extensions as $$
  select user_id from private.user_tokens
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
$$;

-- ---------- Public functions (the app's whole write API) ----------
create or replace function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.users where lower(username) = lower(trim(p_username)))
$$;

create or replace function public.create_user(p_username text)
returns table (user_id uuid, username text, token text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into public.users (username) values (trim(p_username)) returning id into v_id;
  insert into private.user_tokens (user_id, token_hash)
    values (v_id, encode(extensions.digest(v_token, 'sha256'), 'hex'));
  return query select v_id, trim(p_username), v_token;
exception when unique_violation then
  raise exception 'USERNAME_TAKEN' using errcode = 'P0001';
end $$;

create or replace function public.whoami(p_token text)
returns table (user_id uuid, username text, banned boolean)
language sql stable security definer set search_path = public as $$
  select u.id, u.username, u.banned from public.users u where u.id = private.user_from_token(p_token)
$$;

create or replace function public.create_image(p_token text, p_url text, p_path text, p_caption text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_user uuid := private.user_from_token(p_token); v_id uuid;
begin
  if v_user is null then raise exception 'Unknown user' using errcode = 'P0001'; end if;
  if p_path !~ '^[0-9a-f-]+/[0-9a-f-]+\.(jpg|png|webp)$' then raise exception 'Bad path'; end if;
  insert into public.images (user_id, url, path, caption)
    values (v_user, p_url, p_path, nullif(trim(p_caption), ''))
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.add_comment(p_token text, p_image_id uuid, p_word text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_user uuid := private.user_from_token(p_token); v_id uuid;
begin
  if v_user is null then raise exception 'Unknown user' using errcode = 'P0001'; end if;
  insert into public.comments (image_id, user_id, word) values (p_image_id, v_user, trim(p_word))
    returning id into v_id;
  insert into public.seen (user_id, image_id) values (v_user, p_image_id) on conflict do nothing;
  return v_id;
exception when unique_violation then
  raise exception 'ALREADY_COMMENTED' using errcode = 'P0001';
end $$;

create or replace function public.toggle_like(p_token text, p_comment_id uuid)
returns boolean -- true = now liked
language plpgsql security definer set search_path = public as $$
declare v_user uuid := private.user_from_token(p_token);
begin
  if v_user is null then raise exception 'Unknown user' using errcode = 'P0001'; end if;
  if exists (select 1 from public.users where id = v_user and banned) then
    raise exception 'You have been banned from OneWord.' using errcode = 'P0001';
  end if;
  delete from public.likes where comment_id = p_comment_id and user_id = v_user;
  if found then return false; end if;
  insert into public.likes (comment_id, user_id) values (p_comment_id, v_user);
  return true;
end $$;

create or replace function public.mark_seen(p_token text, p_image_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_user uuid := private.user_from_token(p_token);
begin
  if v_user is null then return; end if;
  insert into public.seen (user_id, image_id) values (v_user, p_image_id) on conflict do nothing;
end $$;

create or replace function public.my_seen(p_token text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select image_id from public.seen where user_id = private.user_from_token(p_token)
$$;

-- ---------- Admin functions (passcode checked in the database) ----------
create or replace function private.check_admin(p_passcode text) returns void
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from private.admin_secret
                 where passcode_hash = extensions.crypt(p_passcode, passcode_hash)) then
    perform pg_sleep(1); -- slow down guessing
    raise exception 'WRONG_PASSCODE' using errcode = 'P0001';
  end if;
end $$;

create or replace function public.admin_login(p_passcode text) returns boolean
language plpgsql security definer set search_path = public as $$
begin perform private.check_admin(p_passcode); return true; end $$;

create or replace function public.admin_list_images(p_passcode text)
returns table (id uuid, url text, path text, caption text, created_at timestamptz,
               user_id uuid, username text, banned boolean, comment_count bigint)
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_admin(p_passcode);
  return query
    select i.id, i.url, i.path, i.caption, i.created_at, u.id, u.username, u.banned,
           (select count(*) from public.comments c where c.image_id = i.id)
    from public.images i join public.users u on u.id = i.user_id
    order by i.created_at desc;
end $$;

-- Deletes the picture row (comments, likes and seen rows cascade) and returns the
-- storage path. The browser then deletes the file, which the storage policy only
-- allows for paths queued here.
create or replace function public.admin_delete_image(p_passcode text, p_image_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_path text;
begin
  perform private.check_admin(p_passcode);
  delete from public.images where id = p_image_id returning path into v_path;
  if v_path is not null then
    insert into public.pending_file_deletes (path) values (v_path) on conflict do nothing;
  end if;
  return v_path;
end $$;

create or replace function public.admin_set_ban(p_passcode text, p_username text, p_banned boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_admin(p_passcode);
  update public.users set banned = p_banned where lower(username) = lower(trim(p_username));
  return found;
end $$;

create or replace function public.is_pending_delete(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pending_file_deletes where path = p_path)
$$;
grant execute on function public.is_pending_delete(text) to anon, authenticated;

-- Lock functions down: helpers private, public API callable by anon.
revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.username_available(text), public.create_user(text), public.whoami(text),
  public.create_image(text, text, text, text), public.add_comment(text, uuid, text),
  public.toggle_like(text, uuid), public.mark_seen(text, uuid), public.my_seen(text),
  public.admin_login(text), public.admin_list_images(text),
  public.admin_delete_image(text, uuid), public.admin_set_ban(text, text, boolean)
  from public;
grant execute on function
  public.username_available(text), public.create_user(text), public.whoami(text),
  public.create_image(text, text, text, text), public.add_comment(text, uuid, text),
  public.toggle_like(text, uuid), public.mark_seen(text, uuid), public.my_seen(text),
  public.admin_login(text), public.admin_list_images(text),
  public.admin_delete_image(text, uuid), public.admin_set_ban(text, text, boolean)
  to anon, authenticated;

-- ---------- Storage policies (create the "images" bucket first, see README) ----------
create policy "Public can read images" on storage.objects for select to anon, authenticated
  using (bucket_id = 'images');

create policy "Public can upload images" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'images'
    and name ~ '^[0-9a-f-]+/[0-9a-f-]+\.(jpg|png|webp)$'
    and exists (select 1 from public.users u where u.id::text = (storage.foldername(name))[1] and not u.banned)
  );

create policy "Admin-approved file deletes" on storage.objects for delete to anon, authenticated
  using (bucket_id = 'images' and public.is_pending_delete(name));

-- ---------- Realtime: live comments, likes and new pictures ----------
alter publication supabase_realtime add table public.comments, public.likes, public.images;
alter table public.likes replica identity full; -- so unlike events carry comment_id

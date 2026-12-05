-- =====================================================================
-- OneWord — full Supabase setup. Paste this whole file into
-- Supabase → SQL Editor → New query → Run. Safe to run on a fresh project or
-- rerun to update an existing project.
--
-- Security model (no server code):
--   * Visitors create a username/password account. Only a bcrypt hash of the
--     password is stored; the browser receives a random token for writes.
--   * All public writes go through SECURITY DEFINER functions that validate
--     that token, so nobody can post as someone else just by knowing their id.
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
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists users_username_lower_idx on public.users (lower(username));

create table if not exists public.images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  url text not null,
  path text not null,
  caption text check (caption is null or char_length(caption) <= 60),
  created_at timestamptz not null default now()
);
create index if not exists images_created_at_idx on public.images (created_at desc);
create index if not exists images_user_created_idx on public.images (user_id, created_at);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  image_id uuid not null references public.images(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  word text not null check (char_length(word) between 1 and 20 and word !~ '[[:space:]<>&"''/\\`]'),
  created_at timestamptz not null default now(),
  unique (image_id, user_id)
);
create index if not exists comments_image_idx on public.comments (image_id);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  unique (comment_id, user_id)
);
create index if not exists likes_comment_idx on public.likes (comment_id);

create table if not exists public.seen (
  user_id uuid not null references public.users(id) on delete cascade,
  image_id uuid not null references public.images(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, image_id)
);

-- Storage paths the admin has approved for deletion (see storage policy below).
create table if not exists public.pending_file_deletes (
  path text primary key,
  created_at timestamptz not null default now()
);

-- Passwords stay private; sessions are separate so a user can sign in on
-- multiple devices. Legacy user_tokens are copied for existing signed-in users.
create table if not exists private.user_passwords (
  user_id uuid primary key references public.users(id) on delete cascade,
  password_hash text not null
);

create table if not exists private.user_sessions (
  token_hash text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

insert into private.user_sessions (token_hash, user_id)
select t.token_hash, t.user_id
from private.user_tokens t
join public.users u on u.id = t.user_id
on conflict (token_hash) do nothing;

revoke all on table private.user_passwords, private.user_sessions from public, anon, authenticated;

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

drop policy if exists "Anyone can read users" on public.users;
create policy "Anyone can read users" on public.users for select to anon, authenticated using (true);
drop policy if exists "Anyone can read images" on public.images;
create policy "Anyone can read images" on public.images for select to anon, authenticated using (true);
drop policy if exists "Anyone can read comments" on public.comments;
create policy "Anyone can read comments" on public.comments for select to anon, authenticated using (true);
drop policy if exists "Anyone can read likes" on public.likes;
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

drop trigger if exists images_block_banned on public.images;
create trigger images_block_banned before insert on public.images for each row execute function private.block_banned();
drop trigger if exists comments_block_banned on public.comments;
create trigger comments_block_banned before insert on public.comments for each row execute function private.block_banned();
drop trigger if exists likes_block_banned on public.likes;
create trigger likes_block_banned before insert on public.likes for each row execute function private.block_banned();

create or replace function private.upload_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.images
      where user_id = new.user_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'Daily limit reached: 10 pictures per day. Come back tomorrow!' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists images_rate_limit on public.images;
create trigger images_rate_limit before insert on public.images for each row execute function private.upload_rate_limit();

create or replace function private.no_self_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.comments where id = new.comment_id and user_id = new.user_id) then
    raise exception 'You can''t like your own word.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists likes_no_self on public.likes;
create trigger likes_no_self before insert on public.likes for each row execute function private.no_self_like();

-- ---------- Helper: token -> user id ----------
create or replace function private.user_from_token(p_token text) returns uuid
language sql stable security definer set search_path = public, extensions as $$
  select user_id from private.user_sessions
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
$$;

-- ---------- Public functions (the app's whole write API) ----------
create or replace function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.users where lower(username) = lower(trim(p_username)))
$$;

drop function if exists public.create_user(text);

create or replace function public.create_user(p_username text, p_password text)
returns table (user_id uuid, username text, token text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if p_password is null or p_password = '' then
    raise exception 'PASSWORD_REQUIRED' using errcode = 'P0001';
  end if;
  insert into public.users (username) values (trim(p_username)) returning id into v_id;
  insert into private.user_passwords (user_id, password_hash)
    values (
      v_id,
      extensions.crypt(encode(extensions.digest(p_password, 'sha256'), 'hex'), extensions.gen_salt('bf', 12))
    );
  insert into private.user_sessions (user_id, token_hash)
    values (v_id, encode(extensions.digest(v_token, 'sha256'), 'hex'));
  return query select v_id, trim(p_username), v_token;
exception when unique_violation then
  raise exception 'USERNAME_TAKEN' using errcode = 'P0001';
end $$;

create or replace function public.login_user(p_username text, p_password text)
returns table (user_id uuid, username text, token text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_username text;
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if p_password is null or p_password = '' then
    raise exception 'PASSWORD_REQUIRED' using errcode = 'P0001';
  end if;

  select u.id, u.username into v_id, v_username
  from public.users u
  join private.user_passwords p on p.user_id = u.id
  where lower(u.username) = lower(trim(p_username))
    and p.password_hash = extensions.crypt(
      encode(extensions.digest(p_password, 'sha256'), 'hex'),
      p.password_hash
    );

  if v_id is null then
    perform pg_sleep(0.5);
    raise exception 'INVALID_CREDENTIALS' using errcode = 'P0001';
  end if;

  insert into private.user_sessions (user_id, token_hash)
    values (v_id, encode(extensions.digest(v_token, 'sha256'), 'hex'));
  return query select v_id, v_username, v_token;
end $$;

create or replace function public.set_password(p_token text, p_password text)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare v_user uuid := private.user_from_token(p_token);
begin
  if v_user is null then raise exception 'Unknown user' using errcode = 'P0001'; end if;
  if p_password is null or p_password = '' then
    raise exception 'PASSWORD_REQUIRED' using errcode = 'P0001';
  end if;

  insert into private.user_passwords (user_id, password_hash)
    values (
      v_user,
      extensions.crypt(encode(extensions.digest(p_password, 'sha256'), 'hex'), extensions.gen_salt('bf', 12))
    )
    on conflict (user_id) do update set password_hash = excluded.password_hash;
  return true;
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

create or replace function public.my_comments(p_token text)
returns table (
  comment_id uuid,
  image_id uuid,
  word text,
  commented_at timestamptz,
  image_url text,
  caption text,
  picture_username text,
  like_count bigint
)
language sql stable security definer set search_path = public as $$
  select c.id, c.image_id, c.word, c.created_at, i.url, i.caption, u.username,
         (select count(*) from public.likes l where l.comment_id = c.id)
  from public.comments c
  join public.images i on i.id = c.image_id
  join public.users u on u.id = i.user_id
  where c.user_id = private.user_from_token(p_token)
  order by c.created_at desc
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
  public.username_available(text), public.create_user(text, text), public.login_user(text, text),
  public.set_password(text, text), public.whoami(text),
  public.create_image(text, text, text, text), public.add_comment(text, uuid, text),
  public.toggle_like(text, uuid), public.mark_seen(text, uuid), public.my_seen(text), public.my_comments(text),
  public.admin_login(text), public.admin_list_images(text),
  public.admin_delete_image(text, uuid), public.admin_set_ban(text, text, boolean)
  from public;
grant execute on function
  public.username_available(text), public.create_user(text, text), public.login_user(text, text),
  public.set_password(text, text), public.whoami(text),
  public.create_image(text, text, text, text), public.add_comment(text, uuid, text),
  public.toggle_like(text, uuid), public.mark_seen(text, uuid), public.my_seen(text), public.my_comments(text),
  public.admin_login(text), public.admin_list_images(text),
  public.admin_delete_image(text, uuid), public.admin_set_ban(text, text, boolean)
  to anon, authenticated;

-- ---------- Storage policies (create the "images" bucket first, see README) ----------
drop policy if exists "Public can read images" on storage.objects;
create policy "Public can read images" on storage.objects for select to anon, authenticated
  using (bucket_id = 'images');

drop policy if exists "Public can upload images" on storage.objects;
create policy "Public can upload images" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'images'
    and name ~ '^[0-9a-f-]+/[0-9a-f-]+\.(jpg|png|webp)$'
    and exists (select 1 from public.users u where u.id::text = (storage.foldername(name))[1] and not u.banned)
  );

drop policy if exists "Admin-approved file deletes" on storage.objects;
create policy "Admin-approved file deletes" on storage.objects for delete to anon, authenticated
  using (bucket_id = 'images' and public.is_pending_delete(name));

-- ---------- Realtime: live comments, likes and new pictures ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'comments') then
    alter publication supabase_realtime add table public.comments;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'likes') then
    alter publication supabase_realtime add table public.likes;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'images') then
    alter publication supabase_realtime add table public.images;
  end if;
end $$;
alter table public.likes replica identity full; -- so unlike events carry comment_id

notify pgrst, 'reload schema';

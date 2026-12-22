-- Premium Maps database setup
-- Run this entire file in Supabase Dashboard > SQL Editor > New query.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.map_places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  category text not null default 'other' check (category in ('park','landmark','city','nature','other')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.user_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  category text not null check (category in ('visited','bucket')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now()
);

-- Automatically create a profile for each new account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.map_places enable row level security;
alter table public.user_places enable row level security;

drop policy if exists "Profiles readable by owner" on public.profiles;
create policy "Profiles readable by owner" on public.profiles
for select to authenticated using (id = (select auth.uid()));

drop policy if exists "Public can read shared places" on public.map_places;
create policy "Public can read shared places" on public.map_places
for select to anon, authenticated using (true);

drop policy if exists "Admins can insert shared places" on public.map_places;
create policy "Admins can insert shared places" on public.map_places
for insert to authenticated with check (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
);

drop policy if exists "Admins can update shared places" on public.map_places;
create policy "Admins can update shared places" on public.map_places
for update to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
) with check (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
);

drop policy if exists "Admins can delete shared places" on public.map_places;
create policy "Admins can delete shared places" on public.map_places
for delete to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
);

drop policy if exists "Users read own places" on public.user_places;
create policy "Users read own places" on public.user_places
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users insert own places" on public.user_places;
create policy "Users insert own places" on public.user_places
for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Users update own places" on public.user_places;
create policy "Users update own places" on public.user_places
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Users delete own places" on public.user_places;
create policy "Users delete own places" on public.user_places
for delete to authenticated using (user_id = (select auth.uid()));

grant usage on schema public to anon, authenticated;
grant select on public.map_places to anon, authenticated;
grant insert, update, delete on public.map_places to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.user_places to authenticated;

-- After you create your account and confirm your email, promote it to admin:
-- Replace the email below with the exact email used for your account.
-- Run this separately in SQL Editor:
-- update public.profiles
-- set is_admin = true
-- where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');

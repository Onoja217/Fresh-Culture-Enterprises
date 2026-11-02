-- Minimal Supabase-compatible database surface for migration integration tests.
-- This is a disposable PostgreSQL CI database, not a production schema.
create extension if not exists pgcrypto;
create role anon nologin;
create role authenticated nologin;

create schema auth;
create schema storage;
grant usage on schema auth to anon, authenticated;
grant usage on schema storage to anon, authenticated;

create table auth.users (
  id uuid primary key,
  email text unique
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function auth.jwt()
returns jsonb
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
$$;

grant execute on function auth.uid() to anon, authenticated;
grant execute on function auth.jwt() to anon, authenticated;

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;
grant select, insert on public.admin_users to authenticated;

create policy admin_users_read_own
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

create policy admin_users_insert_approved
  on public.admin_users for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'email') = 'freshcultureenterprises@gmail.com'
  );

create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null,
  name text not null
);
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to anon, authenticated;

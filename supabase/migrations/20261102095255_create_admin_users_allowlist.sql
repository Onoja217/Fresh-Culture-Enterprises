create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

revoke all on table public.admin_users from anon;
revoke all on table public.admin_users from authenticated;
grant select on table public.admin_users to authenticated;

drop policy if exists "Admins can read their own allowlist entry" on public.admin_users;
create policy "Admins can read their own allowlist entry"
on public.admin_users
for select
to authenticated
using (auth.uid() = user_id);

comment on table public.admin_users is
'Explicit allowlist of Supabase Auth users permitted to access the Fresh Culture Enterprises admin dashboard. Manage membership only through trusted server-side or SQL administrator access.';
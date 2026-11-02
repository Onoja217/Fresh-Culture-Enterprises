drop policy if exists "Admins can read their own allowlist entry" on public.admin_users;

create policy "Admins can read their own allowlist entry"
on public.admin_users
for select
to authenticated
using ((select auth.uid()) = user_id);
drop function if exists public.claim_initial_admin();

grant insert on table public.admin_users to authenticated;

drop policy if exists "Approved initial admin can claim own allowlist entry" on public.admin_users;
create policy "Approved initial admin can claim own allowlist entry"
on public.admin_users
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and lower(coalesce(((select auth.jwt()) ->> 'email'), '')) = 'freshcultureenterprises@gmail.com'
);

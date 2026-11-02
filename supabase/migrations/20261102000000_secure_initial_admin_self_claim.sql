create or replace function public.claim_initial_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'freshcultureenterprises@gmail.com' then
    return false;
  end if;

  insert into public.admin_users (user_id)
  values (auth.uid())
  on conflict (user_id) do nothing;

  return true;
end;
$$;

revoke all on function public.claim_initial_admin() from public;
revoke all on function public.claim_initial_admin() from anon;
grant execute on function public.claim_initial_admin() to authenticated;

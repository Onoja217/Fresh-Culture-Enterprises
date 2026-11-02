-- Structural, privilege, and policy assertions after applying the reconciliation migration.
do $$
declare
  table_name text;
  rls_enabled boolean;
begin
  foreach table_name in array array['enquiries', 'projects', 'testimonials', 'site_settings'] loop
    if to_regclass('public.' || table_name) is null then
      raise exception 'Missing application table: %', table_name;
    end if;
    select c.relrowsecurity into rls_enabled
    from pg_class c
    where c.oid = to_regclass('public.' || table_name);
    if not coalesce(rls_enabled, false) then
      raise exception 'RLS is not enabled on public.%', table_name;
    end if;
  end loop;

  if not exists (select 1 from storage.buckets where id = 'enquiry-attachments' and public = false and file_size_limit = 10485760) then
    raise exception 'Private enquiry-attachments bucket is missing or misconfigured';
  end if;
  if not exists (select 1 from storage.buckets where id = 'project-images' and public = true and file_size_limit = 5242880) then
    raise exception 'Public project-images bucket is missing or misconfigured';
  end if;

  if has_table_privilege('anon', 'public.enquiries', 'SELECT') then
    raise exception 'anon must not have SELECT privilege on enquiries';
  end if;
  if not has_table_privilege('anon', 'public.enquiries', 'INSERT') then
    raise exception 'anon must be able to submit enquiries';
  end if;
  if has_table_privilege('anon', 'public.projects', 'INSERT') then
    raise exception 'anon must not have INSERT privilege on projects';
  end if;
  if has_function_privilege('anon', 'private.is_admin()', 'EXECUTE') then
    raise exception 'anon must not execute the admin helper';
  end if;
  if has_function_privilege('anon', 'private.enforce_enquiry_rate_limit()', 'EXECUTE') then
    raise exception 'anon must not execute the trigger helper';
  end if;
  if not has_function_privilege('authenticated', 'private.is_admin()', 'EXECUTE') then
    raise exception 'authenticated must be able to evaluate staff policies';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'public_upload_enquiry_attachment'
  ) then
    raise exception 'Missing public enquiry attachment upload policy';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'staff_insert_project_images'
  ) then
    raise exception 'Missing staff project image upload policy';
  end if;
end;
$$;

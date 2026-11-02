-- Reconcile the application schema with the deployed admin_users allowlist.
-- This is a forward migration: do not rewrite or delete historical migrations.
-- It intentionally preserves the deployed admin_users table and its self-claim
-- policy, and adds only the application tables and storage buckets used by src/.

-- Keep privileged helpers outside the exposed public schema.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.admin_users
      where user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('quote', 'contact')),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (
    char_length(email) between 5 and 254
    and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  phone text not null check (
    char_length(phone) between 6 and 30
    and phone ~ '^[0-9+()\-\s]+$'
  ),
  service_slug text check (
    service_slug is null
    or service_slug in (
      'construction-renovation',
      'procurement',
      'cleaning',
      'facility-maintenance',
      'repairs-maintenance'
    )
  ),
  location text check (location is null or char_length(location) <= 200),
  message text not null check (char_length(message) between 10 and 3000),
  preferred_contact text not null check (preferred_contact in ('phone', 'email', 'whatsapp')),
  attachment_path text check (attachment_path is null or char_length(attachment_path) <= 300),
  status text not null default 'new' check (status in ('new', 'in_progress', 'quoted', 'closed')),
  created_at timestamptz not null default now(),
  check (kind = 'contact' or (service_slug is not null and location is not null))
);

create index if not exists enquiries_created_at_idx
  on public.enquiries (created_at desc);
create index if not exists enquiries_email_created_idx
  on public.enquiries (lower(email), created_at desc);

alter table public.enquiries enable row level security;
revoke all on table public.enquiries from anon, authenticated;
grant insert on table public.enquiries to anon, authenticated;
grant select, delete on table public.enquiries to authenticated;
grant update (status) on table public.enquiries to authenticated;

drop policy if exists public_submit_enquiry on public.enquiries;
create policy public_submit_enquiry
  on public.enquiries for insert to anon, authenticated
  with check (status = 'new');

drop policy if exists staff_read_enquiries on public.enquiries;
create policy staff_read_enquiries
  on public.enquiries for select to authenticated
  using ((select private.is_admin()));

drop policy if exists staff_update_enquiries on public.enquiries;
create policy staff_update_enquiries
  on public.enquiries for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists staff_delete_enquiries on public.enquiries;
create policy staff_delete_enquiries
  on public.enquiries for delete to authenticated
  using ((select private.is_admin()));

create or replace function private.enforce_enquiry_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Trigger-only guard and per-email lock prevent direct calls and concurrent bypass.
  if pg_trigger_depth() = 0 then
    raise exception 'This function can only be invoked by a trigger'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(lower(new.email), 0));

  if (
    select count(*)
    from public.enquiries
    where lower(email) = lower(new.email)
      and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'Too many enquiries from this email address. Please try again later.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_enquiry_rate_limit() from public, anon, authenticated;
drop trigger if exists enquiries_rate_limit on public.enquiries;
create trigger enquiries_rate_limit
  before insert on public.enquiries
  for each row execute function private.enforce_enquiry_rate_limit();

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and char_length(slug) between 3 and 120
  ),
  title text not null check (char_length(title) between 3 and 160),
  category text not null check (
    category in ('construction', 'renovation', 'cleaning', 'maintenance', 'procurement')
  ),
  location text check (location is null or char_length(location) <= 200),
  completed_on date,
  summary text not null check (char_length(summary) between 10 and 300),
  description text not null check (char_length(description) <= 5000),
  cover_image_url text,
  gallery_image_urls text[] not null default '{}',
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_published_sort_idx
  on public.projects (is_published, sort_order);
alter table public.projects enable row level security;
revoke all on table public.projects from anon, authenticated;
grant select on table public.projects to anon, authenticated;
grant insert, update, delete on table public.projects to authenticated;

drop policy if exists public_read_published_projects on public.projects;
create policy public_read_published_projects
  on public.projects for select to anon, authenticated
  using (is_published = true);

drop policy if exists staff_read_all_projects on public.projects;
create policy staff_read_all_projects
  on public.projects for select to authenticated
  using ((select private.is_admin()));

drop policy if exists staff_insert_projects on public.projects;
create policy staff_insert_projects
  on public.projects for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists staff_update_projects on public.projects;
create policy staff_update_projects
  on public.projects for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists staff_delete_projects on public.projects;
create policy staff_delete_projects
  on public.projects for delete to authenticated
  using ((select private.is_admin()));

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(author_name) between 2 and 120),
  author_role text check (author_role is null or char_length(author_role) <= 120),
  company text check (company is null or char_length(company) <= 160),
  quote text not null check (char_length(quote) between 10 and 1000),
  rating integer not null default 5 check (rating between 1 and 5),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists testimonials_published_sort_idx
  on public.testimonials (is_published, sort_order);
alter table public.testimonials enable row level security;
revoke all on table public.testimonials from anon, authenticated;
grant select on table public.testimonials to anon, authenticated;
grant insert, update, delete on table public.testimonials to authenticated;

drop policy if exists public_read_published_testimonials on public.testimonials;
create policy public_read_published_testimonials
  on public.testimonials for select to anon, authenticated
  using (is_published = true);

drop policy if exists staff_read_all_testimonials on public.testimonials;
create policy staff_read_all_testimonials
  on public.testimonials for select to authenticated
  using ((select private.is_admin()));

drop policy if exists staff_insert_testimonials on public.testimonials;
create policy staff_insert_testimonials
  on public.testimonials for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists staff_update_testimonials on public.testimonials;
create policy staff_update_testimonials
  on public.testimonials for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists staff_delete_testimonials on public.testimonials;
create policy staff_delete_testimonials
  on public.testimonials for delete to authenticated
  using ((select private.is_admin()));

create table if not exists public.site_settings (
  key text primary key check (
    key in (
      'company_name', 'address', 'phone', 'email', 'whatsapp',
      'facebook', 'instagram', 'linkedin', 'map_url'
    )
  ),
  value text not null default '' check (char_length(value) <= 500),
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
revoke all on table public.site_settings from anon, authenticated;
grant select on table public.site_settings to anon, authenticated;
grant insert, update on table public.site_settings to authenticated;

insert into public.site_settings (key, value) values
  ('company_name', 'Fresh Culture Enterprises'),
  ('address', ''),
  ('phone', ''),
  ('email', ''),
  ('whatsapp', ''),
  ('facebook', ''),
  ('instagram', ''),
  ('linkedin', ''),
  ('map_url', '')
on conflict (key) do nothing;

drop policy if exists public_read_site_settings on public.site_settings;
create policy public_read_site_settings
  on public.site_settings for select to anon, authenticated
  using (true);

drop policy if exists staff_insert_site_settings on public.site_settings;
create policy staff_insert_site_settings
  on public.site_settings for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists staff_update_site_settings on public.site_settings;
create policy staff_update_site_settings
  on public.site_settings for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'enquiry-attachments',
  'enquiry-attachments',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-images',
  'project-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists public_upload_enquiry_attachment on storage.objects;
create policy public_upload_enquiry_attachment
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'enquiry-attachments' and position('/' in name) = 0);

drop policy if exists staff_read_enquiry_attachments on storage.objects;
create policy staff_read_enquiry_attachments
  on storage.objects for select to authenticated
  using (bucket_id = 'enquiry-attachments' and (select private.is_admin()));

drop policy if exists public_read_project_images on storage.objects;
create policy public_read_project_images
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'project-images');

drop policy if exists staff_insert_project_images on storage.objects;
create policy staff_insert_project_images
  on storage.objects for insert to authenticated
  with check (bucket_id = 'project-images' and (select private.is_admin()));

drop policy if exists staff_update_project_images on storage.objects;
create policy staff_update_project_images
  on storage.objects for update to authenticated
  using (bucket_id = 'project-images' and (select private.is_admin()))
  with check (bucket_id = 'project-images' and (select private.is_admin()));

drop policy if exists staff_delete_project_images on storage.objects;
create policy staff_delete_project_images
  on storage.objects for delete to authenticated
  using (bucket_id = 'project-images' and (select private.is_admin()));

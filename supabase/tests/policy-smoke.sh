#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"

ADMIN_ID="00000000-0000-4000-8000-000000000001"
OTHER_ID="00000000-0000-4000-8000-000000000002"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<SQL
insert into auth.users (id, email) values
  ('$ADMIN_ID', 'freshcultureenterprises@gmail.com'),
  ('$OTHER_ID', 'not-approved@example.com');

insert into public.testimonials (author_name, quote, is_published)
values
  ('Published Reviewer', 'A published CI testimonial.', true),
  ('Draft Reviewer', 'An unpublished CI testimonial.', false);
SQL

# An unapproved identity must not be able to claim staff membership.
if psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<SQL >/dev/null 2>&1
set role authenticated;
set request.jwt.claim.sub = '$OTHER_ID';
set request.jwt.claims = '{"sub":"$OTHER_ID","email":"not-approved@example.com"}';
insert into public.admin_users (user_id) values ('$OTHER_ID');
SQL
then
  echo "ERROR: unapproved user unexpectedly claimed admin access"
  exit 1
fi

# The single approved identity can claim its own row and use staff-only policies.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","email":"freshcultureenterprises@gmail.com"}';
insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-000000000001');
select auth.uid() as current_user_id,
       (select count(*) from public.admin_users) as visible_admin_rows,
       private.is_admin() as is_admin;
do $
begin
  if not private.is_admin() then
    raise exception 'approved account was not recognized as an admin';
  end if;
end;
$;
insert into public.projects
  (slug, title, category, summary, description, is_published)
values
  ('ci-published', 'CI Published', 'construction', 'Published test project', 'CI smoke test', true),
  ('ci-draft', 'CI Draft', 'construction', 'Unpublished test project', 'CI smoke test', false);
insert into storage.objects (bucket_id, name)
values ('project-images', 'ci/project.png');
reset role;
SQL

# Anonymous visitors can submit, upload flat attachment names, and see published
# content only. They cannot read private attachments or unpublished content.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
set role anon;
insert into public.enquiries
  (kind, full_name, email, phone, message, preferred_contact, status)
values
  ('contact', 'CI Visitor', 'visitor@example.com', '+2348000000000',
   'A valid anonymous enquiry for the migration test.', 'email', 'new');
insert into storage.objects (bucket_id, name)
values ('enquiry-attachments', 'ci-attachment.pdf');
select 1 / case when count(*) = 1 then 1 else 0 end from public.projects;
select 1 / case when count(*) = 1 then 1 else 0 end from public.testimonials;
select 1 / case when count(*) = 0 then 1 else 0 end
  from storage.objects where bucket_id = 'enquiry-attachments';
reset role;
SQL

# Five submissions are allowed per normalized email/hour; the sixth is rejected.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
set role anon;
insert into public.enquiries
  (kind, full_name, email, phone, message, preferred_contact, status)
select 'contact', 'Rate Limit Test', 'rate-limit@example.com', '+2348000000000',
       'A valid rate-limit test enquiry.', 'email', 'new'
from generate_series(1, 5);
reset role;
SQL

if psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL' >/dev/null 2>&1
set role anon;
insert into public.enquiries
  (kind, full_name, email, phone, message, preferred_contact, status)
values
  ('contact', 'Rate Limit Test', 'RATE-LIMIT@example.com', '+2348000000000',
   'A sixth enquiry that must be rejected.', 'email', 'new');
SQL
then
  echo "ERROR: sixth enquiry unexpectedly bypassed the rate limit"
  exit 1
fi

# Anonymous project-image writes must be rejected by the Storage RLS policy.
if psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL' >/dev/null 2>&1
set role anon;
insert into storage.objects (bucket_id, name)
values ('project-images', 'unauthorized/attempt.png');
SQL
then
  echo "ERROR: anonymous project image upload unexpectedly succeeded"
  exit 1
fi

echo "Supabase schema and policy smoke tests passed."

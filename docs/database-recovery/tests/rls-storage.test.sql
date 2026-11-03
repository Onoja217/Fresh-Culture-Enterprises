-- Disposable-database checks for public RLS behavior and Storage configuration.
-- Run as postgres against the local Supabase stack only. All fixtures roll back.

BEGIN;

INSERT INTO public.projects
  (slug, title, category, summary, description, is_published)
VALUES
  ('ci-published-project', 'CI Published Project', 'construction',
   'Published project fixture for RLS tests.', 'Disposable CI fixture.', true),
  ('ci-private-project', 'CI Private Project', 'construction',
   'Unpublished project fixture for RLS tests.', 'Disposable CI fixture.', false);

INSERT INTO public.testimonials
  (author_name, quote, rating, is_published)
VALUES
  ('CI Published', 'Published testimonial fixture for RLS testing.', 5, true),
  ('CI Private', 'Unpublished testimonial fixture for RLS testing.', 5, false);

DO $checks$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.enquiries'::regclass) THEN
    RAISE EXCEPTION 'RLS is not enabled on enquiries';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.projects'::regclass) THEN
    RAISE EXCEPTION 'RLS is not enabled on projects';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.testimonials'::regclass) THEN
    RAISE EXCEPTION 'RLS is not enabled on testimonials';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.site_settings'::regclass) THEN
    RAISE EXCEPTION 'RLS is not enabled on site_settings';
  END IF;

  IF (SELECT prosecdef FROM pg_proc WHERE oid = 'public.is_admin()'::regprocedure) THEN
    RAISE EXCEPTION 'public.is_admin() must use SECURITY INVOKER';
  END IF;
  IF has_function_privilege('anon', 'public.consume_enquiry_ip_rate_limit(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute the service-role IP rate-limit RPC';
  END IF;
  IF has_function_privilege('authenticated', 'public.consume_enquiry_ip_rate_limit(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated users must not execute the service-role IP rate-limit RPC';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.consume_enquiry_ip_rate_limit(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role must execute the IP rate-limit RPC';
  END IF;

  IF has_table_privilege('anon', 'public.enquiries', 'SELECT') THEN
    RAISE EXCEPTION 'anon unexpectedly has table-level SELECT on enquiries';
  END IF;
  IF has_table_privilege('anon', 'public.enquiries', 'INSERT') THEN
    RAISE EXCEPTION 'anon must not bypass Turnstile by inserting enquiries directly';
  END IF;
  IF has_table_privilege('authenticated', 'public.enquiries', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated users must not bypass the verified enquiry endpoint';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.enquiries', 'INSERT') THEN
    RAISE EXCEPTION 'service_role cannot submit enquiries from the verified server endpoint';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'enquiry-attachments'
      AND public = false
      AND file_size_limit = 10485760
  ) THEN
    RAISE EXCEPTION 'Private enquiry-attachments bucket configuration is incorrect';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'project-images'
      AND public = true
      AND file_size_limit = 5242880
  ) THEN
    RAISE EXCEPTION 'Public project-images bucket configuration is incorrect';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'public_upload_enquiry_attachment'
  ) THEN
    RAISE EXCEPTION 'Direct anonymous enquiry attachment upload policy must not exist';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'staff_read_enquiry_attachments'
  ) THEN
    RAISE EXCEPTION 'Staff-only attachment read policy is missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'staff_insert_project_images'
  ) THEN
    RAISE EXCEPTION 'Admin-only project image upload policy is missing';
  END IF;
END;
$checks$;

SET LOCAL ROLE anon;

DO $public_access$
DECLARE
  visible_count integer;
BEGIN
  SELECT count(*) INTO visible_count
  FROM public.projects WHERE slug LIKE 'ci-%';
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'anon should see exactly one published project, saw %', visible_count;
  END IF;

  SELECT count(*) INTO visible_count
  FROM public.testimonials WHERE author_name LIKE 'CI %';
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'anon should see exactly one published testimonial, saw %', visible_count;
  END IF;

  SELECT count(*) INTO visible_count FROM public.site_settings;
  IF visible_count < 1 THEN
    RAISE EXCEPTION 'anon should be able to read public site settings';
  END IF;
  BEGIN
    INSERT INTO public.enquiries
      (kind, full_name, email, phone, message, preferred_contact)
    VALUES
      ('contact', 'CI Public Submit', 'ci-public-submit@example.test',
       '+2348000000000', 'This direct public insert must be denied.', 'email');
    RAISE EXCEPTION 'Anonymous user unexpectedly inserted an enquiry directly';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END;
$public_access$;

DO $anonymous_storage$
BEGIN
  BEGIN
    INSERT INTO storage.objects (bucket_id, name, metadata)
    VALUES ('enquiry-attachments', 'ci-anon-upload.pdf',
            '{"mimetype":"application/pdf","size":12}'::jsonb);
    RAISE EXCEPTION 'Anonymous user unexpectedly uploaded a private enquiry attachment';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END;
$anonymous_storage$;

-- Only the verified server endpoint's service role can create an enquiry.
RESET ROLE;
SET LOCAL ROLE service_role;
INSERT INTO public.enquiries
  (kind, full_name, email, phone, message, preferred_contact)
VALUES
  ('contact', 'CI Server Submit', 'ci-server-submit@example.test',
   '+2348000000000', 'Server-side insert regression fixture.', 'email');

RESET ROLE;

ROLLBACK;

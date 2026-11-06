-- Authenticated authorization regression tests for the disposable Supabase stack.
-- Runs as postgres, creates synthetic Auth identities, switches to anon/authenticated,
-- and rolls back every fixture. Never run against the hosted production project.

BEGIN;

\set ON_ERROR_STOP on

DO $fixtures$
BEGIN
  INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  VALUES
    ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
     'ci-admin@example.test', '', pg_catalog.now()),
    ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
     'ci-member@example.test', '', pg_catalog.now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.admin_users (user_id)
  VALUES ('10000000-0000-4000-8000-000000000001')
  ON CONFLICT (user_id) DO NOTHING;

  -- Seed a private attachment as the test owner; anonymous clients cannot upload.
  INSERT INTO storage.objects (bucket_id, name, metadata)
  VALUES
    ('enquiry-attachments', 'ci-private-attachment.pdf',
     '{"mimetype":"application/pdf","size":12}'::jsonb);

  -- Seed the enquiry as the database owner; public clients must use the Pages Function.
  INSERT INTO public.enquiries
    (kind, full_name, email, phone, message, preferred_contact)
  VALUES
    ('contact', 'RLS Visitor', 'rls-visitor@example.test', '+2348000000000',
     'Authorization fixture enquiry for policy tests.', 'email');
END;
$fixtures$;

-- Anonymous users cannot bypass Turnstile by inserting directly through PostgREST.
SET LOCAL ROLE anon;
DO $anon_insert$
BEGIN
  BEGIN
    INSERT INTO public.enquiries
      (kind, full_name, email, phone, message, preferred_contact)
    VALUES
      ('contact', 'RLS Direct Insert', 'rls-direct@example.test', '+2348000000000',
       'This direct anonymous insert must be denied.', 'email');
    RAISE EXCEPTION 'Anonymous user unexpectedly inserted an enquiry directly';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END;
$anon_insert$;

-- An authenticated user without an admin allowlist row must not see unpublished
-- content, private enquiries, or private attachment objects, and cannot mutate data.
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true
);
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true
);

DO $non_admin$
DECLARE
  visible_count integer;
  changed_count integer;
BEGIN
  IF public.is_admin() THEN
    RAISE EXCEPTION 'Non-admin identity was incorrectly recognized as admin';
  END IF;

  SELECT count(*) INTO visible_count FROM public.projects;
  IF visible_count <> 0 THEN
    RAISE EXCEPTION 'Non-admin unexpectedly read unpublished projects';
  END IF;

  SELECT count(*) INTO visible_count FROM public.testimonials;
  IF visible_count <> 0 THEN
    RAISE EXCEPTION 'Non-admin unexpectedly read unpublished testimonials';
  END IF;

  SELECT count(*) INTO visible_count FROM public.enquiries;
  IF visible_count <> 0 THEN
    RAISE EXCEPTION 'Non-admin unexpectedly read private enquiries';
  END IF;

  SELECT count(*) INTO visible_count
  FROM storage.objects
  WHERE bucket_id = 'enquiry-attachments'
    AND name = 'ci-private-attachment.pdf';
  IF visible_count <> 0 THEN
    RAISE EXCEPTION 'Non-admin unexpectedly read a private attachment object';
  END IF;

  BEGIN
    INSERT INTO public.enquiries
      (kind, full_name, email, phone, message, preferred_contact)
    VALUES
      ('contact', 'Non-admin', 'rls-nonadmin@example.test', '+2348000000000',
       'This direct authenticated insert must be denied.', 'email');
    RAISE EXCEPTION 'Non-admin unexpectedly inserted an enquiry directly';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.projects
      (slug, title, category, summary, description, is_published)
    VALUES
      ('ci-nonadmin-project', 'Non-admin project', 'construction',
       'This insert must be denied by RLS.', 'Disposable authorization fixture.', false);
    RAISE EXCEPTION 'Non-admin unexpectedly inserted a project';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.testimonials (author_name, quote, rating, is_published)
    VALUES ('Non-admin', 'This testimonial insert must be denied by RLS.', 5, false);
    RAISE EXCEPTION 'Non-admin unexpectedly inserted a testimonial';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.site_settings (key, value)
    VALUES ('address', 'Unauthorized address');
    RAISE EXCEPTION 'Non-admin unexpectedly inserted a site setting';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, metadata)
    VALUES ('project-images', 'ci-nonadmin/image.jpg',
            '{"mimetype":"image/jpeg","size":12}'::jsonb);
    RAISE EXCEPTION 'Non-admin unexpectedly uploaded a project image';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, metadata)
    VALUES ('enquiry-attachments', 'ci-nonadmin-attachment.pdf',
            '{"mimetype":"application/pdf","size":12}'::jsonb);
    RAISE EXCEPTION 'Non-admin unexpectedly uploaded a private attachment';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE public.enquiries SET status = 'closed'
  WHERE email = 'rls-visitor@example.test';
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count <> 0 THEN
    RAISE EXCEPTION 'Non-admin unexpectedly updated an enquiry';
  END IF;
END;
$non_admin$;

-- The allowlisted identity can administer all app records and read private
-- attachments. The admin role is established only by the admin_users row.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true
);
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true
);

DO $admin$
DECLARE
  visible_count integer;
  changed_count integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Allowlisted identity was not recognized as admin';
  END IF;

  SELECT count(*) INTO visible_count FROM public.enquiries;
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'Admin should read the one private enquiry, saw %', visible_count;
  END IF;

  SELECT count(*) INTO visible_count
  FROM storage.objects
  WHERE bucket_id = 'enquiry-attachments'
    AND name = 'ci-private-attachment.pdf';
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'Admin should read the private attachment object, saw %', visible_count;
  END IF;

  INSERT INTO public.projects
    (slug, title, category, summary, description, is_published)
  VALUES
    ('ci-admin-project', 'Admin project', 'construction',
     'Admin project fixture.', 'Disposable authorization fixture.', false);

  INSERT INTO public.testimonials (author_name, quote, rating, is_published)
  VALUES ('Admin fixture', 'Admin testimonial fixture for authorization tests.', 5, false);

  INSERT INTO public.site_settings (key, value)
  VALUES ('address', 'CI admin address')
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

  INSERT INTO storage.objects (bucket_id, name, metadata)
  VALUES ('project-images', 'ci-admin/image.jpg',
          '{"mimetype":"image/jpeg","size":12}'::jsonb);

  UPDATE public.enquiries SET status = 'in_progress'
  WHERE email = 'rls-visitor@example.test';
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count <> 1 THEN
    RAISE EXCEPTION 'Admin could not update enquiry status';
  END IF;

  UPDATE public.projects SET is_published = true
  WHERE slug = 'ci-admin-project';
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count <> 1 THEN
    RAISE EXCEPTION 'Admin could not update a project';
  END IF;

  DELETE FROM public.projects WHERE slug = 'ci-admin-project';
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count <> 1 THEN
    RAISE EXCEPTION 'Admin could not delete a project';
  END IF;
END;
$admin$;

ROLLBACK;

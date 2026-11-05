/*
  Fresh Culture Enterprises — forward schema recovery review draft.
  This is a review artifact, not an applied migration.

  Scope:
  - Restore the four application tables missing from the live database.
  - Restore the two application storage buckets and least-privilege policies.
  - Preserve public.admin_users and its six recorded admin-access migrations.
  - Do not seed projects, testimonials, enquiries, or administrator accounts.

  Before production use:
  - Generate the actual migration filename with the Supabase CLI.
  - Validate against a disposable local Supabase stack or explicitly approved
    test database.
  - Review the final SQL and approve production application separately.
*/

-- admin_users and its six existing migration records are deliberately untouched.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users AS admin
    WHERE admin.user_id = (SELECT auth.uid())
  );
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Enquiries
CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('quote', 'contact')),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (
    char_length(btrim(email)) BETWEEN 5 AND 254
    AND email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  phone text NOT NULL CHECK (
    char_length(btrim(phone)) BETWEEN 6 AND 30
    AND phone ~ '^[0-9+()[:space:]-]+$'
  ),
  service_slug text CHECK (
    service_slug IS NULL OR service_slug IN (
      'construction-renovation', 'procurement', 'cleaning',
      'facility-maintenance', 'repairs-maintenance'
    )
  ),
  location text CHECK (
    location IS NULL OR char_length(btrim(location)) BETWEEN 2 AND 200
  ),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 3000),
  preferred_contact text NOT NULL CHECK (preferred_contact IN ('phone', 'email', 'whatsapp')),
  attachment_path text CHECK (attachment_path IS NULL OR char_length(attachment_path) <= 300),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'in_progress', 'quoted', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'contact' OR (service_slug IS NOT NULL AND location IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS enquiries_created_at_idx
  ON public.enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS enquiries_email_normalized_created_idx
  ON public.enquiries (lower(btrim(email)), created_at DESC);

ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.enquiries FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.enquiries TO service_role;
GRANT SELECT, DELETE ON TABLE public.enquiries TO authenticated;
GRANT UPDATE (status) ON TABLE public.enquiries TO authenticated;

DROP POLICY IF EXISTS public_submit_enquiry ON public.enquiries;
DROP POLICY IF EXISTS public_insert_enquiries ON public.enquiries;

DROP POLICY IF EXISTS staff_read_enquiries ON public.enquiries;
CREATE POLICY staff_read_enquiries ON public.enquiries
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_update_enquiry_status ON public.enquiries;
CREATE POLICY staff_update_enquiry_status ON public.enquiries
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_enquiries ON public.enquiries;
CREATE POLICY staff_delete_enquiries ON public.enquiries
  FOR DELETE TO authenticated USING (public.is_admin());

-- The trigger needs to inspect rows hidden from anon by RLS. Keep its narrow
-- SECURITY DEFINER function in a non-exposed schema and revoke direct execution.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.enforce_enquiry_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  normalized_email text := pg_catalog.lower(pg_catalog.btrim(NEW.email));
  request_time timestamptz;
BEGIN
  -- Serialize same-email submissions so concurrent requests cannot race.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(normalized_email, 0)
  );

  -- Never trust a client-supplied timestamp. Assign it after acquiring the
  -- per-email lock so the event time reflects when this request is processed.
  request_time := pg_catalog.clock_timestamp();
  NEW.created_at := request_time;

  IF (
    SELECT pg_catalog.count(*)
    FROM public.enquiries AS existing
    WHERE pg_catalog.lower(pg_catalog.btrim(existing.email)) = normalized_email
      AND existing.created_at > request_time - interval '1 hour'
  ) >= 5 THEN
    RAISE EXCEPTION
      'Too many enquiries from this email address. Please try again later.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_enquiry_rate_limit()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enquiries_rate_limit ON public.enquiries;
CREATE TRIGGER enquiries_rate_limit
  BEFORE INSERT ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION private.enforce_enquiry_rate_limit();

-- IP-level request limiting for the same-origin Cloudflare Pages Function.
-- Only the service role can call the public RPC; raw IP addresses are never stored.
CREATE TABLE IF NOT EXISTS private.enquiry_ip_rate_limits (
  ip_hash text PRIMARY KEY CHECK (char_length(ip_hash) = 64 AND ip_hash ~ '^[0-9a-f]{64}
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS enquiry_ip_rate_limits_updated_at_idx
  ON private.enquiry_ip_rate_limits (updated_at);

REVOKE ALL ON TABLE private.enquiry_ip_rate_limits
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_enquiry_ip_rate_limit(p_ip_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  IF p_ip_hash IS NULL OR char_length(p_ip_hash) <> 64 OR p_ip_hash !~ '^[0-9a-f]{64}
    RAISE EXCEPTION 'Invalid rate-limit key' USING ERRCODE = '22023';
  END IF;

  DELETE FROM private.enquiry_ip_rate_limits
  WHERE updated_at < v_now - interval '48 hours';

  INSERT INTO private.enquiry_ip_rate_limits
    (ip_hash, window_started_at, request_count, updated_at)
  VALUES
    (p_ip_hash, v_now, 1, v_now)
  ON CONFLICT (ip_hash) DO UPDATE
  SET
    request_count = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN 1
      ELSE private.enquiry_ip_rate_limits.request_count + 1
    END,
    window_started_at = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN v_now
      ELSE private.enquiry_ip_rate_limits.window_started_at
    END,
    updated_at = v_now
  RETURNING request_count INTO current_count;

  RETURN current_count <= 20;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_enquiry_ip_rate_limit(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_enquiry_ip_rate_limit(text) TO service_role;

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120
  ),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (
    category IN ('construction', 'renovation', 'cleaning', 'maintenance', 'procurement')
  ),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  completed_on date,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 10 AND 300),
  description text NOT NULL CHECK (char_length(description) <= 5000),
  cover_image_url text,
  gallery_image_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_published_sort_idx
  ON public.projects (is_published, sort_order);
CREATE INDEX IF NOT EXISTS projects_created_at_idx
  ON public.projects (created_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.projects FROM anon, authenticated;
GRANT SELECT ON TABLE public.projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.projects TO authenticated;

DROP POLICY IF EXISTS public_read_published_projects ON public.projects;
CREATE POLICY public_read_published_projects ON public.projects
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_projects ON public.projects;
CREATE POLICY staff_read_all_projects ON public.projects
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_projects ON public.projects;
CREATE POLICY staff_insert_projects ON public.projects
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_projects ON public.projects;
CREATE POLICY staff_update_projects ON public.projects
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_projects ON public.projects;
CREATE POLICY staff_delete_projects ON public.projects
  FOR DELETE TO authenticated USING (public.is_admin());

-- Testimonials
CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 120),
  author_role text CHECK (author_role IS NULL OR char_length(author_role) <= 120),
  company text CHECK (company IS NULL OR char_length(company) <= 160),
  quote text NOT NULL CHECK (char_length(quote) BETWEEN 20 AND 1000),
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS testimonials_published_sort_idx
  ON public.testimonials (is_published, sort_order);
CREATE INDEX IF NOT EXISTS testimonials_created_at_idx
  ON public.testimonials (created_at DESC);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.testimonials FROM anon, authenticated;
GRANT SELECT ON TABLE public.testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.testimonials TO authenticated;

DROP POLICY IF EXISTS public_read_published_testimonials ON public.testimonials;
CREATE POLICY public_read_published_testimonials ON public.testimonials
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_testimonials ON public.testimonials;
CREATE POLICY staff_read_all_testimonials ON public.testimonials
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_testimonials ON public.testimonials;
CREATE POLICY staff_insert_testimonials ON public.testimonials
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_testimonials ON public.testimonials;
CREATE POLICY staff_update_testimonials ON public.testimonials
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_testimonials ON public.testimonials;
CREATE POLICY staff_delete_testimonials ON public.testimonials
  FOR DELETE TO authenticated USING (public.is_admin());

-- Company settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY CHECK (
    key IN (
      'company_name', 'address', 'phone', 'email', 'whatsapp',
      'facebook', 'instagram', 'linkedin', 'map_url'
    )
  ),
  value text NOT NULL DEFAULT '' CHECK (char_length(value) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_settings TO authenticated;

-- The company name is known. Other contact/social values remain blank until supplied.
INSERT INTO public.site_settings (key, value)
VALUES
  ('company_name', 'Fresh Culture Enterprises'),
  ('address', ''), ('phone', ''), ('email', ''), ('whatsapp', ''),
  ('facebook', ''), ('instagram', ''), ('linkedin', ''), ('map_url', '')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS public_read_site_settings ON public.site_settings;
CREATE POLICY public_read_site_settings ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS staff_insert_site_settings ON public.site_settings;
CREATE POLICY staff_insert_site_settings ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_site_settings ON public.site_settings;
CREATE POLICY staff_update_site_settings ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage: private enquiry attachments (10 MiB, image/PDF allowlist).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-attachments', 'enquiry-attachments', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Direct client uploads are disabled; the verified Pages Function uses service_role.
DROP POLICY IF EXISTS public_upload_enquiry_attachment ON storage.objects;

DROP POLICY IF EXISTS staff_read_enquiry_attachments ON storage.objects;
CREATE POLICY staff_read_enquiry_attachments ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'enquiry-attachments' AND public.is_admin());

-- Storage: public project image delivery, admin-only upload. No public listing.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-images', 'project-images', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS staff_insert_project_images ON storage.objects;
CREATE POLICY staff_insert_project_images ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-images' AND public.is_admin());

-- The current UI uses upsert=false and does not delete Storage objects.
-- No UPDATE or DELETE policy is granted for project-images.
),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS enquiry_ip_rate_limits_updated_at_idx
  ON private.enquiry_ip_rate_limits (updated_at);

REVOKE ALL ON TABLE private.enquiry_ip_rate_limits
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_enquiry_ip_rate_limit(p_ip_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  IF p_ip_hash IS NULL OR char_length(p_ip_hash) <> 64 OR p_ip_hash !~ '^[0-9a-f]{64}' THEN
    RAISE EXCEPTION 'Invalid rate-limit key' USING ERRCODE = '22023';
  END IF;

  DELETE FROM private.enquiry_ip_rate_limits
  WHERE updated_at < v_now - interval '48 hours';

  INSERT INTO private.enquiry_ip_rate_limits
    (ip_hash, window_started_at, request_count, updated_at)
  VALUES
    (p_ip_hash, v_now, 1, v_now)
  ON CONFLICT (ip_hash) DO UPDATE
  SET
    request_count = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN 1
      ELSE private.enquiry_ip_rate_limits.request_count + 1
    END,
    window_started_at = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN v_now
      ELSE private.enquiry_ip_rate_limits.window_started_at
    END,
    updated_at = v_now
  RETURNING request_count INTO current_count;

  RETURN current_count <= 20;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_enquiry_ip_rate_limit(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_enquiry_ip_rate_limit(text) TO service_role;

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120
  ),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (
    category IN ('construction', 'renovation', 'cleaning', 'maintenance', 'procurement')
  ),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  completed_on date,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 10 AND 300),
  description text NOT NULL CHECK (char_length(description) <= 5000),
  cover_image_url text,
  gallery_image_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_published_sort_idx
  ON public.projects (is_published, sort_order);
CREATE INDEX IF NOT EXISTS projects_created_at_idx
  ON public.projects (created_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.projects FROM anon, authenticated;
GRANT SELECT ON TABLE public.projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.projects TO authenticated;

DROP POLICY IF EXISTS public_read_published_projects ON public.projects;
CREATE POLICY public_read_published_projects ON public.projects
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_projects ON public.projects;
CREATE POLICY staff_read_all_projects ON public.projects
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_projects ON public.projects;
CREATE POLICY staff_insert_projects ON public.projects
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_projects ON public.projects;
CREATE POLICY staff_update_projects ON public.projects
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_projects ON public.projects;
CREATE POLICY staff_delete_projects ON public.projects
  FOR DELETE TO authenticated USING (public.is_admin());

-- Testimonials
CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 120),
  author_role text CHECK (author_role IS NULL OR char_length(author_role) <= 120),
  company text CHECK (company IS NULL OR char_length(company) <= 160),
  quote text NOT NULL CHECK (char_length(quote) BETWEEN 20 AND 1000),
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS testimonials_published_sort_idx
  ON public.testimonials (is_published, sort_order);
CREATE INDEX IF NOT EXISTS testimonials_created_at_idx
  ON public.testimonials (created_at DESC);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.testimonials FROM anon, authenticated;
GRANT SELECT ON TABLE public.testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.testimonials TO authenticated;

DROP POLICY IF EXISTS public_read_published_testimonials ON public.testimonials;
CREATE POLICY public_read_published_testimonials ON public.testimonials
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_testimonials ON public.testimonials;
CREATE POLICY staff_read_all_testimonials ON public.testimonials
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_testimonials ON public.testimonials;
CREATE POLICY staff_insert_testimonials ON public.testimonials
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_testimonials ON public.testimonials;
CREATE POLICY staff_update_testimonials ON public.testimonials
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_testimonials ON public.testimonials;
CREATE POLICY staff_delete_testimonials ON public.testimonials
  FOR DELETE TO authenticated USING (public.is_admin());

-- Company settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY CHECK (
    key IN (
      'company_name', 'address', 'phone', 'email', 'whatsapp',
      'facebook', 'instagram', 'linkedin', 'map_url'
    )
  ),
  value text NOT NULL DEFAULT '' CHECK (char_length(value) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_settings TO authenticated;

-- The company name is known. Other contact/social values remain blank until supplied.
INSERT INTO public.site_settings (key, value)
VALUES
  ('company_name', 'Fresh Culture Enterprises'),
  ('address', ''), ('phone', ''), ('email', ''), ('whatsapp', ''),
  ('facebook', ''), ('instagram', ''), ('linkedin', ''), ('map_url', '')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS public_read_site_settings ON public.site_settings;
CREATE POLICY public_read_site_settings ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS staff_insert_site_settings ON public.site_settings;
CREATE POLICY staff_insert_site_settings ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_site_settings ON public.site_settings;
CREATE POLICY staff_update_site_settings ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage: private enquiry attachments (10 MiB, image/PDF allowlist).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-attachments', 'enquiry-attachments', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Direct client uploads are disabled; the verified Pages Function uses service_role.
DROP POLICY IF EXISTS public_upload_enquiry_attachment ON storage.objects;

DROP POLICY IF EXISTS staff_read_enquiry_attachments ON storage.objects;
CREATE POLICY staff_read_enquiry_attachments ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'enquiry-attachments' AND public.is_admin());

-- Storage: public project image delivery, admin-only upload. No public listing.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-images', 'project-images', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS staff_insert_project_images ON storage.objects;
CREATE POLICY staff_insert_project_images ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-images' AND public.is_admin());

-- The current UI uses upsert=false and does not delete Storage objects.
-- No UPDATE or DELETE policy is granted for project-images.
 THEN
    RAISE EXCEPTION 'Invalid rate-limit key' USING ERRCODE = '22023';
  END IF;

  DELETE FROM private.enquiry_ip_rate_limits
  WHERE updated_at < v_now - interval '48 hours';

  INSERT INTO private.enquiry_ip_rate_limits
    (ip_hash, window_started_at, request_count, updated_at)
  VALUES
    (p_ip_hash, v_now, 1, v_now)
  ON CONFLICT (ip_hash) DO UPDATE
  SET
    request_count = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN 1
      ELSE private.enquiry_ip_rate_limits.request_count + 1
    END,
    window_started_at = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN v_now
      ELSE private.enquiry_ip_rate_limits.window_started_at
    END,
    updated_at = v_now
  RETURNING request_count INTO current_count;

  RETURN current_count <= 20;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_enquiry_ip_rate_limit(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_enquiry_ip_rate_limit(text) TO service_role;

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120
  ),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (
    category IN ('construction', 'renovation', 'cleaning', 'maintenance', 'procurement')
  ),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  completed_on date,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 10 AND 300),
  description text NOT NULL CHECK (char_length(description) <= 5000),
  cover_image_url text,
  gallery_image_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_published_sort_idx
  ON public.projects (is_published, sort_order);
CREATE INDEX IF NOT EXISTS projects_created_at_idx
  ON public.projects (created_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.projects FROM anon, authenticated;
GRANT SELECT ON TABLE public.projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.projects TO authenticated;

DROP POLICY IF EXISTS public_read_published_projects ON public.projects;
CREATE POLICY public_read_published_projects ON public.projects
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_projects ON public.projects;
CREATE POLICY staff_read_all_projects ON public.projects
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_projects ON public.projects;
CREATE POLICY staff_insert_projects ON public.projects
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_projects ON public.projects;
CREATE POLICY staff_update_projects ON public.projects
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_projects ON public.projects;
CREATE POLICY staff_delete_projects ON public.projects
  FOR DELETE TO authenticated USING (public.is_admin());

-- Testimonials
CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 120),
  author_role text CHECK (author_role IS NULL OR char_length(author_role) <= 120),
  company text CHECK (company IS NULL OR char_length(company) <= 160),
  quote text NOT NULL CHECK (char_length(quote) BETWEEN 20 AND 1000),
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS testimonials_published_sort_idx
  ON public.testimonials (is_published, sort_order);
CREATE INDEX IF NOT EXISTS testimonials_created_at_idx
  ON public.testimonials (created_at DESC);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.testimonials FROM anon, authenticated;
GRANT SELECT ON TABLE public.testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.testimonials TO authenticated;

DROP POLICY IF EXISTS public_read_published_testimonials ON public.testimonials;
CREATE POLICY public_read_published_testimonials ON public.testimonials
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_testimonials ON public.testimonials;
CREATE POLICY staff_read_all_testimonials ON public.testimonials
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_testimonials ON public.testimonials;
CREATE POLICY staff_insert_testimonials ON public.testimonials
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_testimonials ON public.testimonials;
CREATE POLICY staff_update_testimonials ON public.testimonials
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_testimonials ON public.testimonials;
CREATE POLICY staff_delete_testimonials ON public.testimonials
  FOR DELETE TO authenticated USING (public.is_admin());

-- Company settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY CHECK (
    key IN (
      'company_name', 'address', 'phone', 'email', 'whatsapp',
      'facebook', 'instagram', 'linkedin', 'map_url'
    )
  ),
  value text NOT NULL DEFAULT '' CHECK (char_length(value) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_settings TO authenticated;

-- The company name is known. Other contact/social values remain blank until supplied.
INSERT INTO public.site_settings (key, value)
VALUES
  ('company_name', 'Fresh Culture Enterprises'),
  ('address', ''), ('phone', ''), ('email', ''), ('whatsapp', ''),
  ('facebook', ''), ('instagram', ''), ('linkedin', ''), ('map_url', '')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS public_read_site_settings ON public.site_settings;
CREATE POLICY public_read_site_settings ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS staff_insert_site_settings ON public.site_settings;
CREATE POLICY staff_insert_site_settings ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_site_settings ON public.site_settings;
CREATE POLICY staff_update_site_settings ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage: private enquiry attachments (10 MiB, image/PDF allowlist).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-attachments', 'enquiry-attachments', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Direct client uploads are disabled; the verified Pages Function uses service_role.
DROP POLICY IF EXISTS public_upload_enquiry_attachment ON storage.objects;

DROP POLICY IF EXISTS staff_read_enquiry_attachments ON storage.objects;
CREATE POLICY staff_read_enquiry_attachments ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'enquiry-attachments' AND public.is_admin());

-- Storage: public project image delivery, admin-only upload. No public listing.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-images', 'project-images', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS staff_insert_project_images ON storage.objects;
CREATE POLICY staff_insert_project_images ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-images' AND public.is_admin());

-- The current UI uses upsert=false and does not delete Storage objects.
-- No UPDATE or DELETE policy is granted for project-images.
),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS enquiry_ip_rate_limits_updated_at_idx
  ON private.enquiry_ip_rate_limits (updated_at);

REVOKE ALL ON TABLE private.enquiry_ip_rate_limits
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_enquiry_ip_rate_limit(p_ip_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  IF p_ip_hash IS NULL OR char_length(p_ip_hash) <> 64 OR p_ip_hash !~ '^[0-9a-f]{64}' THEN
    RAISE EXCEPTION 'Invalid rate-limit key' USING ERRCODE = '22023';
  END IF;

  DELETE FROM private.enquiry_ip_rate_limits
  WHERE updated_at < v_now - interval '48 hours';

  INSERT INTO private.enquiry_ip_rate_limits
    (ip_hash, window_started_at, request_count, updated_at)
  VALUES
    (p_ip_hash, v_now, 1, v_now)
  ON CONFLICT (ip_hash) DO UPDATE
  SET
    request_count = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN 1
      ELSE private.enquiry_ip_rate_limits.request_count + 1
    END,
    window_started_at = CASE
      WHEN private.enquiry_ip_rate_limits.window_started_at <= v_now - interval '1 hour'
        THEN v_now
      ELSE private.enquiry_ip_rate_limits.window_started_at
    END,
    updated_at = v_now
  RETURNING request_count INTO current_count;

  RETURN current_count <= 20;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_enquiry_ip_rate_limit(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_enquiry_ip_rate_limit(text) TO service_role;

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120
  ),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (
    category IN ('construction', 'renovation', 'cleaning', 'maintenance', 'procurement')
  ),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  completed_on date,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 10 AND 300),
  description text NOT NULL CHECK (char_length(description) <= 5000),
  cover_image_url text,
  gallery_image_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_published_sort_idx
  ON public.projects (is_published, sort_order);
CREATE INDEX IF NOT EXISTS projects_created_at_idx
  ON public.projects (created_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.projects FROM anon, authenticated;
GRANT SELECT ON TABLE public.projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.projects TO authenticated;

DROP POLICY IF EXISTS public_read_published_projects ON public.projects;
CREATE POLICY public_read_published_projects ON public.projects
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_projects ON public.projects;
CREATE POLICY staff_read_all_projects ON public.projects
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_projects ON public.projects;
CREATE POLICY staff_insert_projects ON public.projects
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_projects ON public.projects;
CREATE POLICY staff_update_projects ON public.projects
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_projects ON public.projects;
CREATE POLICY staff_delete_projects ON public.projects
  FOR DELETE TO authenticated USING (public.is_admin());

-- Testimonials
CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 120),
  author_role text CHECK (author_role IS NULL OR char_length(author_role) <= 120),
  company text CHECK (company IS NULL OR char_length(company) <= 160),
  quote text NOT NULL CHECK (char_length(quote) BETWEEN 20 AND 1000),
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN -1000 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS testimonials_published_sort_idx
  ON public.testimonials (is_published, sort_order);
CREATE INDEX IF NOT EXISTS testimonials_created_at_idx
  ON public.testimonials (created_at DESC);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.testimonials FROM anon, authenticated;
GRANT SELECT ON TABLE public.testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.testimonials TO authenticated;

DROP POLICY IF EXISTS public_read_published_testimonials ON public.testimonials;
CREATE POLICY public_read_published_testimonials ON public.testimonials
  FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS staff_read_all_testimonials ON public.testimonials;
CREATE POLICY staff_read_all_testimonials ON public.testimonials
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS staff_insert_testimonials ON public.testimonials;
CREATE POLICY staff_insert_testimonials ON public.testimonials
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_testimonials ON public.testimonials;
CREATE POLICY staff_update_testimonials ON public.testimonials
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_delete_testimonials ON public.testimonials;
CREATE POLICY staff_delete_testimonials ON public.testimonials
  FOR DELETE TO authenticated USING (public.is_admin());

-- Company settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY CHECK (
    key IN (
      'company_name', 'address', 'phone', 'email', 'whatsapp',
      'facebook', 'instagram', 'linkedin', 'map_url'
    )
  ),
  value text NOT NULL DEFAULT '' CHECK (char_length(value) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_settings TO authenticated;

-- The company name is known. Other contact/social values remain blank until supplied.
INSERT INTO public.site_settings (key, value)
VALUES
  ('company_name', 'Fresh Culture Enterprises'),
  ('address', ''), ('phone', ''), ('email', ''), ('whatsapp', ''),
  ('facebook', ''), ('instagram', ''), ('linkedin', ''), ('map_url', '')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS public_read_site_settings ON public.site_settings;
CREATE POLICY public_read_site_settings ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS staff_insert_site_settings ON public.site_settings;
CREATE POLICY staff_insert_site_settings ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS staff_update_site_settings ON public.site_settings;
CREATE POLICY staff_update_site_settings ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage: private enquiry attachments (10 MiB, image/PDF allowlist).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-attachments', 'enquiry-attachments', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Direct client uploads are disabled; the verified Pages Function uses service_role.
DROP POLICY IF EXISTS public_upload_enquiry_attachment ON storage.objects;

DROP POLICY IF EXISTS staff_read_enquiry_attachments ON storage.objects;
CREATE POLICY staff_read_enquiry_attachments ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'enquiry-attachments' AND public.is_admin());

-- Storage: public project image delivery, admin-only upload. No public listing.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-images', 'project-images', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS staff_insert_project_images ON storage.objects;
CREATE POLICY staff_insert_project_images ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-images' AND public.is_admin());

-- The current UI uses upsert=false and does not delete Storage objects.
-- No UPDATE or DELETE policy is granted for project-images.

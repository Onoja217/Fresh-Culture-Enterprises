/*
# Portfolio, testimonials and company settings

1. New Tables
- `projects`: portfolio entries with title, category, location, completion date, description, cover image and extra gallery images. Only published entries appear on the website.
- `testimonials`: verified customer feedback with author name, role, company, quote and rating. Only published entries appear on the website.
- `site_settings`: key and value pairs for company contact details (address, phone, email, WhatsApp, social links). Empty values are hidden on the website.

2. Storage
- New public bucket `project-images` (images only, 5 MB per file) for portfolio photos. Anyone can view them, only staff can upload, replace or delete.

3. Security
- RLS enabled on all tables.
- Visitors can read published projects, published testimonials and site settings. They cannot change anything.
- Staff (is_admin) can read all rows, including unpublished ones, and create, update or delete them.

4. Seed data
- Site settings start with empty values so no unsupplied contact details are published.
- No projects or testimonials are created, so no fabricated work or customer feedback is shown.
*/

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (category IN ('construction', 'renovation', 'cleaning', 'maintenance', 'procurement')),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  completed_on date,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 10 AND 300),
  description text NOT NULL CHECK (char_length(description) <= 5000),
  cover_image_url text,
  gallery_image_urls text[] NOT NULL DEFAULT '{}',
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_published_sort_idx ON projects (is_published, sort_order);

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON projects TO authenticated;

DROP POLICY IF EXISTS "public_read_published_projects" ON projects;
CREATE POLICY "public_read_published_projects" ON projects FOR SELECT
  TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS "staff_read_all_projects" ON projects;
CREATE POLICY "staff_read_all_projects" ON projects FOR SELECT
  TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "staff_insert_projects" ON projects;
CREATE POLICY "staff_insert_projects" ON projects FOR INSERT
  TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_update_projects" ON projects;
CREATE POLICY "staff_update_projects" ON projects FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_delete_projects" ON projects;
CREATE POLICY "staff_delete_projects" ON projects FOR DELETE
  TO authenticated USING (public.is_admin());

CREATE TABLE IF NOT EXISTS testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 2 AND 120),
  author_role text CHECK (author_role IS NULL OR char_length(author_role) <= 120),
  company text CHECK (company IS NULL OR char_length(company) <= 160),
  quote text NOT NULL CHECK (char_length(quote) BETWEEN 10 AND 1000),
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS testimonials_published_sort_idx ON testimonials (is_published, sort_order);

ALTER TABLE testimonials ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON testimonials TO authenticated;

DROP POLICY IF EXISTS "public_read_published_testimonials" ON testimonials;
CREATE POLICY "public_read_published_testimonials" ON testimonials FOR SELECT
  TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS "staff_read_all_testimonials" ON testimonials;
CREATE POLICY "staff_read_all_testimonials" ON testimonials FOR SELECT
  TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "staff_insert_testimonials" ON testimonials;
CREATE POLICY "staff_insert_testimonials" ON testimonials FOR INSERT
  TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_update_testimonials" ON testimonials;
CREATE POLICY "staff_update_testimonials" ON testimonials FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_delete_testimonials" ON testimonials;
CREATE POLICY "staff_delete_testimonials" ON testimonials FOR DELETE
  TO authenticated USING (public.is_admin());

CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY CHECK (key IN ('company_name', 'address', 'phone', 'email', 'whatsapp', 'facebook', 'instagram', 'linkedin', 'map_url')),
  value text NOT NULL DEFAULT '' CHECK (char_length(value) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON site_settings TO authenticated;

INSERT INTO site_settings (key, value) VALUES
  ('company_name', 'Fresh Culture Enterprises'),
  ('address', ''),
  ('phone', ''),
  ('email', ''),
  ('whatsapp', ''),
  ('facebook', ''),
  ('instagram', ''),
  ('linkedin', ''),
  ('map_url', '')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "public_read_site_settings" ON site_settings;
CREATE POLICY "public_read_site_settings" ON site_settings FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "staff_insert_site_settings" ON site_settings;
CREATE POLICY "staff_insert_site_settings" ON site_settings FOR INSERT
  TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_update_site_settings" ON site_settings;
CREATE POLICY "staff_update_site_settings" ON site_settings FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-images',
  'project-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "public_read_project_images" ON storage.objects;
CREATE POLICY "public_read_project_images" ON storage.objects FOR SELECT
  TO anon, authenticated USING (bucket_id = 'project-images');

DROP POLICY IF EXISTS "staff_insert_project_images" ON storage.objects;
CREATE POLICY "staff_insert_project_images" ON storage.objects FOR INSERT
  TO authenticated WITH CHECK (bucket_id = 'project-images' AND public.is_admin());

DROP POLICY IF EXISTS "staff_update_project_images" ON storage.objects;
CREATE POLICY "staff_update_project_images" ON storage.objects FOR UPDATE
  TO authenticated USING (bucket_id = 'project-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'project-images' AND public.is_admin());

DROP POLICY IF EXISTS "staff_delete_project_images" ON storage.objects;
CREATE POLICY "staff_delete_project_images" ON storage.objects FOR DELETE
  TO authenticated USING (bucket_id = 'project-images' AND public.is_admin());

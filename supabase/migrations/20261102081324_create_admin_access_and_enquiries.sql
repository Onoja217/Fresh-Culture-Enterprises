/*
# Admin access and customer enquiries

1. New Tables
- `admin_users`: lists the auth accounts allowed to use the staff dashboard. Each row is one user id.
- `enquiries`: quotation requests and contact-form messages from the public website.
  Columns: kind (quote or contact), full name, email, phone, service category, project location,
  message, preferred contact method, optional attachment path, status (new, in_progress, quoted, closed), created time.

2. Functions
- `is_admin()`: returns true when the signed-in user appears in `admin_users`. Used by every staff-only policy.
- `enforce_enquiry_rate_limit()`: rejects a new enquiry when the same email address has sent 5 or more in the last hour (spam protection).

3. Security
- RLS enabled on both tables.
- Anonymous visitors may only INSERT new enquiries with status 'new'. They cannot read any enquiry.
- Only staff (is_admin) can read, update the status of, or delete enquiries.
- Staff can read their own admin_users row so the dashboard can confirm access.
- `is_admin()` is not callable by anonymous visitors.

4. Important notes
- Staff accounts are granted access by inserting their user id into `admin_users`. Public sign-up never grants access.
- Length and format checks live in the table so bad data is rejected even if the website is bypassed.
*/

CREATE TABLE IF NOT EXISTS admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON admin_users TO authenticated;

DROP POLICY IF EXISTS "admin_read_own_row" ON admin_users;
CREATE POLICY "admin_read_own_row" ON admin_users FOR SELECT
  TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE TABLE IF NOT EXISTS enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('quote', 'contact')),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 5 AND 254 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 6 AND 30 AND phone ~ '^[0-9+()\-\s]+$'),
  service_slug text CHECK (service_slug IS NULL OR service_slug IN ('construction-renovation', 'procurement', 'cleaning', 'facility-maintenance', 'repairs-maintenance')),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
  preferred_contact text NOT NULL CHECK (preferred_contact IN ('phone', 'email', 'whatsapp')),
  attachment_path text CHECK (attachment_path IS NULL OR char_length(attachment_path) <= 300),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'quoted', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'contact' OR (service_slug IS NOT NULL AND location IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS enquiries_created_at_idx ON enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS enquiries_email_created_idx ON enquiries (email, created_at DESC);

ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON enquiries TO anon, authenticated;
GRANT SELECT, DELETE ON enquiries TO authenticated;
GRANT UPDATE (status) ON enquiries TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_enquiry_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    SELECT count(*) FROM public.enquiries
    WHERE email = NEW.email AND created_at > now() - interval '1 hour'
  ) >= 5 THEN
    RAISE EXCEPTION 'Too many enquiries from this email address. Please try again later.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_enquiry_rate_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enquiries_rate_limit ON enquiries;
CREATE TRIGGER enquiries_rate_limit
  BEFORE INSERT ON enquiries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_enquiry_rate_limit();

DROP POLICY IF EXISTS "public_submit_enquiry" ON enquiries;
CREATE POLICY "public_submit_enquiry" ON enquiries FOR INSERT
  TO anon, authenticated WITH CHECK (status = 'new');

DROP POLICY IF EXISTS "staff_read_enquiries" ON enquiries;
CREATE POLICY "staff_read_enquiries" ON enquiries FOR SELECT
  TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "staff_update_enquiries" ON enquiries;
CREATE POLICY "staff_update_enquiries" ON enquiries FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_delete_enquiries" ON enquiries;
CREATE POLICY "staff_delete_enquiries" ON enquiries FOR DELETE
  TO authenticated USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-attachments',
  'enquiry-attachments',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

DROP POLICY IF EXISTS "public_upload_enquiry_attachment" ON storage.objects;
CREATE POLICY "public_upload_enquiry_attachment" ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'enquiry-attachments' AND position('/' in name) = 0);

DROP POLICY IF EXISTS "staff_read_enquiry_attachments" ON storage.objects;
CREATE POLICY "staff_read_enquiry_attachments" ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'enquiry-attachments' AND public.is_admin());

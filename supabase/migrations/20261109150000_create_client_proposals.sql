-- Client proposals are separate from public website enquiries.
CREATE TABLE IF NOT EXISTS public.client_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL CHECK (char_length(btrim(client_name)) BETWEEN 2 AND 160),
  client_email text NOT NULL CHECK (
    char_length(btrim(client_email)) BETWEEN 5 AND 254
    AND client_email ~* '^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$'
  ),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 180),
  introduction text NOT NULL CHECK (char_length(btrim(introduction)) BETWEEN 10 AND 3000),
  scope text NOT NULL CHECK (char_length(btrim(scope)) BETWEEN 10 AND 10000),
  amount numeric(14,2) CHECK (amount IS NULL OR amount >= 0),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency IN ('NGN','USD','GBP','EUR')),
  additional_notes text CHECK (additional_notes IS NULL OR char_length(additional_notes) <= 5000),
  document_path text NOT NULL CHECK (char_length(document_path) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','failed')),
  resend_count integer NOT NULL DEFAULT 0 CHECK (resend_count >= 0),
  last_sent_at timestamptz,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 500),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS client_proposals_created_at_idx
  ON public.client_proposals (created_at DESC);
ALTER TABLE public.client_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_proposals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.client_proposals TO authenticated;
DROP POLICY IF EXISTS staff_manage_client_proposals ON public.client_proposals;
CREATE POLICY staff_manage_client_proposals ON public.client_proposals
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.client_proposal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES public.client_proposals(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('sent','failed')),
  recipient_email text NOT NULL,
  provider_message_id text,
  error_message text CHECK (error_message IS NULL OR char_length(error_message) <= 500),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS client_proposal_events_proposal_idx
  ON public.client_proposal_events (proposal_id, created_at DESC);
ALTER TABLE public.client_proposal_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_proposal_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.client_proposal_events TO authenticated;
DROP POLICY IF EXISTS staff_read_client_proposal_events ON public.client_proposal_events;
CREATE POLICY staff_read_client_proposal_events ON public.client_proposal_events
  FOR SELECT TO authenticated USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('client-proposals','client-proposals',false,10485760,ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public=false, file_size_limit=10485760, allowed_mime_types=ARRAY['application/pdf'];
DROP POLICY IF EXISTS staff_upload_client_proposals ON storage.objects;
CREATE POLICY staff_upload_client_proposals ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id='client-proposals'
    AND (storage.foldername(name))[1]=(SELECT auth.uid()::text)
    AND public.is_admin()
  );
DROP POLICY IF EXISTS staff_read_client_proposals ON storage.objects;
CREATE POLICY staff_read_client_proposals ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id='client-proposals' AND public.is_admin());
DROP POLICY IF EXISTS staff_delete_client_proposals ON storage.objects;
CREATE POLICY staff_delete_client_proposals ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id='client-proposals'
    AND (storage.foldername(name))[1]=(SELECT auth.uid()::text)
    AND public.is_admin()
  );

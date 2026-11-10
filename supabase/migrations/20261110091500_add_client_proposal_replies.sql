-- Enable two-way client proposal conversations.
-- Existing production schema may already contain these additions from the
-- incident investigation; IF NOT EXISTS / DROP+ADD keeps this migration safe.
ALTER TABLE public.client_proposals
  ADD COLUMN IF NOT EXISTS reply_to_email text;

ALTER TABLE public.client_proposal_events
  ALTER COLUMN created_by DROP NOT NULL,
  DROP CONSTRAINT IF EXISTS client_proposal_events_event_type_check;

ALTER TABLE public.client_proposal_events
  ADD CONSTRAINT client_proposal_events_event_type_check
  CHECK (event_type IN ('sent', 'failed', 'received'));

CREATE TABLE IF NOT EXISTS public.client_proposal_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES public.client_proposals(id) ON DELETE CASCADE,
  provider_email_id text NOT NULL UNIQUE,
  message_id text,
  from_email text NOT NULL CHECK (char_length(from_email) BETWEEN 3 AND 254),
  to_email text NOT NULL CHECK (char_length(to_email) BETWEEN 3 AND 254),
  subject text CHECK (subject IS NULL OR char_length(subject) <= 998),
  text_body text CHECK (text_body IS NULL OR char_length(text_body) <= 100000),
  html_body text CHECK (html_body IS NULL OR char_length(html_body) <= 200000),
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_proposal_replies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_proposal_replies FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.client_proposal_replies TO authenticated;
GRANT ALL ON TABLE public.client_proposal_replies TO service_role;

DROP POLICY IF EXISTS staff_read_client_proposal_replies ON public.client_proposal_replies;
CREATE POLICY staff_read_client_proposal_replies
  ON public.client_proposal_replies FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE INDEX IF NOT EXISTS client_proposal_replies_proposal_received_idx
  ON public.client_proposal_replies (proposal_id, received_at DESC);

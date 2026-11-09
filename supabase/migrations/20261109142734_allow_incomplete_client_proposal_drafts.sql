-- Allow incomplete proposal drafts to be saved and completed later.
-- Draft fields may contain partial values; the send Edge Function validates
-- completeness and formatting before any email is sent.
ALTER TABLE public.client_proposals
  ALTER COLUMN client_name DROP NOT NULL,
  ALTER COLUMN client_email DROP NOT NULL,
  ALTER COLUMN title DROP NOT NULL,
  ALTER COLUMN introduction DROP NOT NULL,
  ALTER COLUMN scope DROP NOT NULL,
  ALTER COLUMN document_path DROP NOT NULL;

ALTER TABLE public.client_proposals
  DROP CONSTRAINT IF EXISTS client_proposals_client_name_check,
  DROP CONSTRAINT IF EXISTS client_proposals_client_email_check,
  DROP CONSTRAINT IF EXISTS client_proposals_title_check,
  DROP CONSTRAINT IF EXISTS client_proposals_introduction_check,
  DROP CONSTRAINT IF EXISTS client_proposals_scope_check,
  DROP CONSTRAINT IF EXISTS client_proposals_document_path_check;

ALTER TABLE public.client_proposals
  ADD CONSTRAINT client_proposals_client_name_draft_check
    CHECK (client_name IS NULL OR char_length(client_name) <= 160),
  ADD CONSTRAINT client_proposals_client_email_draft_check
    CHECK (client_email IS NULL OR char_length(client_email) <= 254),
  ADD CONSTRAINT client_proposals_title_draft_check
    CHECK (title IS NULL OR char_length(title) <= 180),
  ADD CONSTRAINT client_proposals_introduction_draft_check
    CHECK (introduction IS NULL OR char_length(introduction) <= 3000),
  ADD CONSTRAINT client_proposals_scope_draft_check
    CHECK (scope IS NULL OR char_length(scope) <= 10000),
  ADD CONSTRAINT client_proposals_document_path_draft_check
    CHECK (document_path IS NULL OR char_length(document_path) <= 500);

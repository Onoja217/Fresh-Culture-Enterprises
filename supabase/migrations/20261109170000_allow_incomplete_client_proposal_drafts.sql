-- Allow incomplete proposal drafts to be saved and completed later.
-- Sending remains guarded by validation in the Edge Function.
ALTER TABLE public.client_proposals
  ALTER COLUMN client_name DROP NOT NULL,
  ALTER COLUMN client_email DROP NOT NULL,
  ALTER COLUMN title DROP NOT NULL,
  ALTER COLUMN introduction DROP NOT NULL,
  ALTER COLUMN scope DROP NOT NULL,
  ALTER COLUMN document_path DROP NOT NULL;


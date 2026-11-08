-- Keep the private IP rate-limit table inaccessible through the API roles.
-- This migration is already recorded in production; the file restores the
-- matching source migration so local and remote migration histories align.
ALTER TABLE private.enquiry_ip_rate_limits ENABLE ROW LEVEL SECURITY;

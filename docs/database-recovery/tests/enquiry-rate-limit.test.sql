-- Rollback-only regression tests for the enquiry timestamp/rate-limit trigger.
-- Run only against a disposable local Supabase database after applying the draft.
-- The transaction is rolled back; no test enquiries are retained.

BEGIN;

DO $test$
DECLARE
  v_created_at timestamptz;
  v_blocked boolean := false;
  v_index integer;
BEGIN
  -- A caller-supplied timestamp from the past must be replaced by DB time.
  INSERT INTO public.enquiries (
    kind, full_name, email, phone, message, preferred_contact, created_at
  ) VALUES (
    'contact', 'Timestamp Test', 'spoof-past@example.test', '+2348000000000',
    'Regression test for past timestamp spoofing.', 'email',
    timestamptz '2000-01-01 00:00:00+00'
  )
  RETURNING created_at INTO v_created_at;

  IF v_created_at < pg_catalog.clock_timestamp() - interval '1 minute'
     OR v_created_at > pg_catalog.clock_timestamp() + interval '1 minute' THEN
    RAISE EXCEPTION 'Past timestamp was not replaced with database time: %', v_created_at;
  END IF;

  -- A caller-supplied future timestamp must also be replaced by DB time.
  INSERT INTO public.enquiries (
    kind, full_name, email, phone, message, preferred_contact, created_at
  ) VALUES (
    'contact', 'Timestamp Test', 'spoof-future@example.test', '+2348000000000',
    'Regression test for future timestamp spoofing.', 'email',
    timestamptz '2099-01-01 00:00:00+00'
  )
  RETURNING created_at INTO v_created_at;

  IF v_created_at < pg_catalog.clock_timestamp() - interval '1 minute'
     OR v_created_at > pg_catalog.clock_timestamp() + interval '1 minute' THEN
    RAISE EXCEPTION 'Future timestamp was not replaced with database time: %', v_created_at;
  END IF;

  -- Five submissions should be accepted; the sixth must be rate limited,
  -- even when the caller alternates past and future created_at values.
  FOR v_index IN 1..5 LOOP
    INSERT INTO public.enquiries (
      kind, full_name, email, phone, message, preferred_contact, created_at
    ) VALUES (
      'contact', 'Rate Limit Test', 'rate-limit@example.test', '+2348000000000',
      'Regression test for server-side enquiry rate limiting.', 'email',
      CASE WHEN v_index % 2 = 0
        THEN timestamptz '2000-01-01 00:00:00+00'
        ELSE timestamptz '2099-01-01 00:00:00+00'
      END
    );
  END LOOP;

  BEGIN
    INSERT INTO public.enquiries (
      kind, full_name, email, phone, message, preferred_contact, created_at
    ) VALUES (
      'contact', 'Rate Limit Test', 'rate-limit@example.test', '+2348000000000',
      'The sixth submission must be rejected by the trigger.', 'email',
      timestamptz '2000-01-01 00:00:00+00'
    );
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      v_blocked := true;
  END;

  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected sixth submission to be rejected by the rate limit';
  END IF;
END;
$test$;

-- The server endpoint calls this RPC with the service role after CAPTCHA.
-- Twenty requests per IP hash are accepted per hour; the twenty-first is denied.
SET LOCAL ROLE service_role;
DO $ip_limit$
DECLARE
  v_index integer;
  v_allowed boolean;
BEGIN
  FOR v_index IN 1..20 LOOP
    SELECT public.consume_enquiry_ip_rate_limit(
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
    ) INTO v_allowed;
    IF NOT v_allowed THEN
      RAISE EXCEPTION 'IP rate limiter rejected request % before the 20-request limit', v_index;
    END IF;
  END LOOP;

  SELECT public.consume_enquiry_ip_rate_limit(
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
  ) INTO v_allowed;
  IF v_allowed THEN
    RAISE EXCEPTION 'IP rate limiter accepted the twenty-first request';
  END IF;
END;
$ip_limit$;
RESET ROLE;

ROLLBACK;

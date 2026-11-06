# Supabase forward recovery — review draft

This directory contains a review-only SQL artifact for restoring the application schema that is missing from the live Fresh Culture Enterprises Supabase project.

## Verified live state (read-only)

- Supabase project: `emtbvynxqlfqsmwhvbab`
- Existing public table: `admin_users` (RLS enabled; zero rows at audit time)
- Recorded migrations: six, all belonging to the existing admin allowlist / initial-claim work
- Missing application tables: `enquiries`, `projects`, `testimonials`, `site_settings`
- Missing application buckets: `enquiry-attachments`, `project-images`
- Security advisor: leaked-password protection disabled
- Performance advisor: no findings

## Application mapping

| Database object | Application behavior restored |
|---|---|
| `enquiries` | Public quote/contact inserts; staff list, status update, delete; newest-first dashboard |
| `projects` | Public published-project reads; staff CRUD; slug lookup; created-date ordering |
| `testimonials` | Public published testimonials; staff CRUD; created-date ordering |
| `site_settings` | Public settings reads; staff upsert by key |
| `enquiry-attachments` | Private staff-only signed downloads; verified server-only uploads; 10 MiB JPEG/PNG/WebP/PDF |
| `project-images` | Public image delivery, staff-only uploads; 5 MiB JPEG/PNG/WebP |

## Security decisions in the draft

- Leaves `public.admin_users`, its existing RLS policies, and its six recorded migrations untouched.
- Uses a `SECURITY INVOKER` admin predicate. It can only see the authenticated user's own allowlist row under the existing RLS policy.
- Keeps the rate-limit trigger function in a non-exposed `private` schema. Its narrowly scoped `SECURITY DEFINER` behavior is required to count enquiries that anonymous users cannot read. Direct execution is revoked.
- Normalizes email casing for rate-limit comparisons and serializes same-email submissions to avoid simple casing and concurrent-request bypasses; limits each normalized email to five submissions per hour.
- Adds a service-role-only IP rate-limit RPC (20 requests per hour per HMAC-pseudonymized Cloudflare client IP) with two-day retention. Raw IP addresses are not stored.
- Removes direct anonymous attachment upload. The same-origin Cloudflare Pages Function validates the form and file signature, verifies Turnstile server-side, applies the IP limit, stores any attachment with the server-only service role, and removes the uploaded object if enquiry insertion fails.
- Overwrites `NEW.created_at` with `clock_timestamp()` inside the BEFORE INSERT trigger before counting, preventing callers from backdating or future-dating submissions to evade the hourly limit.
- Grants enquiry updates only on the `status` column.
- Does not add public listing access for the public project-image bucket.
- Does not seed sample projects, testimonials, enquiries, or admin users. Only the known company name is seeded in settings; contact and social values remain blank.

## Validation status

- The disposable GitHub Actions Supabase stack successfully applied the six migration versions recorded in production, then applied this recovery SQL draft. No hosted Supabase credentials or production database were used.
- The timestamp/rate-limit regression tests passed: caller-supplied past and future timestamps are replaced by database time, five same-email submissions are accepted, and the sixth is rejected.
- The initial public RLS/Storage regression suite passed: RLS is enabled on all four application tables; anonymous enquiry insertion works without anonymous enquiry reads; public project/testimonial reads expose only published rows; site settings are publicly readable; and both buckets and their expected policies are present.
- The expanded authenticated-authorization suite passed in GitHub Actions run [#41445228874](https://github.com/Onoja217/Fresh-Culture-Enterprises/actions/runs/41445228874). It exercised allowlisted admin versus ordinary authenticated-user access, private enquiry/attachment reads, content mutations, settings writes, and project-image upload authorization.
- The revised Storage HTTP suite passed in run [#41449454743](https://github.com/Onoja217/Fresh-Culture-Enterprises/actions/runs/41449454743): direct anonymous attachment upload is denied; service-role attachment upload and enquiry insertion succeed; anonymous private download is denied; an allowlisted admin can download and create/use a signed URL; non-admin project-image upload is denied; admin image upload and public image delivery work; and anonymous listing returns no object metadata.
- The server-side Pages Function unit tests, TypeScript checks, and production build passed in CI run [#41449454486](https://github.com/Onoja217/Fresh-Culture-Enterprises/actions/runs/41449454486).
- Application CI passed on the same PR commit in run [#41446791780](https://github.com/Onoja217/Fresh-Culture-Enterprises/actions/runs/41446791780).
- These are disposable local Supabase database and Storage API tests. They do not make requests to the hosted production project.
- GitHub Actions uses the standard `ubuntu-latest` runner with a 30-minute job limit. This consumes Actions minutes; no paid Supabase branch or hosted test database was created. Account quota and billing settings were not independently verified.
- Dependency audit on the integrated branch: `npm audit` reported zero vulnerabilities across all 106 installed packages, and the production-only moderate-or-higher audit gate also passed. This supersedes the older advisory snapshot recorded in earlier workflow runs.
- No production DDL, data, migration-history change, or Storage configuration was run.

## Remaining considerations

- The browser's form validation is not a substitute for server-side abuse controls. The Pages Function requires Cloudflare secrets and a public Turnstile site key before the form can submit. Until configured, the form intentionally fails closed.
- The server endpoint deletes an uploaded attachment if the enquiry insert fails. The IP rate-limit table stores HMAC pseudonyms only and retains them for up to 48 hours.
- The UI removes project image URLs from project records but does not delete the underlying storage objects. Object cleanup is intentionally not granted by this recovery draft.
- Leaked-password protection is unavailable on the current Supabase Free plan. Keep the Free plan as requested, document this limitation, enforce the application's minimum password length, and use the existing staff allowlist and recovery controls. Do not claim this Auth feature is enabled.
- Re-run dependency audits whenever dependencies change. The integrated dependency set currently reports zero advisories; do not carry forward the superseded Vite/esbuild/React Router advisory snapshot.

**No production changes are authorized or included in this PR.**
## Enquiry protection deployment requirements

The new Cloudflare Pages Function at `functions/api/enquiries.js` requires these Cloudflare Pages runtime secrets in both production and preview:

- `SUPABASE_SECRET_KEY` — preferred encrypted `sb_secret_...` key. The Function sends it only in the `apikey` header. A legacy `SUPABASE_SERVICE_ROLE_KEY` JWT is supported as a fallback. Never expose either key as a `VITE_*` variable.
- `TURNSTILE_SECRET_KEY` — encrypted Cloudflare Turnstile secret.
- `ENQUIRY_RATE_LIMIT_SECRET` — a separate, random secret used to HMAC the Cloudflare client IP before storing a pseudonymous rate-limit key.

The frontend also requires the public build variable `VITE_TURNSTILE_SITE_KEY` in both environments. Configure the production value for the production hostname and the preview value for the Pages preview hostname(s); use separate Turnstile widgets/site keys if the allowed-hostname lists differ. The Pages Wrangler config binds the non-secret `SUPABASE_URL` and `PRODUCTION_HOST` for both production and preview Functions; `VITE_SUPABASE_URL` remains a browser build variable. The Function rejects every request whose hostname is not the exact production host, so preview deployments cannot write enquiries into the production Supabase project even if preview secrets are present. Configure the Turnstile site key and all three encrypted secrets for production; keep preview submissions intentionally disabled.

The endpoint enforces same-origin requests, validates field lengths and file signatures, verifies the Turnstile hostname/action, rate-limits by Cloudflare client IP (20/hour) and normalized email (5/hour in PostgreSQL), and cleans up an uploaded attachment if the enquiry insert fails. Anonymous and authenticated browser roles have no direct enquiry INSERT grant; only the server-only service role can insert after verification. The IP rate-limit table stores only HMAC pseudonyms and deletes entries older than 48 hours.


## Migration-history reconciliation blocker

The repository contains three older migrations that are not recorded in the live production migration history:

- `20261102081324_create_admin_access_and_enquiries.sql` creates a public INSERT policy for enquiries, a public attachment-upload policy, and a `SECURITY DEFINER` `public.is_admin()` function.
- `20261102081343_create_portfolio_testimonials_settings.sql` creates the portfolio, testimonials, settings, and project-image objects.
- `20261102082737_tighten_table_grants_least_privilege.sql` revokes all privileges on `admin_users` from authenticated users and grants SELECT only.

Production already records six later admin-access migrations. Applying these three missing older migrations after those later migrations could restore the unsafe public enquiry/upload policies and revoke the authenticated INSERT grant required by the approved initial-admin claim. The disposable test workflow deliberately applies only the six versions recorded in production, then applies the forward recovery SQL draft.

**Do not apply production migrations yet.** The repository now contains the reviewed forward migration `supabase/migrations/20261103151426_restore_fresh_culture_application_schema.sql`, and CI applies it only to a disposable local Supabase stack. The only permitted remote preflight at this stage is `supabase db push --include-all --dry-run` against project `emtbvynxqlfqsmwhvbab`. Confirm that it reports exactly the three no-op legacy versions plus this one forward migration. Stop if the output differs. Do not run the non-dry-run command or change production migration history without separate explicit approval.

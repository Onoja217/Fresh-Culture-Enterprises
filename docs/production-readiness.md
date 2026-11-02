# Production readiness and security gates

This document describes the actual application dependencies and the checks required before Fresh Culture Enterprises is considered production-ready. A successful frontend build does not prove that Supabase tables, RLS, Storage, Auth, or deployment settings are correct.

## Environment configuration

Set these variables in the hosting provider and local `.env.local`:

- `VITE_SUPABASE_URL`: the intended Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: preferred browser-safe publishable key.
- `VITE_SUPABASE_ANON_KEY`: legacy fallback if the publishable key is not configured.
- `VITE_SITE_URL`: final public HTTPS origin without a trailing slash.

All `VITE_*` values are embedded in the browser bundle. The publishable/anon key is designed for browser use and must be protected by RLS. Never place a service-role key, database password, or other server secret in a `VITE_*` variable or commit it.

## Application database and Storage dependencies

The current frontend services require these resources:

| Resource | Application use | Access model |
|---|---|---|
| `admin_users` | Staff allowlist and session authorization | Authenticated user can read own row; initial approved account may claim only its own row under the deployed email allowlist policy |
| `enquiries` | Public contact/quote submissions and staff enquiry management | Public insert of status `new`; allowlisted staff read/update status/delete |
| `projects` | Public published portfolio and staff project management | Public read of published rows; allowlisted staff manage all rows |
| `testimonials` | Public published testimonials and staff management | Public read of published rows; allowlisted staff manage all rows |
| `site_settings` | Public company details and staff editing | Public read; allowlisted staff insert/update |
| `enquiry-attachments` | Public quote-form uploads and staff-only signed downloads | Private bucket; flat-name uploads only; allowlisted staff read |
| `project-images` | Staff portfolio image uploads and public display | Public bucket; allowlisted staff upload/update/delete |

The frontend code references all four application tables and both Storage buckets. These are required dependencies, not optional future features.

## Migration history and reconciliation

The production database currently records the six admin-allowlist migrations from `20261102095255` through `20261102100637`. It has `public.admin_users`, but the four application tables and two buckets listed above were absent at the time of the last live inspection.

The older repository migrations describe a separate initial schema and an older bootstrap design. They must not be replayed or marked as applied on production to repair this drift. The current allowlist and its tested RLS behaviour are preserved by a forward-only migration:

- `20261102100637_restore_initial_admin_claim_after_least_privilege.sql` remains historical and is not rewritten.
- `20261102103000_reconcile_application_schema.sql` adds the application tables, least-privilege grants, allowlist-backed policies, rate-limit trigger, and Storage buckets/policies.
- The migration uses the existing `admin_users` table and a narrowly scoped `SECURITY DEFINER` membership helper in a non-exposed `private` schema to avoid RLS recursion. The enquiry rate-limit trigger helper is also isolated in `private`, has no API execute grants, and serializes submissions by normalized email to prevent concurrent requests bypassing the hourly limit. It does not add or replace admin membership rules.

Do not apply the new migration to production until its PostgreSQL migration/RLS smoke tests pass and its behavior has been reviewed against an isolated Supabase environment. The repository CI test uses a disposable PostgreSQL service with minimal Auth/Storage-compatible schemas; it validates SQL execution and core policy behavior, but it does not emulate GoTrue, PostgREST, the Storage HTTP API, or Dashboard Auth settings. Keep production data and migration history intact.

## Authentication gates

- Verify Supabase Email provider configuration directly in the Dashboard.
- Require email confirmation before relying on the JWT email claim used by the initial-admin self-claim policy.
- Set a minimum password length of 12 and require uppercase, lowercase, numeric, and symbol characters where supported.
- Supabase leaked-password protection using Have I Been Pwned requires a paid plan; the Free plan cannot enable this built-in control.
- MFA enrollment, login challenge, and assurance-level enforcement must be implemented and tested before MFA is described as enforced.
- Provide and test a password-recovery flow and email delivery configuration.

## Required release checks

1. Confirm production `VITE_SUPABASE_URL`, publishable/anon key, and `VITE_SITE_URL` point to the intended services and origin.
2. Apply migrations only through the approved migration process after development-branch validation.
3. Verify anonymous users cannot read enquiries or private attachments and cannot write projects, testimonials, or settings.
4. Verify ordinary authenticated users cannot read/manage staff data, while the approved allowlisted staff account can perform only the intended operations.
5. Verify attachment size/type restrictions (10 MB; JPEG, PNG, WebP, PDF) and project image restrictions (5 MB; JPEG, PNG, WebP).
6. Add server-side bot protection and request-level rate limiting before relying on the public enquiry form. The honeypot and minimum-fill-time checks are client-side and can be bypassed; the database email limit does not stop rotating addresses.
7. Confirm backups, retention, alerting, and an incident-response process.
8. Run browser/mobile smoke tests for public pages, quote/contact submission, staff login, staff-only views, image uploads, and private attachment access.

## Current repository safeguards

- GitHub Actions runs `npm ci`, `npm run typecheck`, and `npm run build` for pull requests to `main` and pushes to `main`.
- SQL migrations are source definitions; GitHub Actions runs them against a disposable PostgreSQL test database and checks core RLS/Storage policy behavior. Full Supabase Auth, PostgREST, Storage API, and browser flows still require separate validation.
- No customer testimonials or completed projects are fabricated in seed data.

## Deployment boundary

This change is a source-level reconciliation only. It does not change production Auth settings, production database schema/data, Storage, or hosting. Do not deploy or apply database changes solely because CI passes.

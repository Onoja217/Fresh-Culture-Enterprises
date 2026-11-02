# Production readiness and security gates

This document records what must be configured or verified before Fresh Culture Enterprises is treated as production-ready. A successful frontend build is not proof that Supabase policies, storage permissions, or deployment configuration are correct.

## Environment configuration

Set these variables in the hosting provider and in local `.env.local`:

- `VITE_SUPABASE_URL`: the project's Supabase URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: preferred browser-safe publishable key.
- `VITE_SUPABASE_ANON_KEY`: legacy fallback if the publishable key is not configured.
- `VITE_SITE_URL`: the final public HTTPS origin, without a trailing slash. When unset, canonical URLs fall back to the current browser origin, which also keeps preview deployments on their own host.

The `VITE_*` prefix means values are embedded in the public browser bundle. The Supabase anon/publishable key is intended for browser use and must be protected by RLS. Never put a Supabase service-role key, database password, or other server secret in a `VITE_*` variable or commit it to this repository.

## Required release checks

1. Confirm the production domain and set `VITE_SITE_URL` to that exact origin. Verify canonical and Open Graph URLs on the deployed site.
2. Confirm the deployed Supabase URL and anon key point to the intended production project.
3. Apply migrations through the approved Supabase deployment process, then verify RLS and grants against the live project. In particular, test that anonymous users cannot read enquiries or private attachments, and cannot modify projects, testimonials, or site settings.
4. Verify that only explicitly allowlisted staff accounts can read or change admin data. Test with an ordinary authenticated account as well as an anonymous session.
5. Test the private `enquiry-attachments` bucket: anonymous upload is currently permitted for a single flat object name, while reads are staff-only. Verify the 10 MB and MIME restrictions in the live bucket. Review storage usage and cleanup of abandoned uploads.
6. Add server-side bot protection and abuse controls before relying on the public enquiry form. The current honeypot and minimum-fill-time checks are client-side and can be bypassed. The database trigger limits by email address, which does not prevent abuse using rotating addresses. Prefer a server-side submission endpoint or Supabase Edge Function with verified CAPTCHA/Turnstile tokens and request-level rate limiting. Keep verification secrets server-side.
7. Confirm backups, retention, alerting, and a process for responding to data-access or security incidents.
8. Run a browser/mobile smoke test of public pages, quote submission, staff login, staff-only views, and private attachment access.

## Current repository safeguards

- GitHub Actions runs `npm ci`, `npm run typecheck`, and `npm run build` for pull requests to `main` and pushes to `main`.
- Supabase migrations define row-level security and least-privilege table grants. These are source-level safeguards; live behaviour still requires the tests above.
- Public contact details and portfolio/testimonial content are not fabricated in seed data.

## Deployment boundary

No hosting provider, production domain, production Supabase project, or production secrets are configured by this repository change. Do not deploy or apply database changes solely because CI passes. Complete the release checks above against the actual production environment first.

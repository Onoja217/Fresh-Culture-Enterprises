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
5. Configure the Cloudflare Pages Function secrets `SUPABASE_SECRET_KEY`, `TURNSTILE_SECRET_KEY`, and `ENQUIRY_RATE_LIMIT_SECRET` for production. Configure the public build variable `VITE_TURNSTILE_SITE_KEY` for production. The Wrangler config binds the non-secret `SUPABASE_URL` and `PRODUCTION_HOST` for Pages Functions. The Function fails closed unless the request hostname exactly matches `freshcultureenterprises.pages.dev`, preventing preview deployments from writing to the production database. Keep preview enquiry submission disabled unless a separate isolated test backend is introduced. No service-role or secret API key may use a `VITE_` prefix.
6. The enquiry form now submits multipart data to the same-origin `/api/enquiries` Pages Function. The function validates fields and file signatures, verifies Turnstile server-side (including hostname and action), applies a 20-request/hour IP limit using the Cloudflare-provided `CF-Connecting-IP` header, and writes enquiries using the server-only service-role key. Anonymous and ordinary authenticated browser roles have no direct `INSERT` privilege on `public.enquiries`, so PostgREST cannot bypass the verification endpoint. The database trigger separately limits normalized email addresses to five per hour. Keep all three server secrets encrypted in Cloudflare Pages; never expose them in browser bundles or Git.
7. The private `enquiry-attachments` bucket must not allow direct anonymous uploads. The recovery SQL removes the public upload policy; only the verified Pages Function uploads after CAPTCHA and rate-limit checks. Verify 10 MB and MIME restrictions in the live bucket. The Function deletes an uploaded object if the enquiry insert fails. Review the pseudonymous IP-rate-limit table's two-day retention and storage usage.
8. Enable Supabase Auth leaked-password protection in project Auth settings and verify the Security Advisor warning clears.
9. Confirm backups, retention, alerting, and a process for responding to data-access or security incidents.
10. Run a browser/mobile smoke test of public pages, quote submission with and without attachments, staff login, staff-only views, and private attachment access.


## Dependency audit

The current lockfile reports four npm advisories: one high and three moderate. The high-severity Vite advisory and one moderate esbuild advisory are in development/build dependencies. Two moderate advisories affect React Router 6.x. The production-only gate `npm audit --omit=dev --audit-level=high` passes, so no high/critical production dependency advisory is currently reported.

The app uses React Router's client-side `BrowserRouter` declarative mode (not SSR). The reviewed navigation links use fixed route prefixes and service/project slugs; project slugs are constrained to lowercase letters, digits, and hyphens. That reduces the reachability of the open-redirect advisory's untrusted-path condition, but it does not remove the dependency advisory. Upgrade the Vite/React Router toolchain or document an explicit risk acceptance before launch. The full advisory list is printed by CI's dependency-report step.

## Current repository safeguards

- GitHub Actions runs `npm ci`, `npm run typecheck`, and `npm run build` for pull requests to `main` and pushes to `main`.
- Supabase migrations define row-level security and least-privilege table grants. These are source-level safeguards; live behaviour still requires the tests above.
- Public contact details and portfolio/testimonial content are not fabricated in seed data.

## Deployment boundary

No hosting provider, production domain, production Supabase project, or production secrets are configured by this repository change. Do not deploy or apply database changes solely because CI passes. Complete the release checks above against the actual production environment first.

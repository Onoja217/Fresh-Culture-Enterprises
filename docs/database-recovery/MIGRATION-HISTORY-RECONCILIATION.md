# Fresh Culture Supabase migration-history reconciliation

## What changed

The hosted project currently records these six admin migrations:

- `20261102095255`
- `20261102095306`
- `20261102095952`
- `20261102100048`
- `20261102100305`
- `20261102100637`

Three earlier repository migrations were absent from hosted migration history. Their original SQL created application tables and permissive public enquiry / attachment policies, and the third changed grants on those tables. Replaying that SQL now would reintroduce the wrong access model.

Those three files are retained as side-effect-free historical placeholders:

- `20261102081324_create_admin_access_and_enquiries.sql`
- `20261102081343_create_portfolio_testimonials_settings.sql`
- `20261102082737_tighten_table_grants_least_privilege.sql`

The actual application schema is restored by the CLI-generated forward migration:

- `20261103151426_restore_fresh_culture_application_schema.sql`

The forward migration leaves `public.admin_users` and its six recorded migrations intact. It creates the missing application tables and buckets, applies explicit grants and RLS, removes direct public enquiry / attachment insertion, and keeps the IP rate-limit RPC service-role-only.

## Disposable validation

The CI workflow starts a disposable local Supabase stack, applies the six production-recorded admin migrations, reconciles the local migration history with the three no-op placeholders, applies the committed forward migration with `supabase migration up --local`, and runs SQL/RLS/Storage and HTTP authorization tests.

No hosted database or paid Supabase branch is used by these tests.

## Production preflight — do not skip

Use the pinned Supabase CLI version from CI (2.79.0) and link only to project `emtbvynxqlfqsmwhvbab`.

1. Read the hosted history:

   ```sh
   supabase migration list --linked
   ```

   Confirm the six versions above are recorded and the three earlier versions are absent.

2. Preview every pending migration without changing production:

   ```sh
   supabase db push --include-all --dry-run
   ```

   The expected pending set is exactly the three side-effect-free legacy placeholders plus `20261103151426`. The six recorded admin migrations must not appear as pending. If the output differs, stop and investigate; do not push.

3. Review the pending SQL and confirm a current database backup exists. This migration creates / secures application tables and buckets; it does not seed enquiries, projects, testimonials, or administrator accounts.

4. Only after explicit production approval, apply the same reviewed set:

   ```sh
   supabase db push --include-all
   ```

5. Verify history and schema:

   ```sh
   supabase migration list --linked
   ```

   Confirm all ten versions are recorded. Then verify the four application tables, both Storage buckets, RLS, grants, and the Supabase Security Advisor.

**Do not use `migration repair` on production for these three versions.** Their SQL is now intentionally harmless, so `db push --include-all` records them by applying the no-op files in timestamp order, skips the six already-recorded migrations, and applies the forward migration.

**Production SQL has not been applied.** The dry-run and actual push are separate gates; do not run the actual push until the owner approves it.

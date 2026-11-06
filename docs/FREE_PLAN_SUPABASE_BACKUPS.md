# Free-plan Supabase backup and migration preflight

The Fresh Culture Supabase project is on the Free plan. This repository workflow creates an encrypted export every day at 03:17 UTC and can be run manually. It never applies a migration.

## One-time GitHub Actions secrets

In the private repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

- `SUPABASE_ACCESS_TOKEN`: a Supabase personal access token with the minimum access needed to link and inspect this project.
- `SUPABASE_DB_PASSWORD`: the database password for project `emtbvynxqlfqsmwhvbab`.
- `BACKUP_ENCRYPTION_PASSPHRASE`: a strong, unique passphrase of at least 24 characters. Keep a separate copy in a trusted password manager; without it, encrypted backups cannot be restored.

Never put these values in source files, workflow inputs, issues, or chat messages.

## Run it

1. Open **Actions → Free-plan Supabase backup**.
2. Select **Run workflow** and leave the migration dry-run option unchecked for a backup-only run.
3. For the separate migration preflight, run it again and check **Also run the remote migration preflight (dry-run only)**.
4. Confirm the run succeeds and download the encrypted artifact plus its SHA-256 file.
5. Verify the checksum after download with `sha256sum -c fresh-culture-backup.tar.gz.gpg.sha256`.
6. Copy the encrypted artifact to a second, independently controlled location. GitHub Actions artifacts expire after 90 days and are not permanent archival storage.

## Export coverage and limitations

The bundle contains:
- database schema,
- application table data,
- custom database roles,
- a manifest, and (when requested) the remote dry-run log.

Supabase CLI dumps exclude managed schemas such as Auth and Storage. This is therefore a database export, not a complete Supabase project snapshot. Auth users, Storage objects/buckets, project settings, secrets, and Edge Function configuration need separate recovery procedures. Do not claim a complete disaster-recovery backup based only on this artifact.

## Migration safety

The optional preflight runs only:

```sh
supabase db push --include-all --dry-run
```

It does not apply SQL. Review the captured output and confirm it lists exactly the three no-op legacy compatibility migrations plus `20261103151426_restore_fresh_culture_application_schema.sql`. Stop if the output differs. Applying production migrations requires a separate, explicit approval after the backup has been independently copied and verified.

## Free-plan operational note

The scheduled workflow uses GitHub Actions and encrypted GitHub artifacts, not a paid Supabase backup feature. Artifact retention is limited to 90 days. Download and retain copies off-site on a regular schedule.

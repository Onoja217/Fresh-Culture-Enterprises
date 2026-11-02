/*
# Tighten table grants to least privilege

1. Summary
- Removes table permissions that the public (anon) and signed-in (authenticated) API roles never use.
- No data is changed or deleted. Row level security policies are unchanged.

2. Security changes
- anon: keeps SELECT on projects, testimonials and site_settings (public website reads) and INSERT on enquiries (quote and contact forms). All other grants removed.
- authenticated (staff): admin_users reduced to SELECT only (staff rows are managed outside the app). Enquiries, projects, testimonials and site_settings keep the verbs the dashboard uses.

3. Notes
- Row level security still decides which rows each role can see or change, so these grants are a second layer of protection.
*/

REVOKE ALL ON admin_users FROM anon, authenticated;
GRANT SELECT ON admin_users TO authenticated;

REVOKE ALL ON enquiries FROM anon, authenticated;
GRANT INSERT ON enquiries TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON enquiries TO authenticated;

REVOKE ALL ON projects FROM anon, authenticated;
GRANT SELECT ON projects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON projects TO authenticated;

REVOKE ALL ON testimonials FROM anon, authenticated;
GRANT SELECT ON testimonials TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON testimonials TO authenticated;

REVOKE ALL ON site_settings FROM anon, authenticated;
GRANT SELECT ON site_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON site_settings TO authenticated;

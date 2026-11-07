import importlib.util
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "scripts/restore/filter-pg-dump-roles.py"
SPEC = importlib.util.spec_from_file_location("role_filter", MODULE_PATH)
role_filter = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(role_filter)


class RoleDumpFilterTests(unittest.TestCase):
    def test_removes_alter_role_user_and_session_parameter_variants(self):
        source = """-- header comment; keep this comment
ALTER ROLE "postgres" SET "log_min_messages" TO 'panic';
ALTER USER supabase_admin SET log_min_messages = 'warning';
SET log_min_messages TO 'warning';
SET SESSION "log_min_messages" = 'notice';
"""
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 4)
        self.assertIn("-- header comment; keep this comment", output)
        self.assertNotIn("log_min_messages", role_filter.executable_sql(output))

    def test_preserves_unrelated_role_settings_and_grants(self):
        source = """ALTER ROLE authenticator SET search_path TO public, extensions;
GRANT authenticator TO postgres;
ALTER USER anon WITH NOLOGIN;
"""
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 0)
        self.assertEqual(output, source)

    def test_removes_grant_set_for_restricted_parameter_only(self):
        source = """GRANT SET ON PARAMETER "log_min_messages" TO "supabase_realtime_admin";
GRANT SET ON PARAMETER statement_timeout TO authenticator;
"""
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 1)
        self.assertNotIn('"log_min_messages"', role_filter.executable_sql(output))
        self.assertIn("GRANT SET ON PARAMETER statement_timeout", output)

    def test_comments_and_string_literals_do_not_trigger_filter(self):
        source = """-- ALTER ROLE fake SET log_min_messages TO 'panic'; comment has semicolon;
ALTER ROLE authenticator SET application_name TO 'log_min_messages';
/* SET log_min_messages TO 'panic'; */
GRANT anon TO postgres;
"""
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 0)
        self.assertEqual(output, source)

    def test_multiline_role_statement_and_nested_comments(self):
        source = """ALTER ROLE
  "postgres"
  SET
  log_min_messages TO 'panic';
/* outer ; /* nested ; */ still comment */
ALTER ROLE authenticator SET statement_timeout TO '5s';
"""
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 1)
        self.assertIn("statement_timeout", output)
        self.assertIn("nested ;", output)

    def test_dollar_quoted_text_does_not_split_statements(self):
        source = """DO $body$ BEGIN RAISE NOTICE 'semi; colon'; END $body$;
ALTER ROLE postgres SET log_min_messages TO 'panic';
"""
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 1)
        self.assertIn("DO $body$", output)

    def test_quoted_identifier_and_equals_form(self):
        source = 'ALTER ROLE postgres SET "log_min_messages" = \'panic\';\n'
        output, removed = role_filter.filter_role_dump(source)
        self.assertEqual(removed, 1)
        self.assertEqual(output.strip(), "")


if __name__ == "__main__":
    unittest.main()

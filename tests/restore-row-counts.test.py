import importlib.util
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "scripts/restore/verify-row-counts.py"
SPEC = importlib.util.spec_from_file_location("verify_row_counts", MODULE_PATH)
verify = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(verify)

HEADER = "table_name,row_count\n"
VALID = {
    "admin_users": 1,
    "enquiries": 4,
    "projects": 2,
    "testimonials": 3,
    "site_settings": 9,
}


def csv_text(counts):
    return HEADER + "".join(f"{name},{counts[name]}\n" for name in sorted(counts))


class RestoreRowCountTests(unittest.TestCase):
    def write_pair(self, source, restored):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        source_path = Path(directory.name) / "source.csv"
        restored_path = Path(directory.name) / "restored.csv"
        source_path.write_text(csv_text(source))
        restored_path.write_text(csv_text(restored))
        return source_path, restored_path

    def test_accepts_exact_source_restore_parity(self):
        source, restored = self.write_pair(VALID, VALID.copy())
        self.assertEqual(verify.compare_counts(source, restored), {})

    def test_rejects_missing_restored_rows(self):
        restored_data = VALID.copy()
        restored_data["enquiries"] = 0
        source, restored = self.write_pair(VALID, restored_data)
        self.assertEqual(
            verify.compare_counts(source, restored),
            {"enquiries": (4, 0)},
        )

    def test_rejects_missing_or_extra_tables(self):
        source, restored = self.write_pair(VALID, {key: value for key, value in VALID.items() if key != "projects"})
        with self.assertRaisesRegex(ValueError, "exactly the five"):
            verify.compare_counts(source, restored)

    def test_rejects_duplicate_table_names(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        source = Path(directory.name) / "source.csv"
        restored = Path(directory.name) / "restored.csv"
        source.write_text(HEADER + "admin_users,1\nadmin_users,1\n")
        restored.write_text(csv_text(VALID))
        with self.assertRaisesRegex(ValueError, "duplicate"):
            verify.compare_counts(source, restored)

    def test_rejects_invalid_and_negative_counts(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        source = Path(directory.name) / "source.csv"
        restored = Path(directory.name) / "restored.csv"
        source.write_text(HEADER + "admin_users,-1\n")
        restored.write_text(csv_text(VALID))
        with self.assertRaisesRegex(ValueError, "Negative"):
            verify.compare_counts(source, restored)


if __name__ == "__main__":
    unittest.main()

#!/usr/bin/env python3
"""Verify exact source-versus-restored application table row counts."""
from __future__ import annotations

import csv
import sys
from pathlib import Path

EXPECTED_TABLES = {"admin_users", "enquiries", "projects", "testimonials", "site_settings"}


def read_counts(path: str | Path) -> dict[str, int]:
    with Path(path).open(newline="") as stream:
        rows = list(csv.DictReader(stream))
    result: dict[str, int] = {}
    for row in rows:
        name = row.get("table_name")
        raw_count = row.get("row_count")
        if not name or name in result:
            raise ValueError(f"Invalid or duplicate table name in {path}.")
        try:
            count = int(raw_count)
        except (TypeError, ValueError):
            raise ValueError(f"Invalid row count for {name} in {path}.") from None
        if count < 0:
            raise ValueError(f"Negative row count for {name} in {path}.")
        result[name] = count
    if set(result) != EXPECTED_TABLES:
        raise ValueError(f"{path} must contain exactly the five required application table counts.")
    return result


def compare_counts(source_path: str | Path, restored_path: str | Path) -> dict[str, tuple[int, int]]:
    source = read_counts(source_path)
    restored = read_counts(restored_path)
    return {
        table: (source[table], restored[table])
        for table in sorted(EXPECTED_TABLES)
        if source[table] != restored[table]
    }


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: verify-row-counts.py SOURCE.csv RESTORED.csv")
    try:
        mismatches = compare_counts(sys.argv[1], sys.argv[2])
    except ValueError as error:
        raise SystemExit(str(error)) from error
    if mismatches:
        for table, (source, restored) in mismatches.items():
            print(f"ROW COUNT MISMATCH: {table}: source={source} restored={restored}")
        raise SystemExit("Restore rejected: source and restored row counts differ.")
    for table, (source, restored) in sorted(
        (table, (count, count)) for table, count in read_counts(sys.argv[1]).items()
    ):
        print(f"ROW COUNT PASS: {table}={source}")
    print("PASS: all five source and restored row counts match.")


if __name__ == "__main__":
    main()

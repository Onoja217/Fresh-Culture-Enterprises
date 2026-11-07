#!/usr/bin/env python3
"""Filter only pg_dump role statements that set log_min_messages.

The disposable Supabase database cannot apply this restricted server parameter.
All other role definitions, grants, memberships, settings, comments and SQL are
preserved byte-for-byte apart from the removed complete statement.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path


def split_sql(source: str) -> list[str]:
    """Split SQL at semicolons outside strings, identifiers and comments."""
    statements: list[str] = []
    start = 0
    i = 0
    state = "normal"
    block_depth = 0
    dollar_tag = ""

    while i < len(source):
        if state == "normal":
            if source.startswith("--", i):
                state = "line_comment"
                i += 2
                continue
            if source.startswith("/*", i):
                state = "block_comment"
                block_depth = 1
                i += 2
                continue
            if source[i] == "'":
                state = "single_quote"
                i += 1
                continue
            if source[i] == '"':
                state = "double_quote"
                i += 1
                continue
            if source[i] == "$":
                match = re.match(r"\$[A-Za-z_][A-Za-z_0-9]*\$|\$\$", source[i:])
                if match:
                    dollar_tag = match.group(0)
                    state = "dollar_quote"
                    i += len(dollar_tag)
                    continue
            if source[i] == ";":
                statements.append(source[start : i + 1])
                start = i + 1
            i += 1
        elif state == "line_comment":
            if source[i] == "\n":
                state = "normal"
            i += 1
        elif state == "block_comment":
            if source.startswith("/*", i):
                block_depth += 1
                i += 2
            elif source.startswith("*/", i):
                block_depth -= 1
                i += 2
                if block_depth == 0:
                    state = "normal"
            else:
                i += 1
        elif state == "single_quote":
            if source.startswith("''", i):
                i += 2
            elif source[i] == "\\" and i + 1 < len(source):
                i += 2
            elif source[i] == "'":
                state = "normal"
                i += 1
            else:
                i += 1
        elif state == "double_quote":
            if source.startswith('""', i):
                i += 2
            elif source[i] == '"':
                state = "normal"
                i += 1
            else:
                i += 1
        elif state == "dollar_quote":
            if source.startswith(dollar_tag, i):
                i += len(dollar_tag)
                state = "normal"
            else:
                i += 1

    if start < len(source):
        statements.append(source[start:])
    return statements


def executable_sql(statement: str) -> str:
    """Blank comments and string literals while preserving quoted identifiers."""
    out: list[str] = []
    i = 0
    state = "normal"
    block_depth = 0
    dollar_tag = ""

    while i < len(statement):
        if state == "normal":
            if statement.startswith("--", i):
                out.extend("  ")
                state = "line_comment"
                i += 2
            elif statement.startswith("/*", i):
                out.extend("  ")
                state = "block_comment"
                block_depth = 1
                i += 2
            elif statement[i] == "'":
                out.append(" ")
                state = "single_quote"
                i += 1
            elif statement[i] == '"':
                out.append('"')
                state = "double_quote"
                i += 1
            elif statement[i] == "$":
                match = re.match(r"\$[A-Za-z_][A-Za-z_0-9]*\$|\$\$", statement[i:])
                if match:
                    dollar_tag = match.group(0)
                    out.extend(" " * len(dollar_tag))
                    state = "dollar_quote"
                    i += len(dollar_tag)
                else:
                    out.append(statement[i])
                    i += 1
            else:
                out.append(statement[i])
                i += 1
        elif state == "line_comment":
            if statement[i] == "\n":
                out.append("\n")
                state = "normal"
            else:
                out.append(" ")
            i += 1
        elif state == "block_comment":
            if statement.startswith("/*", i):
                out.extend("  ")
                block_depth += 1
                i += 2
            elif statement.startswith("*/", i):
                out.extend("  ")
                block_depth -= 1
                i += 2
                if block_depth == 0:
                    state = "normal"
            else:
                out.append("\n" if statement[i] == "\n" else " ")
                i += 1
        elif state == "single_quote":
            if statement.startswith("''", i):
                out.extend("  ")
                i += 2
            elif statement[i] == "\\" and i + 1 < len(statement):
                out.extend("  ")
                i += 2
            elif statement[i] == "'":
                out.append(" ")
                state = "normal"
                i += 1
            else:
                out.append("\n" if statement[i] == "\n" else " ")
                i += 1
        elif state == "double_quote":
            out.append(statement[i])
            if statement.startswith('""', i):
                out.append('"')
                i += 2
            elif statement[i] == '"':
                state = "normal"
                i += 1
            else:
                i += 1
        elif state == "dollar_quote":
            if statement.startswith(dollar_tag, i):
                out.extend(" " * len(dollar_tag))
                i += len(dollar_tag)
                state = "normal"
            else:
                out.append("\n" if statement[i] == "\n" else " ")
                i += 1
    return "".join(out)


def is_restricted_setting(statement: str) -> bool:
    sql = executable_sql(statement)
    role_setting = re.match(r"\s*ALTER\s+(?:ROLE|USER)\b", sql, re.IGNORECASE)
    session_setting = re.match(
        r'\s*SET\s+(?:SESSION\s+)?(?:"log_min_messages"|log_min_messages)\s*(?:\bTO\b|=)',
        sql,
        re.IGNORECASE,
    )
    role_parameter = re.search(
        r'\bSET\s+(?:"log_min_messages"|log_min_messages)\s*(?:\bTO\b|=)',
        sql,
        re.IGNORECASE,
    )
    parameter_grant = re.match(
        r'\s*GRANT\s+SET\s+ON\s+PARAMETER\s+(?:"log_min_messages"|log_min_messages)(?=\s)',
        sql,
        re.IGNORECASE,
    )
    return bool(
        session_setting
        or (role_setting and role_parameter)
        or parameter_grant
    )


def filter_role_dump(source: str) -> tuple[str, int]:
    kept: list[str] = []
    removed = 0
    for statement in split_sql(source):
        if is_restricted_setting(statement):
            # Preserve leading comments/whitespace sharing the SQL chunk.
            executable = executable_sql(statement)
            first_sql = next((i for i, char in enumerate(executable) if not char.isspace()), len(statement))
            kept.append(statement[:first_sql])
            removed += 1
        else:
            kept.append(statement)
    return "".join(kept), removed


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: filter-pg-dump-roles.py INPUT OUTPUT")
    source = Path(sys.argv[1]).read_text()
    output, removed = filter_role_dump(source)
    # Fail closed if an executable restricted setting remains after filtering.
    leftovers = [
        statement
        for statement in split_sql(output)
        if is_restricted_setting(statement)
    ]
    if leftovers:
        raise SystemExit("Refusing restore: active log_min_messages setting remains")

    # Diagnose SQL forms that mention the restricted parameter but were not
    # recognised by the current matcher. executable_sql masks string literals
    # and comments, so this output cannot disclose role passwords or SQL values.
    unclassified = [
        executable_sql(statement).strip()
        for statement in split_sql(output)
        if "log_min_messages" in executable_sql(statement).lower()
    ]
    if unclassified:
        for statement in unclassified:
            print("Unclassified log_min_messages SQL (literals/comments masked):")
            print(statement[:1200])
        raise SystemExit(
            "Refusing restore: unclassified log_min_messages SQL requires filter coverage"
        )

    Path(sys.argv[2]).write_text(output)
    print(f"Skipped {removed} complete restricted log_min_messages statement(s).")


if __name__ == "__main__":
    main()

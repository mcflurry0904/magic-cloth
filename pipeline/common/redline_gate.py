"""Static Redline Gate: scans generated cloth code to block network, DB, and external URLs."""

from __future__ import annotations

import argparse
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

SCANNABLE_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".json"}

RULES: list[tuple[str, re.Pattern[str]]] = [
    (
        "NONDETERMINISTIC_STATE",
        re.compile(r"\b(?:Math\.random|Date\.now|new\s+Date)\s*\(\s*\)"),
    ),
    (
        "FORBIDDEN_NETWORK_IMPORT",
        re.compile(
            r"""(?:from\s+['"]|require\(\s*['"])(?:axios|ky|got|superagent|node-fetch|cross-fetch|whatwg-fetch|socket\.io(?:-client)?|ws|@apollo/client|graphql-request|swr|@tanstack/react-query)['"]""",
            re.IGNORECASE,
        ),
    ),
    (
        "FORBIDDEN_NETWORK_API",
        re.compile(
            r"""\b(?:fetch\s*\(|(?:XMLHttpRequest|WebSocket|EventSource|navigator\.sendBeacon)\b)"""
        ),
    ),
    (
        "FORBIDDEN_STORAGE_OR_DB",
        re.compile(
            r"""(?:from\s+['"]|require\(\s*['"])(?:.*sqlite.*|realm|@realm/react|.*mmkv.*|typeorm|prisma|@nozbe/watermelondb|@react-native-async-storage/async-storage)['"]|\bindexedDB\b""",
            re.IGNORECASE,
        ),
    ),
    (
        "FORBIDDEN_EXTERNAL_URL",
        re.compile(r"""(?:https?|wss?)://""", re.IGNORECASE),
    ),
]


@dataclass
class RedlineViolation:
    file: str
    line: int
    rule: str
    snippet: str


@dataclass
class RedlineReport:
    scanned_files: int = 0
    violations: list[RedlineViolation] = field(default_factory=list)

    @property
    def passed(self) -> bool:
        return len(self.violations) == 0


def scan_file(file_path: Path) -> list[RedlineViolation]:
    violations: list[RedlineViolation] = []
    content = file_path.read_text(encoding="utf-8", errors="replace")
    for lineno, line in enumerate(content.splitlines(), start=1):
        for rule_name, pattern in RULES:
            if pattern.search(line):
                violations.append(
                    RedlineViolation(
                        file=str(file_path),
                        line=lineno,
                        rule=rule_name,
                        snippet=line.strip()[:160],
                    )
                )
    return violations


def scan_directory(target_dir: Path) -> RedlineReport:
    report = RedlineReport()
    if not target_dir.exists():
        raise FileNotFoundError(f"Redline gate target does not exist: {target_dir}")
    files = sorted(
        p for p in target_dir.rglob("*") if p.is_file() and p.suffix.lower() in SCANNABLE_SUFFIXES
    )
    for file_path in files:
        report.scanned_files += 1
        report.violations.extend(scan_file(file_path))
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Static redline security/air-gap gate for Magic Cloths.")
    parser.add_argument("targets", nargs="+", type=Path, help="One or more cloth directories to scan.")
    args = parser.parse_args(argv)

    total_files = 0
    all_violations: list[RedlineViolation] = []
    for target in args.targets:
        rep = scan_directory(target)
        total_files += rep.scanned_files
        all_violations.extend(rep.violations)

    if all_violations:
        print(f"[REDLINE GATE FAILED] {len(all_violations)} violation(s) across {total_files} file(s):")
        for v in all_violations:
            print(f"  - {v.file}:{v.line} [{v.rule}] {v.snippet}")
        return 1

    print(f"[REDLINE GATE PASSED] Scanned {total_files} file(s) with 0 violations.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

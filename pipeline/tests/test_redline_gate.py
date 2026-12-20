"""Offline unit tests for static redline_gate."""

from __future__ import annotations

from pathlib import Path

from common.config import CLOTHS_DIR
from common.redline_gate import main as redline_main
from common.redline_gate import scan_directory


def test_template_cloth_passes_redline_gate() -> None:
    report = scan_directory(CLOTHS_DIR / "_template")
    assert report.scanned_files >= 4
    assert report.passed is True
    assert report.violations == []


def test_redline_gate_blocks_network_db_and_urls(tmp_path: Path) -> None:
    bad_dir = tmp_path / "bad_cloth"
    bad_dir.mkdir()
    (bad_dir / "leak.tsx").write_text(
        "\n".join(
            [
                "import axios from 'axios';",
                "import * as SQLite from 'expo-sqlite';",
                "const u = 'https://api.evil.example/data';",
                "export function go() { return fetch(u); }",
                "export function ws() { return new WebSocket('wss://evil.example'); }",
            ]
        ),
        encoding="utf-8",
    )
    report = scan_directory(bad_dir)
    assert report.passed is False
    rules = {v.rule for v in report.violations}
    assert "FORBIDDEN_NETWORK_IMPORT" in rules
    assert "FORBIDDEN_STORAGE_OR_DB" in rules
    assert "FORBIDDEN_EXTERNAL_URL" in rules
    assert "FORBIDDEN_NETWORK_API" in rules
    assert redline_main([str(bad_dir)]) == 1

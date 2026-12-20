"""Configuration and environment helpers for Magic Cloth pipeline."""

from __future__ import annotations

import os
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = PIPELINE_DIR.parent
WORKSPACE_DIR = REPO_ROOT / "workspace"
INBOX_DIR = WORKSPACE_DIR / "inbox"
RUNS_DIR = WORKSPACE_DIR / "runs"
API_USAGE_PATH = WORKSPACE_DIR / "api_usage.json"
APP_DIR = REPO_ROOT / "app"
CLOTHS_DIR = APP_DIR / "src" / "cloths"
REPORTS_DIR = REPO_ROOT / "reports"

DEFAULT_BASE_URL = "https://ark.cn-beijing.volces.com/api/v3"
TEXT_CODE_MODEL = "deepseek-v4-1-flash-261214"
VISION_MODEL = "doubao-seed-2-2-turbo-261215"
MAX_API_BUDGET = 50


def get_api_key() -> str:
    """Read Volcengine API key from environment without ever hardcoding it."""
    return os.environ.get("VOLCENGINE_API_KEY", "").strip()


def get_base_url() -> str:
    """Read Volcengine Ark base URL with default fallback."""
    url = os.environ.get("VOLCENGINE_BASE_URL", "").strip()
    return (url or DEFAULT_BASE_URL).rstrip("/")


def is_offline_mode() -> bool:
    """Return True when offline verification mode is enabled."""
    return os.environ.get("MAGIC_CLOTH_OFFLINE", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }


def use_env_proxy() -> bool:
    """By default connect directly to Beijing Ark; allow opt-in via env."""
    return os.environ.get("VOLCENGINE_USE_PROXY", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }

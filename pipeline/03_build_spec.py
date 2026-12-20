"""Stage 03: Synthesize sanitized cloth_spec.json, mock_seed.json, and assets_index.json."""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path

from pydantic import BaseModel

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common.config import RUNS_DIR, TEXT_CODE_MODEL  # noqa: E402
from common.llm_client import VolcengineLLMClient  # noqa: E402
from common.models import ClothSpec, MockSeed, RecognitionReport  # noqa: E402


class _SpecSynthesisOutput(BaseModel):
    cloth_spec: ClothSpec
    mock_seed: MockSeed


URL_PATTERN = re.compile(r"https?://\S+|wss?://\S+", flags=re.IGNORECASE)
PHONE_PATTERN = re.compile(r"\b1[3-9]\d{9}\b")


def sanitize_text_recursive(obj: object) -> object:
    """Strip any external URLs or phone-like PII from nested JSON structures."""
    if isinstance(obj, str):
        cleaned = URL_PATTERN.sub("[local-asset]", obj)
        cleaned = PHONE_PATTERN.sub("138****0000", cleaned)
        return cleaned
    if isinstance(obj, list):
        return [sanitize_text_recursive(x) for x in obj]
    if isinstance(obj, dict):
        return {k: sanitize_text_recursive(v) for k, v in obj.items()}
    return obj


def build_assets_index(mock_seed: MockSeed, cloth_spec: ClothSpec) -> dict:
    """Build pure offline local asset descriptors (color covers & avatars, zero external URLs)."""
    return {
        "cloth_id": cloth_spec.cloth_id,
        "offline_only": True,
        "theme": cloth_spec.theme.model_dump(),
        "covers": [
            {
                "id": f"cover_{item.id}",
                "kind": "procedural_card",
                "background": item.cover_color,
                "accent": item.avatar_color,
                "label": item.tag,
            }
            for item in mock_seed.feed_items
        ],
        "avatars": [
            {
                "id": f"avatar_{item.id}",
                "kind": "monogram_circle",
                "color": item.avatar_color,
                "initial": item.author[:1] if item.author else "M",
            }
            for item in mock_seed.feed_items
        ],
    }


async def run_build_spec(
    run_id: str,
    cloth_id: str | None = None,
    run_dir: Path | None = None,
    client: VolcengineLLMClient | None = None,
) -> tuple[ClothSpec, MockSeed]:
    base_dir = run_dir or (RUNS_DIR / run_id)
    target_cloth_id = cloth_id or run_id
    rec_path = base_dir / "recognition.json"
    recognition = RecognitionReport.model_validate_json(rec_path.read_text(encoding="utf-8"))

    prompt = f"""You are a mobile product architect for Magic Cloth (100% offline deterministic React Native mock apps).
Based on the UI recognition report below, synthesize a clean, sanitized specification AND rich Chinese mock seed data.

Rules:
1. cloth_id MUST be "{target_cloth_id}".
2. NO external URLs (no http:// or https://), NO real personal phone numbers/emails, NO real brand names.
3. Ensure pages cover: feed (route "feed", tab_label "首页"), detail (route "detail"), messages (route "messages", tab_label "消息"), profile (route "profile", tab_label "我的").
4. Include at least 1 sudden ad popup rule in cloth_spec.popups (kind "ad", trigger_type "steps", after_steps 3).
5. Include 4 rich mock feed_items, 3 comments, 4 messages, and a complete user profile in mock_seed.
6. Return STRICT JSON matching:
{{
  "cloth_spec": {{
    "cloth_id": "{target_cloth_id}",
    "display_name": "...",
    "description": "...",
    "version": "0.1.0",
    "default_seed": 42,
    "theme": {{"background": "#F7F8FA", "surface": "#FFFFFF", "primary": "#FF2D55", "secondary": "#111827", "text_primary": "#111827", "text_secondary": "#6B7280", "border": "#E5E7EB"}},
    "tabs": ["feed", "messages", "profile"],
    "pages": [{{"page_id": "...", "route": "feed|detail|messages|profile", "title": "...", "page_type": "...", "tab_label": "首页|null", "components": ["..."], "interactions": ["..."]}}],
    "edges": [{{"from_page_id": "...", "to_page_id": "...", "trigger": "tap"}}],
    "popups": [{{"id": "promo_ad_1", "kind": "ad", "title": "...", "subtitle": "...", "cta_text": "立即领取", "badge_text": "限时福利", "accent_color": "#FF2D55", "trigger_type": "steps", "after_steps": 3, "after_ms": 6000}}]
  }},
  "mock_seed": {{
    "cloth_id": "{target_cloth_id}",
    "default_seed": 42,
    "feed_items": [{{"id": "post-1", "title": "...", "excerpt": "...", "body": "...", "author": "...", "avatar_color": "#FB7185", "cover_color": "#FFE4E6", "tag": "...", "likes": 128, "comments_count": 12}}],
    "comments": [{{"id": "c-1", "author": "...", "content": "...", "time_label": "5分钟前", "likes": 8}}],
    "messages": [{{"id": "m-1", "sender": "...", "avatar_color": "#3B82F6", "preview": "...", "time_label": "2分钟前", "unread": 1}}],
    "profile": {{"nickname": "...", "handle": "@...", "bio": "...", "following": 48, "followers": 1260, "total_likes": 5420}}
  }}
}}

Recognition Report:
{recognition.model_dump_json(indent=2)}
"""

    if client is not None:
        raw_out = await client.chat_structured(
            _SpecSynthesisOutput,
            prompt,
            model=TEXT_CODE_MODEL,
            purpose=f"03_build_spec_{target_cloth_id}",
            max_tokens=4096,
        )
    else:
        async with VolcengineLLMClient() as owned_client:
            raw_out = await owned_client.chat_structured(
                _SpecSynthesisOutput,
                prompt,
                model=TEXT_CODE_MODEL,
                purpose=f"03_build_spec_{target_cloth_id}",
                max_tokens=4096,
            )

    clean_spec = ClothSpec.model_validate(sanitize_text_recursive(raw_out.cloth_spec.model_dump()))
    clean_seed = MockSeed.model_validate(sanitize_text_recursive(raw_out.mock_seed.model_dump()))
    clean_spec.cloth_id = target_cloth_id
    clean_seed.cloth_id = target_cloth_id

    (base_dir / "cloth_spec.json").write_text(
        json.dumps(clean_spec.model_dump(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (base_dir / "mock_seed.json").write_text(
        json.dumps(clean_seed.model_dump(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    assets_index = build_assets_index(clean_seed, clean_spec)
    (base_dir / "assets_index.json").write_text(
        json.dumps(assets_index, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return clean_spec, clean_seed


def main() -> None:
    parser = argparse.ArgumentParser(description="Build sanitized cloth_spec.json and mock_seed.json.")
    parser.add_argument("--run-id", type=str, default="demo_social")
    parser.add_argument("--cloth-id", type=str, default=None)
    args = parser.parse_args()

    spec, seed = asyncio.run(run_build_spec(run_id=args.run_id, cloth_id=args.cloth_id))
    print(
        f"Built spec for {spec.cloth_id}: {len(spec.pages)} pages, "
        f"{len(spec.popups)} popups, {len(seed.feed_items)} feed items."
    )


if __name__ == "__main__":
    main()

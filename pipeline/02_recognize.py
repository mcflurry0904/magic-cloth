"""Stage 02: Concurrent VLM recognition of keyframes using doubao-seed-2-2-turbo-261215."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from pydantic import BaseModel, Field

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common.config import RUNS_DIR, VISION_MODEL  # noqa: E402
from common.llm_client import VolcengineLLMClient  # noqa: E402
from common.models import (  # noqa: E402
    KeyframeItem,
    PageRecognition,
    RecognitionReport,
    SliceManifest,
    ThemeTokens,
    TransitionEdge,
    UIComponentNode,
)


class _SinglePageVLMOutput(BaseModel):
    page_id: str
    page_type: str
    title: str
    summary: str = ""
    theme_tokens: ThemeTokens = Field(default_factory=ThemeTokens)
    components: list[UIComponentNode] = Field(default_factory=list)
    interactive_hotspots: list[str] = Field(default_factory=list)


RECOGNIZE_PROMPT = """Analyze this mobile app screenshot carefully and return STRICT JSON matching this exact schema:
{
  "page_id": "short_snake_case_id (e.g. feed_home, post_detail, promo_popup, messages_list, user_profile)",
  "page_type": "one of: feed, detail, popup_ad, messages, profile, other",
  "title": "short Chinese or English page title",
  "summary": "1 sentence describing visible UI layout and state",
  "theme_tokens": {
    "background": "#HEX",
    "surface": "#HEX",
    "primary": "#HEX",
    "secondary": "#HEX",
    "text_primary": "#HEX",
    "text_secondary": "#HEX",
    "border": "#HEX"
  },
  "components": [
    {"kind": "header|tab_bar|card_list|hero_image|comment_list|modal_popup|message_row|profile_header|button", "label": "short label", "interactive": true, "region": "top|middle|bottom|overlay"}
  ],
  "interactive_hotspots": ["short list of tappable UI elements"]
}
Return ONLY valid JSON with no markdown or extra commentary."""


async def recognize_keyframe(
    client: VolcengineLLMClient,
    sem: asyncio.Semaphore,
    kf: KeyframeItem,
) -> PageRecognition:
    async with sem:
        parsed = await client.chat_structured(
            _SinglePageVLMOutput,
            RECOGNIZE_PROMPT,
            image_paths=[Path(kf.image_path)],
            model=VISION_MODEL,
            purpose=f"02_recognize_{kf.keyframe_id}",
            max_tokens=2048,
        )
        return PageRecognition(
            keyframe_id=kf.keyframe_id,
            image_path=kf.image_path,
            page_id=parsed.page_id,
            page_type=parsed.page_type,
            title=parsed.title,
            summary=parsed.summary,
            theme_tokens=parsed.theme_tokens,
            components=parsed.components,
            interactive_hotspots=parsed.interactive_hotspots,
        )


async def run_recognize(
    run_id: str,
    run_dir: Path | None = None,
    client: VolcengineLLMClient | None = None,
    concurrency: int = 3,
    max_keyframes: int = 6,
) -> RecognitionReport:
    base_dir = run_dir or (RUNS_DIR / run_id)
    manifest_path = base_dir / "slices_manifest.json"
    manifest = SliceManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))

    target_kfs = manifest.keyframes[:max_keyframes]
    sem = asyncio.Semaphore(concurrency)

    if client is not None:
        pages = list(
            await asyncio.gather(*(recognize_keyframe(client, sem, kf) for kf in target_kfs))
        )
    else:
        async with VolcengineLLMClient() as owned_client:
            pages = list(
                await asyncio.gather(
                    *(recognize_keyframe(owned_client, sem, kf) for kf in target_kfs)
                )
            )

    page_by_kf = {p.keyframe_id: p for p in pages}
    edges: list[TransitionEdge] = []
    for tr in manifest.transitions:
        src = page_by_kf.get(tr.from_keyframe_id)
        dst = page_by_kf.get(tr.to_keyframe_id)
        if not src or not dst:
            continue
        trigger = "tap" if tr.trigger_touch else "auto_or_gesture"
        edges.append(
            TransitionEdge(
                from_page_id=src.page_id,
                to_page_id=dst.page_id,
                trigger=trigger,
                touch_norm_x=tr.trigger_touch.norm_x if tr.trigger_touch else None,
                touch_norm_y=tr.trigger_touch.norm_y if tr.trigger_touch else None,
            )
        )

    report = RecognitionReport(run_id=run_id, pages=pages, edges=edges)
    out_path = base_dir / "recognition.json"
    out_path.write_text(json.dumps(report.model_dump(), ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Recognize UI pages and topology via Volcengine VLM.")
    parser.add_argument("--run-id", type=str, default="demo_social")
    parser.add_argument("--concurrency", type=int, default=3)
    args = parser.parse_args()

    report = asyncio.run(run_recognize(run_id=args.run_id, concurrency=args.concurrency))
    print(f"Recognized {len(report.pages)} pages and {len(report.edges)} transition edges -> recognition.json")


if __name__ == "__main__":
    main()

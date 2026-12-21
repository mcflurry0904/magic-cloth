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
from common.fiction import QQ_CONTROLS, QQ_OVERLAYS, messenger_seed  # noqa: E402
from common.llm_client import VolcengineLLMClient  # noqa: E402
from common.models import (  # noqa: E402
    ClothPageSpec,
    ClothSpec,
    MockSeed,
    OverlaySpec,
    PageRecognition,
    RecognitionReport,
    ThemeTokens,
    TransitionEdge,
)


class _SpecSynthesisOutput(BaseModel):
    cloth_spec: ClothSpec
    mock_seed: MockSeed


URL_PATTERN = re.compile(r"https?://\S+|wss?://\S+", flags=re.IGNORECASE)
PHONE_PATTERN = re.compile(r"(?<![#a-fA-F0-9])\d{5,}(?![a-fA-F0-9])")


def sanitize_text_recursive(obj: object) -> object:
    """Strip any external URLs or phone-like PII from nested JSON structures."""
    if isinstance(obj, str):
        cleaned = URL_PATTERN.sub("[local-asset]", obj)
        cleaned = PHONE_PATTERN.sub("虚构-0042", cleaned)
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
        ]
        + [
            {"id": item.id, "kind": "local_badge", "color": item.avatar_color}
            for item in mock_seed.messages
        ],
        "stickers": {"kind": "local_emoji", "sets": ["天气", "动物", "心情"]},
    }


def project_screens(report: RecognitionReport, private: bool) -> list[ClothPageSpec]:
    """Group variants by route. Never propagate free text for the private profile."""
    groups: dict[str, list[PageRecognition]] = {}
    for frame in report.pages:
        if frame.ignore_frame:
            continue
        route = frame.page_id
        if not re.fullmatch(r"[a-z][a-z0-9_]*", route) or (private and route not in QQ_CONTROLS):
            raise ValueError(f"Review unexpected route in {frame.keyframe_id}")
        groups.setdefault(route, []).append(frame)
    pages = []
    for route, frames in groups.items():
        ref = min(
            frames,
            key=lambda f: (
                f.overlay != "none",
                f.input_focused,
                f.state not in {"", "default", "results", "all_results"},
            ),
        )
        if not re.fullmatch(r"kf_\d{1,4}", ref.keyframe_id):
            raise ValueError("Invalid frame id")
        if private:
            title, components = QQ_CONTROLS[route]
            tab = route in {"messages", "contacts"}
        else:
            title = ref.title
            tab = any(f.tab for f in frames)
            components = list(
                dict.fromkeys(
                    f"{c.region} {c.kind} {c.label}" for f in frames for c in f.components
                )
            )
        page = ClothPageSpec(
            page_id=route,
            route=route,
            title=title,
            page_type=route,
            reference_frame=ref.keyframe_id,
            tab_label=title if tab else None,
            input_focused=any(f.input_focused for f in frames),
            components=components,
        )
        for f in frames:
            if (
                f.state
                and f.state not in page.states
                and (
                    not private
                    or f.state
                    in {
                        "default",
                        "focused",
                        "query_entered_suggestion",
                        "results",
                        "all_results",
                        "user_results",
                        "group_results",
                        "emoji_panel",
                        "sticker_panel_open",
                    }
                )
            ):
                page.states.append(f.state)
            if f.overlay != "none" and not any(o.kind == f.overlay for o in page.overlays):
                trigger, items = (
                    QQ_OVERLAYS[f.overlay] if private else (f.trigger, f.interactive_hotspots)
                )
                page.overlays.append(OverlaySpec(kind=f.overlay, trigger=trigger, items=items))
            if not private:
                page.interactions.extend(f.interactive_hotspots)
        if private:
            page.interactions = list(components)
        pages.append(page)
    if not pages:
        raise ValueError("No app frames")
    return pages


def private_spec(report: RecognitionReport, cloth_id: str) -> tuple[ClothSpec, MockSeed]:
    pages = project_screens(report, True)
    routes = {p.route for p in pages}
    edges = []
    for edge in report.edges:
        if edge.from_page_id in routes and edge.to_page_id in routes:
            edges.append(
                TransitionEdge(
                    from_page_id=edge.from_page_id,
                    to_page_id=edge.to_page_id,
                    trigger=edge.trigger.split(":")[0]
                    if edge.trigger.split(":")[0]
                    in {"focus_input", "open_popover", "open_loading", "open_drawer", "select_tab"}
                    else "tap",
                )
            )
    spec = ClothSpec(
        cloth_id=cloth_id,
        display_name="QQ",
        description="消息、找人、搜索与群聊",
        pages=pages,
        tabs=[p.route for p in pages if p.tab_label],
        edges=edges,
        theme=ThemeTokens(
            background="#EFEFF2",
            primary="#0099FF",
            text_primary="#16171A",
            text_secondary="#8E8E93",
        ),
        shared_state=["latestPreview", "latestTime", "sentMessages", "applications", "query"],
    )
    return spec, messenger_seed(cloth_id)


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

    if run_id == "qq" or target_cloth_id == "qq":
        # Fail closed: no raw recognition strings, account IDs or photo paths enter generation.
        clean_spec, clean_seed = private_spec(recognition, target_cloth_id)
    else:
        pages = project_screens(recognition, False)
        prompt = f"""Build a deterministic offline mobile UI specification and fictional Chinese data.
Keep precisely the supplied screens and overlays. No extra ads. Infer shared state keys.
Replace personal content, names, identifiers, and quotes. No URLs. Use only local icons.
Return strict JSON conforming to {_SpecSynthesisOutput.model_json_schema()}.
cloth_id={target_cloth_id}
screens={[p.model_dump() for p in pages]}"""

        async def synthesize(active: VolcengineLLMClient) -> _SpecSynthesisOutput:
            return await active.chat_structured(
                _SpecSynthesisOutput,
                prompt,
                model=TEXT_CODE_MODEL,
                purpose=f"03_build_spec_{target_cloth_id}",
                max_tokens=12000,
            )

        if client is not None:
            raw_out = await synthesize(client)
        else:
            async with VolcengineLLMClient() as owned_client:
                raw_out = await synthesize(owned_client)
        spec = raw_out.cloth_spec
        # The model's sanitized labels are the only prose allowed through.
        # Keep frame bindings and interaction structure independent of its output.
        synthesized = {p.route: p for p in spec.pages}
        for page in pages:
            replacement = synthesized.get(page.route)
            page.title = replacement.title if replacement else page.route
            page.tab_label = page.title if page.tab_label else None
            page.components = replacement.components if replacement else []
            page.interactions = replacement.interactions if replacement else []
            page.states = [state for state in page.states if re.fullmatch(r"[a-z_]{1,40}", state)]
            for overlay in page.overlays:
                other = (
                    next((o for o in replacement.overlays if o.kind == overlay.kind), None)
                    if replacement
                    else None
                )
                overlay.items = other.items if other else []
                overlay.trigger = other.trigger if other else "tap"
        spec.pages = pages
        spec.tabs = [p.route for p in pages if p.tab_label]
        routes = {p.route for p in pages}
        spec.edges = [
            edge.model_copy(
                update={
                    "trigger": edge.trigger.split(":")[0]
                    if re.fullmatch(r"[a-z_]+", edge.trigger.split(":")[0])
                    else "tap"
                }
            )
            for edge in recognition.edges
            if edge.from_page_id in routes and edge.to_page_id in routes
        ]
        clean_spec = ClothSpec.model_validate(sanitize_text_recursive(spec.model_dump()))
        clean_seed = MockSeed.model_validate(
            sanitize_text_recursive(raw_out.mock_seed.model_dump())
        )
        clean_spec.cloth_id = clean_seed.cloth_id = target_cloth_id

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
    parser = argparse.ArgumentParser(
        description="Build sanitized cloth_spec.json and mock_seed.json."
    )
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

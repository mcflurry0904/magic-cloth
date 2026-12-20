"""Stage 05: VLM visual fidelity check comparing original video keyframes vs rendered cloth screenshots."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from pydantic import BaseModel, Field

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common.config import REPORTS_DIR, RUNS_DIR, VISION_MODEL  # noqa: E402
from common.llm_client import VolcengineLLMClient  # noqa: E402
from common.models import (  # noqa: E402
    ClothSpec,
    MockSeed,
    PageVisualDiff,
    RecognitionReport,
    VisualDiffReport,
    VisualIssue,
)

WIDTH = 1080
HEIGHT = 2400

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
    r"C:\Windows\Fonts\arial.ttf",
]


class _SingleVisualDiffOutput(BaseModel):
    layout_score: int = Field(ge=0, le=100)
    color_score: int = Field(ge=0, le=100)
    overall_score: int = Field(ge=0, le=100)
    matched_elements: list[str] = Field(default_factory=list)
    issues: list[VisualIssue] = Field(default_factory=list)


_SingleVisualDiffOutput.model_rebuild()


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    order = FONT_CANDIDATES if bold else FONT_CANDIDATES[1:] + FONT_CANDIDATES[:1]
    for path in order:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def render_static_cloth_screenshots(run_dir: Path, out_dir: Path) -> dict[str, Path]:
    """Fallback static 1080x2400 renderer from cloth_spec.json + mock_seed.json when native APK is blocked."""
    spec = ClothSpec.model_validate_json((run_dir / "cloth_spec.json").read_text(encoding="utf-8"))
    seed = MockSeed.model_validate_json((run_dir / "mock_seed.json").read_text(encoding="utf-8"))
    out_dir.mkdir(parents=True, exist_ok=True)
    theme = spec.theme
    outputs: dict[str, Path] = {}

    def _draw_tabs(draw: ImageDraw.ImageDraw, active: str) -> None:
        top = 2190
        draw.rectangle([0, top, WIDTH, HEIGHT], fill=theme.surface)
        draw.line([(0, top), (WIDTH, top)], fill=theme.border, width=2)
        for key, label, cx in [("feed", "首页", 180), ("messages", "消息", 540), ("profile", "我的", 900)]:
            color = theme.primary if key == active else theme.text_secondary
            draw.rounded_rectangle([cx - 26, top + 34, cx + 26, top + 70], radius=14, fill=color)
            draw.text((cx - 32, top + 90), label, fill=color, font=_load_font(34, bold=(key == active)))

    # 1. Feed screen
    img_feed = Image.new("RGB", (WIDTH, HEIGHT), theme.background)
    d = ImageDraw.Draw(img_feed)
    d.rectangle([0, 0, WIDTH, 210], fill=theme.surface)
    d.line([(0, 210), (WIDTH, 210)], fill=theme.border, width=2)
    d.text((260, 128), "关注", fill=theme.text_secondary, font=_load_font(42))
    d.text((488, 124), "发现", fill=theme.text_primary, font=_load_font(46, bold=True))
    d.rounded_rectangle([498, 192, 578, 204], radius=6, fill=theme.primary)
    d.text((736, 128), "同城", fill=theme.text_secondary, font=_load_font(42))
    for idx, item in enumerate(seed.feed_items[:3]):
        y = 240 + idx * 620
        d.rounded_rectangle([40, y, WIDTH - 40, y + 585], radius=32, fill=theme.surface)
        d.rounded_rectangle([64, y + 24, WIDTH - 64, y + 340], radius=24, fill=item.cover_color)
        d.rounded_rectangle([92, y + 264, 290, y + 316], radius=22, fill="#FFFFFF")
        d.text((118, y + 274), item.tag[:6], fill=theme.text_primary, font=_load_font(28, bold=True))
        d.text((76, y + 368), item.title[:22], fill=theme.text_primary, font=_load_font(40, bold=True))
        d.text((76, y + 430), item.excerpt[:28], fill=theme.text_secondary, font=_load_font(30))
        d.ellipse([76, y + 498, 132, y + 554], fill=item.avatar_color)
        d.text((148, y + 506), item.author[:10], fill=theme.text_primary, font=_load_font(32, bold=True))
        d.rounded_rectangle([830, y + 496, 1000, y + 554], radius=28, fill="#F3F4F6")
        d.text((866, y + 508), f"♡ {item.likes}", fill=theme.text_secondary, font=_load_font(32, bold=True))
    _draw_tabs(d, "feed")
    p_feed = out_dir / "rendered_feed.png"
    img_feed.save(p_feed)
    outputs["feed"] = p_feed

    # 2. Detail screen
    img_detail = Image.new("RGB", (WIDTH, HEIGHT), theme.surface)
    d = ImageDraw.Draw(img_detail)
    first = seed.feed_items[0]
    d.rectangle([0, 0, WIDTH, 210], fill=theme.surface)
    d.line([(0, 210), (WIDTH, 210)], fill=theme.border, width=2)
    d.text((54, 126), "←", fill=theme.text_primary, font=_load_font(52, bold=True))
    d.ellipse([156, 126, 224, 194], fill=first.avatar_color)
    d.text((246, 138), first.author[:12], fill=theme.text_primary, font=_load_font(38, bold=True))
    d.rounded_rectangle([840, 128, 1020, 192], radius=32, fill="#FFF1F2", outline=theme.primary, width=3)
    d.text((878, 142), "+ 关注", fill=theme.primary, font=_load_font(32, bold=True))
    d.rounded_rectangle([44, 244, WIDTH - 44, 980], radius=32, fill=first.cover_color)
    d.text((52, 1024), first.title[:22], fill=theme.text_primary, font=_load_font(46, bold=True))
    d.text((52, 1106), first.body[:32], fill=theme.text_secondary, font=_load_font(34))
    d.line([(48, 1240), (WIDTH - 48, 1240)], fill=theme.border, width=2)
    d.text((52, 1276), f"共 {len(seed.comments)} 条评论", fill=theme.text_primary, font=_load_font(36, bold=True))
    for idx, c in enumerate(seed.comments[:3]):
        y = 1356 + idx * 190
        d.rounded_rectangle([48, y, WIDTH - 48, y + 164], radius=22, fill=theme.background)
        d.text((80, y + 24), c.author[:10], fill=theme.text_primary, font=_load_font(34, bold=True))
        d.text((80, y + 84), c.content[:30], fill=theme.text_secondary, font=_load_font(30))
    d.rectangle([0, 2194, WIDTH, HEIGHT], fill=theme.surface)
    d.line([(0, 2194), (WIDTH, 2194)], fill=theme.border, width=2)
    d.rounded_rectangle([48, 2232, 760, 2328], radius=48, fill="#F3F4F6")
    d.text((92, 2262), "写下你的评论...", fill="#9CA3AF", font=_load_font(34))
    d.rounded_rectangle([800, 2232, 1032, 2328], radius=48, fill="#FFF1F2")
    d.text((846, 2260), f"♥ {first.likes + 1}", fill=theme.primary, font=_load_font(36, bold=True))
    p_detail = out_dir / "rendered_detail.png"
    img_detail.save(p_detail)
    outputs["detail"] = p_detail

    # 3. Messages screen
    img_msg = Image.new("RGB", (WIDTH, HEIGHT), theme.background)
    d = ImageDraw.Draw(img_msg)
    d.rectangle([0, 0, WIDTH, 210], fill=theme.surface)
    d.line([(0, 210), (WIDTH, 210)], fill=theme.border, width=2)
    d.text((480, 128), "消息", fill=theme.text_primary, font=_load_font(46, bold=True))
    for idx, m in enumerate(seed.messages[:4]):
        y = 244 + idx * 212
        d.rounded_rectangle([36, y, WIDTH - 36, y + 188], radius=28, fill=theme.surface)
        d.ellipse([72, y + 40, 180, y + 148], fill=m.avatar_color)
        d.text((216, y + 42), m.sender[:12], fill=theme.text_primary, font=_load_font(40, bold=True))
        d.text((216, y + 106), m.preview[:24], fill=theme.text_secondary, font=_load_font(32))
        d.text((870, y + 44), m.time_label[:8], fill="#9CA3AF", font=_load_font(28))
        if m.unread > 0:
            d.ellipse([936, y + 104, 994, y + 162], fill=theme.primary)
            d.text((955, y + 112), str(m.unread), fill="#FFFFFF", font=_load_font(30, bold=True))
    _draw_tabs(d, "messages")
    p_msg = out_dir / "rendered_messages.png"
    img_msg.save(p_msg)
    outputs["messages"] = p_msg

    # 4. Profile screen
    img_prof = Image.new("RGB", (WIDTH, HEIGHT), theme.background)
    d = ImageDraw.Draw(img_prof)
    prof = seed.profile
    d.rectangle([0, 0, WIDTH, 660], fill=theme.secondary)
    d.ellipse([64, 180, 244, 360], fill=theme.primary, outline="#FFFFFF", width=6)
    d.text((284, 206), prof.nickname[:12], fill="#FFFFFF", font=_load_font(50, bold=True))
    d.text((284, 282), prof.handle[:24], fill="#9CA3AF", font=_load_font(32))
    d.text((64, 412), prof.bio[:30], fill="#E5E7EB", font=_load_font(34))
    for val, lbl, x in [
        (str(prof.following), "关注", 140),
        (str(prof.followers), "粉丝", 460),
        (str(prof.total_likes), "获赞", 780),
    ]:
        d.text((x, 510), val, fill="#FFFFFF", font=_load_font(44, bold=True))
        d.text((x, 570), lbl, fill="#9CA3AF", font=_load_font(30))
    for idx, item in enumerate(seed.feed_items[:4]):
        col = idx % 2
        row = idx // 2
        x = 36 + col * 520
        y = 720 + row * 516
        d.rounded_rectangle([x, y, x + 488, y + 484], radius=28, fill=theme.surface)
        d.rounded_rectangle([x + 18, y + 18, x + 470, y + 360], radius=22, fill=item.cover_color)
        d.text((x + 28, y + 392), item.title[:12], fill=theme.text_primary, font=_load_font(34, bold=True))
    _draw_tabs(d, "profile")
    p_prof = out_dir / "rendered_profile.png"
    img_prof.save(p_prof)
    outputs["profile"] = p_prof

    return outputs


VISUAL_DIFF_PROMPT = """You are a senior mobile UI Visual QA Judge.
Image 1 is the ORIGINAL target mobile app keyframe.
Image 2 is the RENDERED Magic Cloth screenshot for page "{page_name}".

Compare layout structure, color palette, typography hierarchy, and interactive components.
Return STRICT JSON matching:
{{
  "layout_score": 0-100,
  "color_score": 0-100,
  "overall_score": 0-100,
  "matched_elements": ["short list of well-matched UI elements"],
  "issues": [
    {{
      "element": "element name",
      "severity": "low|medium|high",
      "description": "short concise difference",
      "fix_suggestion": "short actionable RN StyleSheet/component fix"
    }}
  ]
}}
Return ONLY valid JSON."""


async def compare_page_pair(
    client: VolcengineLLMClient,
    sem: asyncio.Semaphore,
    page_name: str,
    original_path: Path,
    rendered_path: Path,
) -> PageVisualDiff:
    async with sem:
        parsed = await client.chat_structured(
            _SingleVisualDiffOutput,
            VISUAL_DIFF_PROMPT.format(page_name=page_name),
            image_paths=[original_path, rendered_path],
            model=VISION_MODEL,
            purpose=f"05_visual_check_{page_name}",
            max_tokens=3072,
        )
        return PageVisualDiff(
            page_name=page_name,
            original_image=str(original_path),
            rendered_image=str(rendered_path),
            layout_score=parsed.layout_score,
            color_score=parsed.color_score,
            overall_score=parsed.overall_score,
            matched_elements=parsed.matched_elements,
            issues=parsed.issues,
        )


def format_markdown_report(report: VisualDiffReport) -> str:
    lines = [
        f"# Visual QA Report — `{report.cloth_id}`",
        "",
        f"- **Run ID**: `{report.run_id}`",
        f"- **Capture Source**: `{report.capture_source}`",
        f"- **Average Overall Fidelity Score**: **{report.average_overall_score:.1f} / 100**",
        "",
        "## Page-by-Page Scores",
        "",
        "| Page | Layout | Color | Overall | Issues |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for p in report.pages:
        lines.append(
            f"| `{p.page_name}` | {p.layout_score} | {p.color_score} | **{p.overall_score}** | {len(p.issues)} |"
        )
    lines.append("")
    lines.append("## Detailed Findings")
    for p in report.pages:
        lines.append("")
        lines.append(f"### `{p.page_name}` (Overall: {p.overall_score}/100)")
        if p.matched_elements:
            lines.append("- **Matched**: " + ", ".join(p.matched_elements))
        if p.issues:
            lines.append("- **Differences & Fix Suggestions**:")
            for issue in p.issues:
                lines.append(
                    f"  - `[{issue.severity.upper()}]` **{issue.element}**: {issue.description}"
                    + (f" — *Fix*: {issue.fix_suggestion}" if issue.fix_suggestion else "")
                )
        else:
            lines.append("- **Differences**: None reported.")
    lines.append("")
    return "\n".join(lines)


def pair_keyframes_with_screenshots(
    run_dir: Path,
    screenshots: dict[str, Path],
) -> list[tuple[str, Path, Path]]:
    rec = RecognitionReport.model_validate_json((run_dir / "recognition.json").read_text(encoding="utf-8"))
    pairs: list[tuple[str, Path, Path]] = []
    used_types: set[str] = set()

    for page in rec.pages:
        ptype = page.page_type.lower().strip()
        if ptype in screenshots and ptype not in used_types:
            orig = Path(page.image_path)
            if orig.exists():
                pairs.append((ptype, orig, screenshots[ptype]))
                used_types.add(ptype)

    # Fallback pairing by order if recognition page_type labels differed slightly
    if not pairs and rec.pages:
        for (route, shot), page in zip(screenshots.items(), rec.pages):
            orig = Path(page.image_path)
            if orig.exists():
                pairs.append((route, orig, shot))

    return pairs[:4]


async def run_visual_check(
    run_id: str,
    *,
    run_dir: Path | None = None,
    reports_dir: Path | None = None,
    screenshots_dir: Path | None = None,
    capture_source: str = "android_emulator",
    client: VolcengineLLMClient | None = None,
) -> VisualDiffReport:
    base_run = run_dir or (RUNS_DIR / run_id)
    target_reports = reports_dir or REPORTS_DIR
    shots_dir = screenshots_dir or (base_run / "screenshots")

    screenshots: dict[str, Path] = {}
    for route in ("feed", "detail", "messages", "profile"):
        for prefix in ("android_", "web_", "rendered_"):
            cand = shots_dir / f"{prefix}{route}.png"
            if cand.exists():
                screenshots[route] = cand
                break

    if not screenshots:
        capture_source = "static_cloth_renderer_fallback"
        screenshots = render_static_cloth_screenshots(base_run, shots_dir)

    pairs = pair_keyframes_with_screenshots(base_run, screenshots)
    if not pairs:
        raise RuntimeError(f"No valid (original, rendered) image pairs found in {base_run}")

    sem = asyncio.Semaphore(2)
    if client is not None:
        diffs = list(
            await asyncio.gather(
                *(compare_page_pair(client, sem, name, orig, rend) for name, orig, rend in pairs)
            )
        )
    else:
        async with VolcengineLLMClient() as owned_client:
            diffs = list(
                await asyncio.gather(
                    *(
                        compare_page_pair(owned_client, sem, name, orig, rend)
                        for name, orig, rend in pairs
                    )
                )
            )

    avg_score = round(sum(d.overall_score for d in diffs) / max(1, len(diffs)), 2)
    report = VisualDiffReport(
        run_id=run_id,
        cloth_id=run_id,
        capture_source=capture_source,
        average_overall_score=avg_score,
        pages=diffs,
    )

    (base_run / "visual_diff.json").write_text(
        json.dumps(report.model_dump(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    target_reports.mkdir(parents=True, exist_ok=True)
    (target_reports / "visual_check.md").write_text(
        format_markdown_report(report),
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Run VLM visual fidelity diff check.")
    parser.add_argument("--run-id", type=str, default="demo_social")
    parser.add_argument("--capture-source", type=str, default="android_emulator")
    args = parser.parse_args()

    report = asyncio.run(run_visual_check(run_id=args.run_id, capture_source=args.capture_source))
    print(
        f"Visual QA finished for {report.cloth_id}: avg score {report.average_overall_score}/100 "
        f"across {len(report.pages)} pages ({report.capture_source})."
    )


if __name__ == "__main__":
    main()

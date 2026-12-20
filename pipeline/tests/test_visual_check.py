"""Offline mock unit tests for Milestone 4 visual check (05_visual_check.py)."""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

import httpx
from PIL import Image

from common.llm_client import VolcengineLLMClient
from common.models import (
    ClothSpec,
    MockFeedItem,
    MockSeed,
    PageRecognition,
    RecognitionReport,
)

PIPELINE_DIR = Path(__file__).resolve().parent.parent


def _load_stage05():
    mod_name = "05_visual_check"
    spec = importlib.util.spec_from_file_location(mod_name, PIPELINE_DIR / f"{mod_name}.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules[mod_name] = mod
    spec.loader.exec_module(mod)
    return mod


async def test_visual_check_generates_json_and_markdown_with_mocks(tmp_path: Path) -> None:
    s05 = _load_stage05()
    run_dir = tmp_path / "run_demo"
    kf_dir = run_dir / "keyframes"
    kf_dir.mkdir(parents=True)

    kf_feed = kf_dir / "kf_01.png"
    kf_detail = kf_dir / "kf_02.png"
    Image.new("RGB", (270, 600), "#F7F8FA").save(kf_feed)
    Image.new("RGB", (270, 600), "#FFFFFF").save(kf_detail)

    spec = ClothSpec(cloth_id="demo_social", display_name="灵感社区", description="测试")
    seed = MockSeed(
        cloth_id="demo_social",
        feed_items=[
            MockFeedItem(id="p1", title="标题", excerpt="摘要", body="正文", author="林微光")
        ],
    )
    (run_dir / "cloth_spec.json").write_text(spec.model_dump_json(indent=2), encoding="utf-8")
    (run_dir / "mock_seed.json").write_text(seed.model_dump_json(indent=2), encoding="utf-8")

    rec = RecognitionReport(
        run_id="demo_social",
        pages=[
            PageRecognition(
                keyframe_id="kf_01",
                image_path=str(kf_feed),
                page_id="feed_home",
                page_type="feed",
                title="发现",
            ),
            PageRecognition(
                keyframe_id="kf_02",
                image_path=str(kf_detail),
                page_id="post_detail",
                page_type="detail",
                title="详情",
            ),
        ],
    )
    (run_dir / "recognition.json").write_text(rec.model_dump_json(indent=2), encoding="utf-8")

    def mock_vlm(request: httpx.Request) -> httpx.Response:
        reply = {
            "layout_score": 88,
            "color_score": 92,
            "overall_score": 90,
            "matched_elements": ["顶部导航栏", "卡片列表", "底部3Tab栏"],
            "issues": [
                {
                    "element": "卡片阴影",
                    "severity": "low",
                    "description": "圆角投影略浅",
                    "fix_suggestion": "增加 elevation: 2",
                }
            ],
        }
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    reports_dir = tmp_path / "reports"
    async with VolcengineLLMClient(
        api_key="mock-key",
        usage_path=tmp_path / "usage.json",
        transport=httpx.MockTransport(mock_vlm),
    ) as client:
        report = await s05.run_visual_check(
            "demo_social",
            run_dir=run_dir,
            reports_dir=reports_dir,
            client=client,
        )

    assert report.average_overall_score == 90.0
    assert len(report.pages) == 2
    assert (run_dir / "visual_diff.json").exists()
    md = (reports_dir / "visual_check.md").read_text(encoding="utf-8")
    assert "90.0 / 100" in md
    assert "卡片阴影" in md


async def test_visual_check_reads_bare_adb_screenshots_and_prompt_rules(tmp_path: Path) -> None:
    s05 = _load_stage05()
    assert "IGNORE OS SYSTEM CHROME CONTENT" in s05.VISUAL_DIFF_PROMPT
    assert "ALLOW DESENSITIZED MOCK COPY REPLACEMENT" in s05.VISUAL_DIFF_PROMPT

    run_dir = tmp_path / "run_adb"
    kf_dir = run_dir / "keyframes"
    shots_dir = run_dir / "screenshots"
    kf_dir.mkdir(parents=True)
    shots_dir.mkdir(parents=True)

    kf_feed = kf_dir / "kf_01.png"
    Image.new("RGB", (270, 600), "#F7F8FA").save(kf_feed)
    Image.new("RGB", (270, 600), "#F7F8FA").save(shots_dir / "feed.png")

    rec = RecognitionReport(
        run_id="demo_social",
        pages=[
            PageRecognition(
                keyframe_id="kf_01",
                image_path=str(kf_feed),
                page_id="feed_home",
                page_type="feed",
                title="发现",
            ),
        ],
    )
    (run_dir / "recognition.json").write_text(rec.model_dump_json(indent=2), encoding="utf-8")

    def mock_vlm(request: httpx.Request) -> httpx.Response:
        reply = {
            "layout_score": 92,
            "color_score": 94,
            "overall_score": 93,
            "matched_elements": ["顶部导航栏", "信息流卡片"],
            "issues": [],
        }
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    reports_dir = tmp_path / "reports"
    async with VolcengineLLMClient(
        api_key="mock-key",
        usage_path=tmp_path / "usage.json",
        transport=httpx.MockTransport(mock_vlm),
    ) as client:
        report = await s05.run_visual_check(
            "demo_social",
            run_dir=run_dir,
            reports_dir=reports_dir,
            client=client,
        )

    assert report.capture_source == "android_emulator_adb"
    assert report.pages[0].rendered_image.endswith("feed.png")
    md = (reports_dir / "visual_check.md").read_text(encoding="utf-8")
    assert "`android_emulator_adb`" in md

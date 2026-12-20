"""Offline mock unit tests for Milestone 2 pipeline scripts (00 -> 03, zero real API calls)."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import httpx
import numpy as np
from PIL import Image

from common.llm_client import VolcengineLLMClient
from common.models import KeyframeItem, SliceManifest, TouchPoint, TransitionClip

PIPELINE_DIR = Path(__file__).resolve().parent.parent


def _load_stage(filename: str):
    import sys

    mod_name = filename.replace(".py", "")
    spec = importlib.util.spec_from_file_location(mod_name, PIPELINE_DIR / filename)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules[mod_name] = mod
    spec.loader.exec_module(mod)
    return mod


def test_stage00_renders_expected_dimensions() -> None:
    s00 = _load_stage("00_gen_sample_video.py")
    frame = s00.render_frame(0, fps=15)
    assert frame.size == (1080, 2400)
    popup_frame = s00.render_frame(int(13.0 * 15), fps=15)
    assert popup_frame.size == (1080, 2400)


def test_stage01_detects_transient_red_touch_and_segments_plateaus() -> None:
    s01 = _load_stage("01_slice.py")
    base = np.full((600, 270, 3), 245, dtype=np.uint8)
    with_dot = base.copy()
    yy, xx = np.ogrid[:600, :270]
    mask = (xx - 135) ** 2 + (yy - 300) ** 2 <= 12**2
    with_dot[mask] = [250, 35, 45]

    hit = s01.detect_transient_red_touch(with_dot, base, full_w=1080, full_h=2400)
    assert hit is not None
    cx, cy, conf = hit
    assert abs(cx - 540) <= 15
    assert abs(cy - 1200) <= 15
    assert conf > 0.7

    # Static red dot present in both frames must NOT be flagged as transient touch
    assert s01.detect_transient_red_touch(with_dot, with_dot, full_w=1080, full_h=2400) is None

    # Plateau segmentation on 2 distinct scenes
    scene_a = np.full((600, 270, 3), 240, dtype=np.uint8)
    scene_b = np.full((600, 270, 3), 40, dtype=np.uint8)
    frames = [scene_a] * 12 + [scene_b] * 12
    picks = s01.segment_stable_keyframes(frames, fps=15.0)
    assert len(picks) == 2


async def test_stage02_and_03_with_mocked_volcengine(tmp_path: Path) -> None:
    s02 = _load_stage("02_recognize.py")
    s03 = _load_stage("03_build_spec.py")

    run_dir = tmp_path / "demo_run"
    kf_dir = run_dir / "keyframes"
    kf_dir.mkdir(parents=True)
    kf1 = kf_dir / "kf_01.png"
    kf2 = kf_dir / "kf_02.png"
    Image.new("RGB", (270, 600), "#FFFFFF").save(kf1)
    Image.new("RGB", (270, 600), "#111827").save(kf2)

    manifest = SliceManifest(
        run_id="demo_run",
        source_video="sample.mp4",
        width=1080,
        height=2400,
        fps=15.0,
        duration_sec=10.0,
        keyframes=[
            KeyframeItem(
                keyframe_id="kf_01",
                frame_index=10,
                timestamp_sec=0.67,
                image_path=str(kf1),
                width=270,
                height=600,
                segment_start_sec=0.0,
                segment_end_sec=4.0,
            ),
            KeyframeItem(
                keyframe_id="kf_02",
                frame_index=80,
                timestamp_sec=5.33,
                image_path=str(kf2),
                width=270,
                height=600,
                segment_start_sec=4.5,
                segment_end_sec=9.5,
            ),
        ],
        touch_points=[
            TouchPoint(timestamp_sec=4.1, frame_index=61, x=540, y=800, norm_x=0.5, norm_y=0.333)
        ],
        transitions=[
            TransitionClip(
                clip_id="tr_01",
                from_keyframe_id="kf_01",
                to_keyframe_id="kf_02",
                start_sec=3.8,
                end_sec=4.8,
                clip_path="tr_01.mp4",
                trigger_touch=TouchPoint(
                    timestamp_sec=4.1, frame_index=61, x=540, y=800, norm_x=0.5, norm_y=0.333
                ),
            )
        ],
    )
    (run_dir / "slices_manifest.json").write_text(manifest.model_dump_json(indent=2), encoding="utf-8")

    # Mock transport for stage 02
    def vlm_handler(request: httpx.Request) -> httpx.Response:
        reply = {
            "page_id": "feed_home",
            "page_type": "feed",
            "title": "发现首页",
            "summary": "社交信息流列表",
            "theme_tokens": {"primary": "#FF2D55"},
            "components": [{"kind": "card_list", "label": "推荐卡片", "interactive": True, "region": "middle"}],
            "interactive_hotspots": ["推荐卡片", "点赞按钮"],
        }
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    async with VolcengineLLMClient(
        api_key="mock-key",
        usage_path=tmp_path / "usage.json",
        transport=httpx.MockTransport(vlm_handler),
    ) as client:
        rec = await s02.run_recognize("demo_run", run_dir=run_dir, client=client)
        assert len(rec.pages) == 2
        assert len(rec.edges) == 1

    # Mock transport for stage 03 (also checks URL sanitization!)
    def spec_handler(request: httpx.Request) -> httpx.Response:
        reply = {
            "cloth_spec": {
                "cloth_id": "demo_social",
                "display_name": "灵感社区",
                "description": "离线社交布匹 https://leaked.example.com",
                "pages": [
                    {"page_id": "feed", "route": "feed", "title": "发现", "page_type": "feed", "tab_label": "首页"}
                ],
                "popups": [
                    {"id": "ad1", "kind": "ad", "title": "福利", "subtitle": "测试", "after_steps": 3}
                ],
            },
            "mock_seed": {
                "cloth_id": "demo_social",
                "feed_items": [
                    {
                        "id": "p1",
                        "title": "日光书店",
                        "excerpt": "联系 13912345678",
                        "body": "内容",
                        "author": "林微光",
                    }
                ],
            },
        }
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    async with VolcengineLLMClient(
        api_key="mock-key",
        usage_path=tmp_path / "usage.json",
        transport=httpx.MockTransport(spec_handler),
    ) as client:
        spec, seed = await s03.run_build_spec(
            "demo_run", cloth_id="demo_social", run_dir=run_dir, client=client
        )
        assert "https://" not in spec.description
        assert "13912345678" not in seed.feed_items[0].excerpt
        assert (run_dir / "assets_index.json").exists()

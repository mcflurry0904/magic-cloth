"""Regression coverage for no-touch recordings, private projection and live-only QA."""

import asyncio
import base64
import importlib
import json
from io import BytesIO

import httpx
import numpy as np
import pytest
from PIL import Image

from common.llm_client import BudgetExceededError, VolcengineLLMClient
from common.models import (
    ClothPageSpec,
    ClothSpec,
    KeyframeItem,
    PageRecognition,
    RecognitionReport,
    SliceManifest,
)

slice_video = importlib.import_module("01_slice")
recognize = importlib.import_module("02_recognize")
build = importlib.import_module("03_build_spec")
weave = importlib.import_module("04_weave_agents")
qa = importlib.import_module("05_visual_check")


async def test_opt_in_limit_and_strict_offline(tmp_path, monkeypatch):
    file = tmp_path / "usage.json"
    monkeypatch.delenv("VOLCENGINE_MAX_CALLS", raising=False)
    file.write_text(json.dumps({"total_calls": 50, "budget_limit": 50}))
    mock = httpx.MockTransport(
        lambda r: httpx.Response(200, json={"choices": [{"message": {"content": "ok"}}]})
    )
    async with VolcengineLLMClient(api_key="test", transport=mock, usage_path=file) as client:
        assert await client.chat_text("hi") == "ok"
        assert client.get_usage_summary()["total_calls"] == 51
        assert client.get_usage_summary()["budget_limit"] is None
    monkeypatch.setenv("VOLCENGINE_MAX_CALLS", "51")
    with pytest.raises(BudgetExceededError):
        await VolcengineLLMClient(api_key="test", transport=mock, usage_path=file).chat_text("hi")
    monkeypatch.delenv("VOLCENGINE_MAX_CALLS")
    monkeypatch.setenv("MAGIC_CLOTH_OFFLINE", "1")
    with pytest.raises(BudgetExceededError):
        await VolcengineLLMClient(api_key="test", usage_path=file).chat_text("hi")
    assert json.loads(file.read_text())["total_calls"] == 51


def test_nav_only_cut_dedup_and_dynamic_cap():
    first = np.full((240, 108, 3), 255, dtype=np.uint8)
    other = first.copy()
    other[209:225, :36] = 0
    assert (
        len(slice_video.segment_stable_keyframes([first] * 9 + [other] * 9 + [first] * 9, 10)) == 2
    )
    frames = [np.full_like(first, i) for i in range(0, 255, 10)]
    assert 1 <= len(slice_video.segment_stable_keyframes(frames, 10, max_keyframes=4)) <= 4
    with pytest.raises(ValueError):
        slice_video.segment_stable_keyframes(frames, 10, max_keyframes=0)


def test_private_projection_discards_free_text_and_ignores_system(tmp_path):
    canary = "DO_NOT_COPY_" + "0" * 9
    pages = []
    for i, route in enumerate(
        ["messages", "messages", "search", "chat", "contacts", "add_friend", "system"]
    ):
        pages.append(
            PageRecognition(
                keyframe_id=f"kf_{i:02}",
                image_path=canary,
                title=canary,
                summary=canary,
                page_id=route,
                page_type=canary,
                ignore_frame=route == "system",
                interactive_hotspots=[canary],
                trigger=canary,
                overlay={0: "popover", 2: "loading", 3: "drawer"}.get(i, "none"),
                state=canary,
                components=[{"kind": canary, "label": canary, "region": canary}],
            )
        )
    spec, data = build.private_spec(RecognitionReport(run_id="qq", pages=pages), "qq")
    assert len(spec.pages) == 5
    assert spec.pages[0].reference_frame == "kf_01"
    assert [o.kind for p in spec.pages for o in p.overlays] == ["popover", "loading", "drawer"]
    assert canary not in spec.model_dump_json() + data.model_dump_json()
    assert recognize.infer_trigger(pages[1], pages[0]).startswith("open_popover")
    assert canary not in json.dumps(build.build_assets_index(data, spec))
    assert "虚构" in data.profile.handle


def test_arbitrary_routes_and_exact_frame_pairing(tmp_path):
    routes = ["garden", "map", "cart", "details", "filters", "order", "support"]
    pages = [
        ClothPageSpec(page_id=r, route=r, page_type="other", title=r, reference_frame=f"kf_{i}")
        for i, r in enumerate(routes)
    ]
    spec = ClothSpec(cloth_id="shop", display_name="花园", description="", pages=pages)
    rec = RecognitionReport(
        run_id="shop",
        pages=[
            PageRecognition(
                keyframe_id=p.reference_frame,
                page_id=p.route,
                page_type="other",
                title="",
                image_path=str(tmp_path / (p.route + ".png")),
            )
            for p in pages
        ],
    )
    for frame in rec.pages:
        (tmp_path / (frame.page_id + ".png")).touch()
    (tmp_path / "recognition.json").write_text(rec.model_dump_json(), encoding="utf8")
    (tmp_path / "cloth_spec.json").write_text(spec.model_dump_json(), encoding="utf8")
    pairs = qa.pair_keyframes_with_screenshots(
        tmp_path, {r: tmp_path / r for r in reversed(routes)}
    )
    assert len(pairs) == 7 and all(orig.stem == name for name, orig, _ in pairs)
    assert "GardenView" in weave.render_types_ts(spec)
    assert "FeedView" not in weave.render_cloth_index_ts(spec)
    assert "SupportView" in weave.render_cloth_index_ts(spec)
    with pytest.raises(ValueError):
        weave.route_to_name("../escape")


async def test_vision_payload_and_private_report(tmp_path):
    image = tmp_path / "target.png"
    Image.new("RGB", (500, 2000), "#EFEFFF").save(image)

    def handler(request):
        payload = json.loads(request.content)
        assert payload["model"] == "doubao-seed-2-2-turbo-261215"
        assert payload["max_tokens"] >= 8192
        assert payload["thinking"]["type"] == "disabled"
        assert request.extensions["timeout"]["read"] == 240
        pictures = payload["messages"][1]["content"][1:]
        assert len(pictures) == 2
        for part in pictures:
            with Image.open(
                BytesIO(base64.b64decode(part["image_url"]["url"].split(",")[1]))
            ) as pic:
                assert pic.size == (240, 960)
        reply = {
            "layout_score": 70,
            "color_score": 84,
            "overall_score": 78,
            "matched_elements": ["PRIVATE"],
            "issues": [{"element": "PRIVATE", "severity": "high", "description": "PRIVATE"}],
        }
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    async with VolcengineLLMClient(
        api_key="test", transport=httpx.MockTransport(handler), usage_path=tmp_path / "calls.json"
    ) as client:
        page = await qa.compare_page_pair(client, asyncio.Semaphore(1), "search", image, image)
    report = qa.VisualDiffReport(
        run_id="qq",
        cloth_id="qq",
        capture_source="android_emulator_adb",
        average_overall_score=78,
        pages=[page],
    )
    assert "PRIVATE" not in qa.format_markdown_report(report)
    assert page.issues[0].severity == "high"


async def test_system_frame_and_ime_removed(tmp_path):
    target = tmp_path / "frame.png"
    Image.new("RGB", (20, 30)).save(target)
    frames = [
        KeyframeItem(
            keyframe_id=f"kf_{i:02}",
            frame_index=i,
            timestamp_sec=i,
            image_path=str(target),
            width=20,
            height=30,
            segment_start_sec=i,
            segment_end_sec=i + 1,
            system_candidate=i == 0,
        )
        for i in range(2)
    ]
    manifest = SliceManifest(
        run_id="sample",
        source_video="sample.mp4",
        width=20,
        height=30,
        fps=1,
        duration_sec=2,
        keyframes=frames,
    )
    (tmp_path / "slices_manifest.json").write_text(manifest.model_dump_json(), encoding="utf8")

    def handler(request):
        payload = json.loads(request.content)
        assert payload["max_tokens"] >= 8192
        reply = {"page_id": "compose", "components": [{"kind": "keyboard"}, {"kind": "text_input"}]}
        if "初筛" in payload["messages"][1]["content"][0]["text"]:
            reply = {"ignore_frame": True, "state": "control_center"}
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply)}}]})

    async with VolcengineLLMClient(
        api_key="test", transport=httpx.MockTransport(handler), usage_path=tmp_path / "calls.json"
    ) as client:
        result = await recognize.run_recognize("sample", tmp_path, client)
    assert len(result.pages) == len(result.ignored_frames) == 1
    assert result.pages[0].input_focused
    assert [node.kind for node in result.pages[0].components] == ["text_input"]
    assert result.ignored_frames[0].ignore_frame

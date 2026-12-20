"""Offline mock unit tests for Milestone 3 multi-agent weaver (04_weave_agents.py)."""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

import httpx

from common.llm_client import VolcengineLLMClient
from common.models import ClothSpec, MockFeedItem, MockSeed
from common.redline_gate import scan_directory

PIPELINE_DIR = Path(__file__).resolve().parent.parent


def _load_stage04():
    mod_name = "04_weave_agents"
    spec = importlib.util.spec_from_file_location(mod_name, PIPELINE_DIR / f"{mod_name}.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules[mod_name] = mod
    spec.loader.exec_module(mod)
    return mod


async def test_weave_agents_generates_clean_cloth_with_mocks(tmp_path: Path) -> None:
    s04 = _load_stage04()

    run_dir = tmp_path / "run_demo"
    run_dir.mkdir()
    spec = ClothSpec(cloth_id="mock_social", display_name="模拟社区", description="测试布匹")
    seed = MockSeed(
        cloth_id="mock_social",
        feed_items=[
            MockFeedItem(id="p1", title="标题1", excerpt="摘要", body="正文", author="作者")
        ],
    )
    (run_dir / "cloth_spec.json").write_text(spec.model_dump_json(indent=2), encoding="utf-8")
    (run_dir / "mock_seed.json").write_text(seed.model_dump_json(indent=2), encoding="utf-8")

    cloths_dir = tmp_path / "cloths"
    cloths_dir.mkdir()
    (cloths_dir / "index.ts").write_text(
        "import { registerCloth } from '../host/registry';\n", encoding="utf-8"
    )

    def mock_handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        user_msg = body["messages"][1]["content"]
        if "WeaveBlueprint" in user_msg:
            bp = {
                "cloth_id": "mock_social",
                "display_name": "模拟社区",
                "description": "测试布匹",
                "screens": [
                    {"screen_name": "FeedView", "route": "feed", "title": "发现", "design_notes": "feed"},
                    {"screen_name": "DetailView", "route": "detail", "title": "详情", "design_notes": "detail"},
                    {"screen_name": "MessagesView", "route": "messages", "title": "消息", "design_notes": "msg"},
                    {"screen_name": "ProfileView", "route": "profile", "title": "我的", "design_notes": "profile"},
                ],
            }
            content = json.dumps(bp)
        else:
            screen_name = "FeedView"
            for cand in ("FeedView", "DetailView", "MessagesView", "ProfileView"):
                if f"screens/{cand}.tsx" in user_msg:
                    screen_name = cand
                    break
            props_name = f"{screen_name}Props"
            content = (
                "```tsx\n"
                "import React from 'react';\n"
                "import { View, Text } from 'react-native';\n"
                f"import type {{ {props_name} }} from '../types';\n"
                f"export function {screen_name}(_props: {props_name}): React.JSX.Element {{\n"
                f"  return <View><Text>{screen_name}</Text></View>;\n"
                "}\n"
                "```"
            )
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    async with VolcengineLLMClient(
        api_key="mock-key",
        usage_path=tmp_path / "usage.json",
        transport=httpx.MockTransport(mock_handler),
    ) as client:
        out_dir = await s04.run_weave(
            "run_demo",
            run_dir=run_dir,
            cloths_dir=cloths_dir,
            client=client,
            run_tsc=False,
        )

    assert (out_dir / "index.tsx").exists()
    assert (out_dir / "screens" / "FeedView.tsx").exists()
    assert (out_dir / "screens" / "ProfileView.tsx").exists()
    assert "mock_socialCloth" in (cloths_dir / "index.ts").read_text(encoding="utf-8")
    assert scan_directory(out_dir).passed is True

"""Offline unit tests for VolcengineLLMClient (zero real API calls)."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import httpx
import pytest
from PIL import Image
from pydantic import BaseModel

from common.llm_client import (
    BudgetExceededError,
    VolcengineLLMClient,
    extract_json,
)


class PingSchema(BaseModel):
    ok: bool
    note: str = ""


def _make_mock_transport(reply_text: str) -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": reply_text,
                        }
                    }
                ]
            },
        )

    return httpx.MockTransport(handler)


def test_extract_json_handles_think_and_fences() -> None:
    raw = '<think>reasoning...</think>\n```json\n{"ok": true, "note": "clean"}\n```'
    assert extract_json(raw) == {"ok": True, "note": "clean"}


async def test_budget_counter_persists_and_blocks_at_limit(tmp_path: Path) -> None:
    usage_file = tmp_path / "api_usage.json"
    transport = _make_mock_transport('{"ok": true}')

    async with VolcengineLLMClient(
        api_key="test-key",
        usage_path=usage_file,
        budget_limit=2,
        transport=transport,
    ) as client:
        res1 = await client.chat_structured(PingSchema, "ping 1", purpose="unit1")
        res2 = await client.chat_structured(PingSchema, "ping 2", purpose="unit2")
        assert res1.ok is True
        assert res2.ok is True

        with pytest.raises(BudgetExceededError):
            await client.chat_text("ping 3", purpose="unit3")

    saved = json.loads(usage_file.read_text(encoding="utf-8"))
    assert saved["total_calls"] == 2
    assert saved["budget_limit"] == 2
    assert len(saved["history"]) == 2


async def test_concurrent_calls_respect_budget_lock(tmp_path: Path) -> None:
    usage_file = tmp_path / "api_usage.json"
    transport = _make_mock_transport('{"ok": true}')

    async with VolcengineLLMClient(
        api_key="test-key",
        usage_path=usage_file,
        budget_limit=3,
        transport=transport,
    ) as client:
        results = await asyncio.gather(
            *[client.chat_text(f"p{i}", purpose=f"c{i}") for i in range(5)],
            return_exceptions=True,
        )

    successes = [r for r in results if isinstance(r, str)]
    blocked = [r for r in results if isinstance(r, BudgetExceededError)]
    assert len(successes) == 3
    assert len(blocked) == 2


async def test_vision_call_encodes_image_and_tracks_model(tmp_path: Path) -> None:
    usage_file = tmp_path / "api_usage.json"
    img_path = tmp_path / "tiny.png"
    Image.new("RGB", (64, 64), color=(255, 60, 60)).save(img_path)

    captured_payload: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal captured_payload
        captured_payload = json.loads(request.content.decode("utf-8"))
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": '{"color": "red"}'}}]},
        )

    async with VolcengineLLMClient(
        api_key="test-key",
        usage_path=usage_file,
        budget_limit=50,
        transport=httpx.MockTransport(handler),
    ) as client:
        out = await client.chat_vision("What color?", [img_path], purpose="vision-test")
        assert extract_json(out)["color"] == "red"

    user_parts = captured_payload["messages"][1]["content"]
    assert any(p.get("type") == "image_url" for p in user_parts)
    saved = json.loads(usage_file.read_text(encoding="utf-8"))
    assert saved["total_calls"] == 1

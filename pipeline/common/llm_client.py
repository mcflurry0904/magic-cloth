"""Async Volcengine Ark OpenAI-compatible client with persistent metering and an optional budget."""

from __future__ import annotations

import asyncio
import base64
import json
import os
import re
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Any, TypeVar

import httpx
from PIL import Image
from pydantic import BaseModel

from common.config import (
    API_USAGE_PATH,
    TEXT_CODE_MODEL,
    VISION_MODEL,
    get_api_key,
    get_base_url,
    is_offline_mode,
    use_env_proxy,
)

TModel = TypeVar("TModel", bound=BaseModel)


class BudgetExceededError(RuntimeError):
    """Raised when the global real API call cap is reached or offline mode blocks live calls."""


class LLMClientError(RuntimeError):
    """Raised on HTTP or response parsing failure from the Volcengine Ark API."""


def extract_json(raw_text: str) -> Any:
    """Extract and parse JSON from raw LLM output (handles <think> tags and markdown fences)."""
    cleaned = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()

    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE)
    if fence_match:
        candidate = fence_match.group(1).strip()
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            pass

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    for open_ch, close_ch in (("{", "}"), ("[", "]")):
        start = cleaned.find(open_ch)
        end = cleaned.rfind(close_ch)
        if start != -1 and end != -1 and end > start:
            snippet = cleaned[start : end + 1]
            try:
                return json.loads(snippet)
            except json.JSONDecodeError:
                continue

    raise LLMClientError(f"Could not extract valid JSON from model output: {cleaned[:300]}")


def encode_image_png_data_url(image_path: Path, max_height: int = 1200) -> str:
    """Load an image, optionally downscale for fast vision inference, and return base64 data URL."""
    with Image.open(image_path) as img:
        rgb = img.convert("RGB")
        if rgb.height > max_height:
            ratio = max_height / float(rgb.height)
            new_size = (max(1, int(rgb.width * ratio)), max_height)
            rgb = rgb.resize(new_size, Image.Resampling.LANCZOS)
        buf = BytesIO()
        rgb.save(buf, format="PNG", optimize=True)
        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/png;base64,{encoded}"


class VolcengineLLMClient:
    """Async client for Volcengine Ark with persistent global budget enforcement."""

    _global_lock: asyncio.Lock | None = None

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        usage_path: Path | None = None,
        max_calls: int | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = 240.0,
    ) -> None:
        self.api_key = api_key if api_key is not None else get_api_key()
        self.base_url = (base_url or get_base_url()).rstrip("/")
        self.usage_path = usage_path or API_USAGE_PATH
        limit = os.getenv("VOLCENGINE_MAX_CALLS", "").strip()
        self.max_calls = int(limit) if limit else max_calls
        if self.max_calls is not None and self.max_calls < 0:
            raise ValueError("VOLCENGINE_MAX_CALLS must be non-negative")
        self._transport = transport
        self._timeout = timeout
        self._client: httpx.AsyncClient | None = None

    @classmethod
    def _lock(cls) -> asyncio.Lock:
        if cls._global_lock is None:
            cls._global_lock = asyncio.Lock()
        return cls._global_lock

    async def __aenter__(self) -> VolcengineLLMClient:
        self._client = httpx.AsyncClient(
            base_url=self.base_url,
            timeout=self._timeout,
            trust_env=use_env_proxy(),
            transport=self._transport,
        )
        return self

    async def __aexit__(self, *args: object) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    def _read_usage(self) -> dict[str, Any]:
        if self.usage_path.exists():
            try:
                data = json.loads(self.usage_path.read_text(encoding="utf-8"))
                if isinstance(data, dict) and "total_calls" in data:
                    return data
            except (json.JSONDecodeError, OSError) as exc:
                raise LLMClientError("Cannot read usage ledger") from exc
            raise LLMClientError("Invalid usage ledger")
        return {
            "budget_limit": self.max_calls,
            "total_calls": 0,
            "by_model": {},
            "history": [],
        }

    def _write_usage(self, data: dict[str, Any]) -> None:
        self.usage_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self.usage_path.with_suffix(".json.tmp")
        tmp_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp_path.replace(self.usage_path)

    async def _reserve_budget_slot(self, model: str, purpose: str) -> int:
        if is_offline_mode() and not isinstance(self._transport, httpx.MockTransport):
            raise BudgetExceededError("Live Volcengine API calls are disabled in MAGIC_CLOTH_OFFLINE mode.")
        async with self._lock():
            usage = self._read_usage()
            total = int(usage.get("total_calls", 0))
            if self.max_calls is not None and total >= self.max_calls:
                raise BudgetExceededError(
                    f"Volcengine API budget exceeded: {total}/{self.max_calls} calls used."
                )
            total += 1
            usage["budget_limit"] = self.max_calls
            usage["total_calls"] = total
            by_model = dict(usage.get("by_model", {}))
            by_model[model] = int(by_model.get(model, 0)) + 1
            usage["by_model"] = by_model
            history = list(usage.get("history", []))
            history.append(
                {
                    "call_index": total,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "model": model,
                    "purpose": purpose,
                }
            )
            usage["history"] = history
            self._write_usage(usage)
            return total

    def get_usage_summary(self) -> dict[str, Any]:
        return self._read_usage()

    async def _post_chat(
        self,
        model: str,
        messages: list[dict[str, Any]],
        *,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        purpose: str = "chat",
    ) -> str:
        if not self.api_key:
            raise LLMClientError("VOLCENGINE_API_KEY is not set in environment.")

        await self._reserve_budget_slot(model=model, purpose=purpose)

        payload = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if model in {VISION_MODEL, TEXT_CODE_MODEL}:
            payload["thinking"] = {"type": "disabled"}
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        own_client = self._client is None
        client = self._client or httpx.AsyncClient(
            base_url=self.base_url,
            timeout=self._timeout,
            trust_env=use_env_proxy(),
            transport=self._transport,
        )
        try:
            resp = await client.post("/chat/completions", headers=headers, json=payload)
            if resp.status_code >= 400:
                raise LLMClientError(
                    f"Volcengine API HTTP {resp.status_code} for model {model}: {resp.text[:400]}"
                )
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                raise LLMClientError(f"Empty choices returned by model {model}: {data}")
            message = choices[0].get("message", {})
            content = message.get("content", "")
            if isinstance(content, list):
                content = "".join(
                    part.get("text", "") for part in content if isinstance(part, dict)
                )
            return str(content or "").strip()
        except httpx.HTTPError as exc:
            raise LLMClientError(f"Network/HTTP error calling {model}: {exc}") from exc
        finally:
            if own_client:
                await client.aclose()

    async def chat_text(
        self,
        prompt: str,
        *,
        system: str = "You are a precise software architect. Return clean, accurate output.",
        model: str = TEXT_CODE_MODEL,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        purpose: str = "text",
    ) -> str:
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ]
        return await self._post_chat(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            purpose=purpose,
        )

    async def chat_vision(
        self,
        prompt: str,
        image_paths: list[Path],
        *,
        system: str = "You are an expert mobile UI visual analyst. Return valid JSON only.",
        model: str = VISION_MODEL,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        purpose: str = "vision",
        max_height: int = 1200,
    ) -> str:
        user_content: list[dict[str, Any]] = [{"type": "text", "text": prompt}]
        for path in image_paths:
            data_url = encode_image_png_data_url(path, max_height=max_height)
            user_content.append({"type": "image_url", "image_url": {"url": data_url}})
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": user_content},
        ]
        return await self._post_chat(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            purpose=purpose,
        )

    async def chat_structured(
        self,
        schema_cls: type[TModel],
        prompt: str,
        *,
        image_paths: list[Path] | None = None,
        system: str = "Return strictly valid JSON matching the requested schema. No extra prose.",
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        purpose: str = "structured",
        max_retries: int = 1,
        max_height: int = 960,
    ) -> TModel:
        last_error: Exception | None = None
        current_prompt = prompt
        for attempt in range(max_retries + 1):
            if image_paths:
                raw = await self.chat_vision(
                    current_prompt,
                    image_paths=image_paths,
                    system=system,
                    model=model or VISION_MODEL,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    purpose=f"{purpose}#try{attempt + 1}",
                    max_height=max_height,
                )
            else:
                raw = await self.chat_text(
                    current_prompt,
                    system=system,
                    model=model or TEXT_CODE_MODEL,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    purpose=f"{purpose}#try{attempt + 1}",
                )
            try:
                parsed = extract_json(raw)
                return schema_cls.model_validate(parsed)
            except Exception as exc:
                last_error = exc
                current_prompt = (
                    f"{prompt}\n\n"
                    f"Previous output failed JSON/schema validation ({exc}). "
                    "Return ONLY a single valid JSON object matching the exact schema."
                )
        raise LLMClientError(f"Structured output failed after retries: {last_error}") from last_error

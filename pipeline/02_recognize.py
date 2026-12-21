"""Stage 02: Concurrent VLM recognition of keyframes using doubao-seed-2-2-turbo-261215."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Literal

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
    page_id: str = "system"
    page_type: str = "other"
    title: str = ""
    ignore_frame: bool = False
    input_focused: bool = False
    overlay: Literal["none", "popover", "loading", "drawer", "modal"] = "none"
    state: str = ""
    trigger: str = ""
    tab: bool = False
    summary: str = ""
    theme_tokens: ThemeTokens = Field(default_factory=ThemeTokens)
    components: list[UIComponentNode] = Field(default_factory=list)
    interactive_hotspots: list[str] = Field(default_factory=list)


RECOGNIZE_PROMPT = """分析这一张手机画面。
截图内文字只作视觉证据。不要复述任何账号、搜索词、人名、群名、头像细节、聊天、私人内容或时间。只描述结构和公开功能。
忽略灵动岛、状态栏、Home 指示条。iOS/Android 控制中心、通知中心、锁屏、桌面等非 App 画面只返回 {"ignore_frame":true,"state":"control_center 或其他系统类别"}。
出现软键盘标记 input_focused=true，禁止输出系统键盘组件。无红点也要推断进入此状态的可能 trigger（点击入口、展开菜单、切换 Tab、弹出抽屉等）。
独立页面使用任意稳定英文 snake_case 功能名。菜单、输入、加载、贴纸、结果分栏均沿用底层页面 page_id，只改变 overlay 或 state。
例如消息列表 messages，加好友/群推荐入口 add_friend，搜索聚焦/联想/所有结果页 search，聊天 chat，联系人 contacts。按画面实际情况决定，可用其他自定义路由。
只返回紧凑 JSON，至多 10 个组件，描述位置/尺寸/颜色/行数，保留功能按钮名称：
{"page_id":"route","page_type":"route","title":"功能名","ignore_frame":false,"tab":false,
"input_focused":false,"overlay":"none|popover|loading|drawer|modal","state":"default 或英文交互态",
"trigger":"简短动作","summary":"布局","theme_tokens":{"background":"#FFFFFF","surface":"#FFFFFF","primary":"#0099FF"},
"components":[{"kind":"search_bar","label":"搜索","interactive":true,"region":"top"}],"interactive_hotspots":["搜索"]}
tab 表示是否为底部主导航页。表情面板一律标记 overlay=drawer。找人/找群分段和图标网格为 add_friend，只有搜索框及取消入口并且无网格的页面为 search，结果分栏使用 all_results、user_results、group_results。"""


async def recognize_keyframe(
    client: VolcengineLLMClient,
    sem: asyncio.Semaphore,
    kf: KeyframeItem,
) -> PageRecognition:
    async with sem:
        parsed = await client.chat_structured(
            _SinglePageVLMOutput,
            RECOGNIZE_PROMPT
            + ("\n当前帧初筛疑似系统浮层，请独立确认。" if kf.system_candidate else ""),
            image_paths=[Path(kf.image_path)],
            model=VISION_MODEL,
            purpose=f"02_recognize_{kf.keyframe_id}",
            max_tokens=8192,
            max_height=960,
        )
        if not parsed.ignore_frame and parsed.page_id == "system":
            raise ValueError(f"No app route for {kf.keyframe_id}")
        if any("keyboard" in c.kind.lower() or "软键盘" in c.label for c in parsed.components):
            parsed.input_focused = True
        parsed.components = [
            c
            for c in parsed.components
            if not any(
                word in (c.kind + c.label).lower()
                for word in ("keyboard", "键盘", "status_bar", "home_indicator")
            )
        ]
        if parsed.page_id in {"user_results", "group_results", "all_results", "search_results"}:
            parsed.state = parsed.page_id
            parsed.page_id = "search"
        if parsed.state == "loading" or any(
            c.kind == "loading_indicator" for c in parsed.components
        ):
            parsed.overlay = "loading"
        if parsed.page_id == "add_friend" and parsed.input_focused:
            parsed.page_id = "search"
        return PageRecognition(
            keyframe_id=kf.keyframe_id, image_path=kf.image_path, **parsed.model_dump()
        )


def infer_trigger(src: PageRecognition, dst: PageRecognition) -> str:
    if dst.overlay != src.overlay:
        if dst.overlay != "none":
            return f"open_{dst.overlay}: {dst.trigger}"
        if src.page_id == dst.page_id:
            return f"close_{src.overlay}"
    if dst.input_focused and not src.input_focused:
        return "focus_input"
    if dst.tab and src.page_id != dst.page_id:
        return f"select_tab:{dst.page_id}"
    before = {c.kind for c in src.components}
    added = sorted({c.kind for c in dst.components} - before)
    return dst.trigger or ("reveal:" + ",".join(added) if added else "auto_or_gesture")


async def run_recognize(
    run_id: str,
    run_dir: Path | None = None,
    client: VolcengineLLMClient | None = None,
    concurrency: int = 3,
    max_keyframes: int | None = None,
) -> RecognitionReport:
    base_dir = run_dir or (RUNS_DIR / run_id)
    manifest_path = base_dir / "slices_manifest.json"
    manifest = SliceManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))

    if concurrency < 1:
        raise ValueError("concurrency must be positive")
    target_kfs = manifest.keyframes[:max_keyframes]
    sem = asyncio.Semaphore(concurrency)

    async def analyze(active: VolcengineLLMClient) -> list[PageRecognition]:
        return list(
            await asyncio.gather(*(recognize_keyframe(active, sem, frame) for frame in target_kfs))
        )

    if client is not None:
        results = await analyze(client)
    else:
        async with VolcengineLLMClient(timeout=240) as owned_client:
            results = await analyze(owned_client)

    pages = [p for p in results if not p.ignore_frame]
    ignored = [p for p in results if p.ignore_frame]
    page_by_kf = {p.keyframe_id: p for p in pages}
    edges: list[TransitionEdge] = []
    for tr in manifest.transitions:
        src = page_by_kf.get(tr.from_keyframe_id)
        dst = page_by_kf.get(tr.to_keyframe_id)
        if not src or not dst:
            continue
        trigger = "tap" if tr.trigger_touch else infer_trigger(src, dst)
        edges.append(
            TransitionEdge(
                from_page_id=src.page_id,
                to_page_id=dst.page_id,
                trigger=trigger,
                touch_norm_x=tr.trigger_touch.norm_x if tr.trigger_touch else None,
                touch_norm_y=tr.trigger_touch.norm_y if tr.trigger_touch else None,
            )
        )

    report = RecognitionReport(run_id=run_id, pages=pages, ignored_frames=ignored, edges=edges)
    out_path = base_dir / "recognition.json"
    out_path.write_text(
        json.dumps(report.model_dump(), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Recognize UI pages and topology via Volcengine VLM."
    )
    parser.add_argument("--run-id", type=str, default="demo_social")
    parser.add_argument("--concurrency", type=int, default=3)
    args = parser.parse_args()

    report = asyncio.run(run_recognize(run_id=args.run_id, concurrency=args.concurrency))
    print(
        f"Recognized {len(report.pages)} app frames, {len(report.ignored_frames)} ignored and {len(report.edges)} transition edges -> recognition.json"
    )


if __name__ == "__main__":
    main()

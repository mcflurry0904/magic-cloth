# Magic Cloth MVP — Goal

## Core Principle (from `AGENT.md`, read-only)
**表面足以乱真，内里轻如空气。**
1. **表层像真的**：1:1 复刻目标垂直业务界面、交互手感、动效与突发弹窗（广告/更新/权限等）。
2. **内里是空的**：严禁真实网络请求、外部 API、真实后端或真实数据库；一切状态纯内存运行、支持固定 Seed 100% 复现、本地延迟模拟网络加载。
3. **立场是中立的**：底座与布匹只响应标准移动端触控/手势事件，不耦合任何外部硬件或上层框架。

## MVP Scope
Build a lightweight closed loop in `magic-cloth`:
1. **Python Async Pipeline (`pipeline/`)**: Synthetic vertical social screen recording (`00`) -> FFmpeg/NumPy keyframe & touch-dot slicing (`01`) -> Volcengine VLM recognition (`02`) -> sanitized `cloth_spec.json` + `mock_seed.json` (`03`) -> multi-agent async weaving + static redline gate (`04`) -> VLM visual diff QA (`05`).
2. **React Native Single-Shell Host (`app/`)**: Expo + TypeScript container with `networkGuard.ts` (hard blocking `fetch`/`XMLHttpRequest`/`WebSocket`), `void-kit/` (`seededRng`, `fakeDelay`, `memoryStore`, `PopupOverlay`), `registry.ts` + `HostShell.tsx` (Deep Link `magiccloth://open/<id>?seed=<n>` + one-click reset), hand-crafted `_template` cloth, and auto-woven `demo_social` cloth.
3. **Offline Verification & Reporting**: `scripts/verify_mvp.ps1` (0 real API calls) + `reports/visual_check.md` + `reports/mvp_summary.md`.

## Non-Goals
- No dynamic JS bundle hot-update system.
- No Web console, SQLite scheduler, or infinite self-healing retry loops.
- No touching external sibling repositories.

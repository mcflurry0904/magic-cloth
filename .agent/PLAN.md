# Magic Cloth MVP — Execution Plan

## Hard Guardrails
- **Volcengine Models**:
  - Text/Code: `deepseek-v4-1-flash-261214`
  - Vision/Judge: `doubao-seed-2-2-turbo-261215`
  - Base URL: `VOLCENGINE_BASE_URL` (default `https://ark.cn-beijing.volces.com/api/v3`)
  - API Key: `VOLCENGINE_API_KEY` env var only (never hardcoded or committed)
- **Real API Call Budget**: Hard cap of **50 calls** total across the entire run, persisted atomically to `workspace/api_usage.json`. Target allocation: ~12–18 calls (M0: 2, M2: 5–7, M3: 4–6, M4: 2–4).
- **3-Strike Stop-Loss**: Stop retrying any failing compile/test/API/emulator step after 3 consecutive failures; record in `.agent/DECISIONS.md` and degrade gracefully.
- **Process Cleanup**: Every background emulator/server process must be cleaned up inside `try ... finally`.

## Milestones
- **M0**: Git baseline, `.gitignore`, `.agent/` 5 docs, Python 3.14 `.venv`, `pipeline/common/` (`config`, `models`, `llm_client`), 2-call live Volcengine probe, Android toolchain status record.
- **M1**: Expo + TypeScript RN host (`app/`), `networkGuard.ts`, `void-kit/`, `registry.ts`, `HostShell.tsx`, `_template` cloth, Jest & `tsc` gates.
- **M2**: `00_gen_sample_video.py`, `01_slice.py`, `02_recognize.py`, `03_build_spec.py`, offline mock tests, and live `00 -> 03` run producing `cloth_spec.json` & `mock_seed.json`.
- **M3**: `redline_gate.py`, `04_weave_agents.py` (Architect + Parallel Page Weavers + max 2 repair rounds), auto-woven `app/src/cloths/demo_social/`, `tsc` + Jest + redline gates.
- **M4**: `05_visual_check.py`, Android emulator headless capture (or 3-strike graceful fallback), `workspace/runs/demo_social/visual_diff.json` & `reports/visual_check.md`.
- **M5**: `scripts/verify_mvp.ps1` (0 API calls), updated `README.md`, `reports/mvp_summary.md`, clean git commit.

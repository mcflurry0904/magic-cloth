# Magic Cloth MVP — Acceptance Checklist

## Milestone 0
- [x] Git baseline committed on `main`; feature work on `feat/magic-cloth-mvp`
- [x] `.gitignore` covers `workspace/`, `.env`, `.venv/`, `app/node_modules/`, `*.mp4`
- [x] `.agent/` 5 docs created and maintained
- [x] `pipeline/.venv` created with Python 3.14 deps (`pytest`, `ruff`, `httpx`, `pydantic`, `pillow`, `numpy`)
- [x] 2-call live Volcengine probe passes (`deepseek-v4-1-flash-261214` + `doubao-seed-2-2-turbo-261215`) and logs to `workspace/api_usage.json`
- [x] Android toolchain (`java`, `adb`, `emulator -list-avds`) verified and recorded

## Milestone 1
- [x] `app/` Expo + TypeScript host initialized with `react-native-reanimated`, `react-native-gesture-handler`, Jest
- [x] `networkGuard.ts` loaded on line 1 of app entry; blocks `fetch`, `XMLHttpRequest`, `WebSocket` with `VoidNetworkBlockedError`
- [x] `void-kit/` (`seededRng`, `fakeDelay`, `memoryStore`, `PopupOverlay`) implemented
- [x] `HostShell.tsx` & `registry.ts` support cloth switching, Deep Link `magiccloth://open/<id>?seed=<n>`, and one-click reset
- [x] `cloths/_template/` 2-page exemplar implemented
- [x] `npx tsc --noEmit` and `npm test` pass (with explicit assertions blocking `fetch`/`XHR`/`WebSocket`)

## Milestone 2
- [x] `00_gen_sample_video.py` generates realistic 1080×2400 vertical social screen recording (`workspace/inbox/sample.mp4`)
- [x] `01_slice.py` extracts keyframes, transitions, and transient red touch coordinates -> `slices_manifest.json`
- [x] `02_recognize.py` runs concurrent VLM recognition -> `recognition.json`
- [x] `03_build_spec.py` synthesizes sanitized `cloth_spec.json`, `mock_seed.json`, `assets_index.json`
- [x] Offline mock `pytest` + `ruff` pass AND live `00 -> 03` run produces valid artifacts

## Milestone 3
- [x] `redline_gate.py` statically blocks network libs, global network APIs, DB libs, and external URLs
- [x] `04_weave_agents.py` weaves `app/src/cloths/demo_social/` via Architect + Parallel Page Weavers + repair loop
- [x] `demo_social` passes `redline_gate`, `npx tsc --noEmit`, and `npm test`

## Milestone 4
- [x] `05_visual_check.py` compares original keyframes vs rendered screenshots via `doubao-seed-2-2-turbo-261215`
- [x] `workspace/runs/demo_social/visual_diff.json` and `reports/visual_check.md` generated
- [x] Android emulator live capture attempted (or documented 3-strike fallback in `.agent/DECISIONS.md`), 0 lingering processes

## Milestone 5
- [x] `scripts/verify_mvp.ps1` runs offline with 0 API calls and exits 0
- [x] `AGENT.md` untouched; `README.md`, `.agent/PROGRESS.md`, `reports/mvp_summary.md` updated
- [x] Clean `git status`, no secrets or large artifacts tracked, total real API calls <= 50

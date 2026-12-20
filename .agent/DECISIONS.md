# Magic Cloth MVP — Decisions & Circuit-Breaker Log

## D001 — Python 3.14 Video & Image Stack
- **Decision**: Use `Pillow + numpy + ffmpeg` (via subprocess piping) instead of `opencv-python-headless`.
- **Rationale**: Host runs Python 3.14.7 on Windows; avoiding OpenCV prevents native C++ build failures and keeps `.venv` installation under 5 seconds via `uv`.

## D002 — Direct Connection to Volcengine Ark (`trust_env=False`)
- **Decision**: Default `httpx.AsyncClient(trust_env=False)` for `https://ark.cn-beijing.volces.com/api/v3` (with `VOLCENGINE_USE_PROXY=1` opt-in).
- **Rationale**: Direct connectivity to Beijing Ark endpoint is verified and avoids unnecessary local proxy (`127.0.0.1:7890`) latency/failures on domestic mainland China API calls.

## D003 — Atomic Pre-Dispatch API Budget Reservation
- **Decision**: Reserve and persist each call in `workspace/api_usage.json` under an `asyncio.Lock` *before* sending the HTTP request; raise `BudgetExceededError` once `total_calls >= 50` or when `MAGIC_CLOTH_OFFLINE=1`.
- **Rationale**: Guarantees concurrent `asyncio.gather` calls can never overshoot the 50-call hard cap, and offline verification scripts cannot accidentally consume quota.

## D004 — Single-Shell RN Container with Modular Cloth Subdirectories
- **Decision**: Register cloths statically via `app/src/cloths/index.ts` into `app/src/host/registry.ts` (`_template`, `demo_social`) instead of dynamic JS bundle hot-loading.
- **Rationale**: Keeps MVP lightweight, type-checked end-to-end by `tsc --noEmit`, and compatible with strict zero-network runtime enforcement (`networkGuard.ts`).

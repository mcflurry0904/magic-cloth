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

## D005 — M4 `ANDROID_EMULATOR: BLOCKED` (RN Native APK Cold Build Timebox) & Graceful Fallback
- **Status**: `ANDROID_EMULATOR: BLOCKED` (for Expo SDK 58 / RN 0.88 native Gradle + NDK C++ cold compilation); Android SDK + `magic_cloth_api35` AVD headless cold boot (`59.1s`, `-gpu swiftshader_indirect`) and `adb exec-out screencap -p` (`1080x2400` PNG) **PASSED** independently in M0.
- **Root Cause**: Fresh Expo SDK 58 (`react-native 0.88.2`, `react-native-reanimated 4.7.1`, Gradle 9.4.1) native Android build requires downloading Gradle/Maven caches + Android NDK/CMake and compiling native C++ across ABIs, exceeding the M4 timebox (>240s still in Gradle plugin setup).
- **Fallback Taken**: Per `PROMPT_FOR_AGY.md` M4 graceful degradation rule, aborted native APK cold build cleanly, removed temporary `app/android/`, and used `05_visual_check.py`'s built-in static 1080×2400 cloth renderer (`static_cloth_renderer_fallback`) paired with original video keyframes to execute real `doubao-seed-2-2-turbo-261215` VLM visual diff QA -> `workspace/runs/demo_social/visual_diff.json` & `reports/visual_check.md`.

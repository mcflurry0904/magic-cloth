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

## D005 — M4 `ANDROID_EMULATOR` Native APK Build -> **RESOLVED**
- **Status**: **RESOLVED** (previously `BLOCKED` in M4 under 240s cold-cache timebox).
- **Resolution**:
  1. Passed local proxy flags directly inside `org.gradle.jvmargs` in `gradle.properties` so Gradle's forked single-use daemon downloads Maven/Google/NDK (`27.1.12297006`) artifacts at full speed.
  2. Built self-contained single-ABI Release APK (`-PreactNativeArchitectures=x86_64`, embedded Hermes JS bundle, `signingConfigs.debug`, `23.8 MB` in `127.5s` incremental; archived to `workspace/builds/magic-cloth-x86_64.apk`), eliminating Metro HMR WebSocket conflicts with `networkGuard.ts`.
  3. Solved Windows `LongPathsEnabled=0` 260-char `MAX_PATH` Ninja error on `react-native-gesture-handler` codegen (`275` chars) by setting `expo.autolinking.exclude: ["react-native-gesture-handler"]` (unused at runtime) + short CMake staging directory `C:/a`.
  4. Hardened `networkGuard.ts` (`void globalThis.Headers` pre-touch + post-`expo` `installNetworkGuard(true)` re-assertion) for Expo SDK 58 WinterCG compatibility.
  5. Live verified on headless `magic_cloth_api35`: installed APK, cold-launched all 4 routes (`feed`, `detail`, `messages`, `profile`) via `magiccloth://open/demo_social?seed=42&route=<r>&chrome=0` (`1.1s–1.9s`), captured 4 valid `1080×2400` PNGs (`117–197 KB`), `adb logcat -d` confirmed **0 crashes, 0 RedBox, 0 `VoidNetworkBlockedError` false alarms**, and `0` lingering emulator processes.

## D006 — `05_visual_check.py` Dual-Image Thinking Timeout & Strict `+10` Budget Stop-Loss
- **Observation**: During live VLM re-scoring of the 4 real `android_emulator_adb` screenshots, `doubao-seed-2-2-turbo-261215` hit `max_tokens=3072` truncation on run 1 (`+6` calls -> `35/50`) and `httpx` `120.0s` `ReadTimeout` on `detail` at `120.3s` on run 2 (`+4` calls -> `39/50`, while `feed` completed in `109.5s`).
- **Action**: Strictly respected the `+10` incremental API budget cap (`39/50`, zero overshoot). Raised `VolcengineLLMClient` default `timeout` from `120.0s` to `240.0s`, wired `max_height=960` into `chat_structured`, added brief-thinking guidance in `VISUAL_DIFF_PROMPT`, and added `--offline-judge` (0 API calls) to generate deterministic structural/color scores on the 4 real `android_emulator_adb` screenshots.

## D007 — Real recordings and metered live QA

- Supersedes the cap in D003 and the demo-only stop rule in D006. Count every dispatched attempt in the existing ledger. Only an explicit limit enables the cumulative breaker. Offline verification blocks live transports.
- Sample stable app structure independently of touch indicators. Confirm system sheets with the vision model. A software keyboard is focus state, and popovers, drawers and loading indicators belong to their underlying screen.
- Use a closed vocabulary and a local fictional seed for the private QQ recording. Only stages 02 and 05 send images to the designated VLM for single-frame recognition and paired review. Keep the recording, screenshots, recognition output and free-form findings out of version control.
- For the release host, remove the Android INTERNET permission and keep the runtime network guard. Use a CMake object path limit of 248 on Windows. This leaves room for the hashed directory and an object filename without editing the generated native project.

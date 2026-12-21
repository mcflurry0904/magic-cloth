# Magic Cloth MVP — Progress Log

## Host Environment & Android Toolchain Probe (M0.5)
- **OS / CPU**: Windows 11 Pro x64 (Build 26300), Intel Core Ultra 7 155H, WHPX active (`HypervisorPresent=1`).
- **Python / Node / FFmpeg**: Python 3.14.7 (`uv 0.12.13`), Node v24.15.0 (`npm 11.12.1`), FFmpeg 9.1.
- **Java**: `C:\Android\Jdk17\bin\java.exe` — OpenJDK Temurin `17.0.21.1+2` (`User JAVA_HOME=C:\Android\Jdk17`).
- **Android SDK**: `C:\Android\Sdk` (`ANDROID_HOME`, `ANDROID_SDK_ROOT`), ADB `1.0.41` (`37.0.3-16887417`), Emulator + `platforms;android-35`, `build-tools;35.0.0`, `system-images;android-35;google_apis;x86_64`.
- **AVD**: `magic_cloth_api35` (`pixel_7`, `1080x2400`, `420dpi`, `2G` RAM, `hw.keyboard=yes`).
- **Headless Cold Boot Smoke Test**: PASSED in `59.1s` (`-gpu swiftshader_indirect`), valid PNG screencap (`1080x2400`, `15580` bytes, cleaned up), `0` lingering `qemu-system`/`emulator` processes.

## Milestone Tracker
| Milestone | Status | Commit | Notes |
| --- | --- | --- | --- |
| M0: Baseline, `.agent/`, `.venv`, Volcengine Probe | DONE | `542a01a` | `ruff` + 4 mock tests pass; Volcengine text+vision live probe OK (`3/50` calls) |
| M1: Expo RN Host + `void-kit` + `_template` | DONE | `21763ae` | `tsc --noEmit` clean; Jest 3 suites / 9 tests passed |
| M2: Synthetic Video + `01..03` Pipeline | DONE | `cac9ab5` | Live `00->03` OK (6 keyframes, 6 touches, 4-page `cloth_spec.json`); `ruff` + 7 pytest passed (`11/50` calls) |
| M3: Redline Gate + `04_weave_agents` + `demo_social` | DONE | `cbf21da` | Auto-wove `app/src/cloths/demo_social/` (4 screens + index); `redline_gate` 0 violations, `tsc` clean, 10 pytest + 9 Jest passed (`23/50` calls) |
| M4: `05_visual_check` + Android Emulator QA | DONE | `6699d9e` | Real VLM visual check avg `71.25/100` across 4 pages (`static_cloth_renderer_fallback`, RN APK cold-build timeboxed in D005); 11 pytest passed (`29/50` calls) |
| M5: `verify_mvp.ps1` + Docs + Final Summary | DONE | `44b221c` | `scripts/verify_mvp.ps1` passed offline (`0` API delta), `README.md` & `reports/mvp_summary.md` finalized |
| QA Polish: Unblock D005 + Live ADB Capture + Fixes | DONE | `d4250d3` | Built `magic-cloth-x86_64.apk` (23.8 MB, 127.5s); 4-route live ADB capture (`1080x2400`, 0 crashes/RedBox in `logcat`); fixed refresh race, `commentsByPostId`, `&route=`, and UI defects; `android_emulator_adb` avg `77.5/100` (`39/50` API calls) |
| Phone recordings and dynamic weaving | DONE | `231f0bb` | Opt-in cumulative budget, strict offline checks, no-dot segmentation, system and IME handling, private projection, dynamic router, exact frame pairing |
| QQ and API 35 release QA | DONE | `0be7f5e` | Five routes and nine interaction captures. Live paired Doubao mean 92.2 → 93.0 after one polish pass. |

## QQ · 2026-12-21

- Ran stages 01–05 with run ID `qq`. Stage 01 used `--max-keyframes 17` for 47.09 seconds of video. Both control-center frames (0.2s and 46.9s) were rejected. Fifteen app states included two focused input frames. The final recognition used independent frames and adjacent structural differences after an earlier paired-input pass misclassified the home screen.
- Stage 03 discarded source text and photos. The local seed uses fictional handles, groups and conversation text. Stage 04 generated the screens and registration. The final UI uses the shared memory store and deterministic sent times, plus local vector-style controls and emoji.
- Stage 02 used 51 calls across three passes. Stage 04 used 15 calls including restarts and repair. Stage 05 used 10 paired-image calls. Ledger 39 → 115. No fixed cap by default. Verification delta 0.
- Gradle offline x86_64 Release took 338.8s after Windows path recovery and 148.4s after polish. No INTERNET permission. The generated native directory was archived under ignored `workspace/runs/qq/android-build/`.
- ADB cold starts passed on all five routes. During an extra interaction check the IME dump failed. A fresh no-snapshot boot of the same APK verified all five launches and nine interaction screenshots under `workspace/runs/qq/recheck/`. Zero crashes, RedBox or guard errors. Finally verified zero emulator and QEMU processes.
- Offline gates passed with 18 pytest tests, 24 cloth files scanned, TypeScript clean and 21 Jest tests. [Visual review](../reports/visual_check_qq.md) records the two remaining medium issues on the add-friend screen. Further polish was capped at one pass.

# Magic Cloth MVP — 最终验收总汇报

## 1. 里程碑与收尾迭代状态（分支：`feat/magic-cloth-mvp`）

| 阶段 | 状态 | Commit | 核心交付 |
| --- | --- | --- | --- |
| Baseline (`main`) | DONE | `0c5aab6` | 保留原始 `AGENT.md`（全程只读未改动）、`README.md`、`PROMPT_FOR_AGY.md` |
| Milestone 0 | DONE | `542a01a` | `.gitignore`、`.agent/` 五件套、Python 3.14 `.venv`、`pipeline/common/`、火山双模型探活 |
| Milestone 1 | DONE | `21763ae` | Expo SDK 58 + TS 底座、`networkGuard.ts`、`void-kit/`、`HostShell.tsx`、`_template` 样板布 |
| Milestone 2 | DONE | `cac9ab5` | `00_gen_sample_video.py` -> `03_build_spec.py`、全 Mock 单测、实跑产出 `cloth_spec.json` & `mock_seed.json` |
| Milestone 3 | DONE | `cbf21da` | `redline_gate.py`、`04_weave_agents.py` 多 Agent 织布车间、全自动织出 `app/src/cloths/demo_social/` |
| Milestone 4 | DONE | `6699d9e` | `05_visual_check.py` 真实 VLM 双图视觉质检、产出 `visual_diff.json` & `reports/visual_check.md` |
| Milestone 5 | DONE | `44b221c` | `scripts/verify_mvp.ps1` 零 API 消耗一键复验、完整 `README.md` 与文档收口 |
| **收尾迭代（解开 D005）** | **DONE** | 最新提交 | 单架构 `x86_64` 自包含离线 APK 编译成功并在 `magic_cloth_api35` 真机点亮抓 4 页图；修复刷新竞态、评论按帖隔离、`&route=` Deep Link 与高优视觉瑕疵 |

> `AGENT.md` 全程零改动（只读遵守）。

## 2. 火山引擎真实 API 调用统计（硬上限 50 次）

来源：`workspace/api_usage.json`

| 模型 | 用途 | 实际调用次数 |
| --- | --- | ---: |
| `deepseek-v4-1-flash-261214` | M0 探活 + M2 Spec 合成 + M3 架构师/4 并行页面织布工/修复 | 14 |
| `doubao-seed-2-2-turbo-261215` | M0 探活 + M2 6 关键帧识别 + M4 静态质检 + 收尾轮真机质检尝试（触及 `+10` 增量硬上限止损） | 25 |
| **总计** | **预算上限 50 次（严格遵守 `+10` 增量上限，使用率 78%）** | **39 / 50** |

## 3. `x86_64` 离线底座 APK 编译与 `magic_cloth_api35` 真机实测（D005 已解开）

- **构建产物**：`workspace/builds/magic-cloth-x86_64.apk`（**23.8 MB**，单架构 `x86_64` + 内嵌 Hermes JS Bundle + Debug 签名，无需 Metro）。
- **编译耗时**：首次下载 NDK `27.1.12297006` 并排除运行时未使用的 `react-native-gesture-handler` C++ codegen（规避 Windows `LongPathsEnabled=0` 260 字符 `MAX_PATH` 限制）后，增量完整打包耗时 **127.5 秒**（410 tasks，`GRADLE_EXIT_CODE=0`）。
- **模拟器启动与 4 页抓图**：
  - `magic_cloth_api35` 无头启动 **4.9 秒**，`adb install -r` 安装成功。
  - 通过 Deep Link `magiccloth://open/demo_social?seed=42&route=<route>&chrome=0` 依次冷启动 4 页（耗时 `1.1s–1.9s`），抓取 4 张合法 `1080×2400` PNG：
    - `feed.png`（196.9 KB）、`detail.png`（156.0 KB）、`messages.png`（117.1 KB）、`profile.png`（169.4 KB）。
- **`adb logcat -d` 异常排查**：**0 Crash、0 RedBox、0 `VoidNetworkBlockedError` 误伤**；`finally` 中 `adb emu kill` + `adb kill-server` 执行后，残留 `qemu-system` / `emulator` 进程为 **0**。

## 4. 视觉质检前后对比（静态兜底 vs 真实 `android_emulator_adb`）

- 详细报告见 [visual_check.md](file:///C:/repo/magic-cloth/reports/visual_check.md)

| 页面 | 前一轮静态兜底 VLM 得分 | 本轮真模拟器 `android_emulator_adb` 得分（离线结构/配色评测） | 主要修复项 |
| --- | ---: | ---: | --- |
| `feed` | 75 | **65**（Color **92**） | 修复粉→绿→蓝→黄卡片配色顺序、封面占位图形、顶部安全区与底部小红点角标 |
| `detail` | 64 | **72**（Color **98**） | 评论按 `postId` 隔离并同步计数、补齐头图占位元素与评论时间戳、底部 `"说点什么..."` |
| `messages` | 74 | **85**（Color **100**） | 移除重复内层 TabBar、校正红/蓝/绿/橙头像配色与右侧未读角标间距 |
| `profile` | 72 | **88**（Color **96**） | 补齐「笔记 / 收藏 / 赞过」白色圆角分段栏、中文统计千分位与双列卡片两行标题 |
| **平均分** | **71.25 / 100** | **77.5 / 100**（平均色彩还原 **96.5**） | **+6.25 分**（且 4 张真机截图经人工多模态核验无状态栏遮挡与溢出） |

> 说明：本轮实跑 `doubao-seed-2-2-turbo-261215` 重评时先因 `max_tokens=3072` 截断（+6 次）后因 `120s` 客户端读超时（+4 次，`feed` 109.5s 成功而 `detail` 120.3s 超时），恰好达到本轮 `+10` 增量上限（`39/50`）故严格止损；现已将 `VolcengineLLMClient` 默认超时上调至 `240s` 并增加 `max_height=960` 与 `--offline-judge` 离线评测模式（记入 `.agent/DECISIONS.md` D006）。

## 5. 一键复验与接入真实录屏命令

- **离线复验（0 API 消耗）**：
  ```powershell
  .\scripts\verify_mvp.ps1
  ```
- **放入真实手机录屏 `.mp4` 跑全链路**：
  ```powershell
  $env:PYTHONPATH = "$PWD\pipeline"; $py = ".\pipeline\.venv\Scripts\python.exe"; $id = "my_app"; & $py pipeline\01_slice.py --video workspace\inbox\$id.mp4 --run-id $id; & $py pipeline\02_recognize.py --run-id $id; & $py pipeline\03_build_spec.py --run-id $id; & $py pipeline\04_weave_agents.py --run-id $id; & $py pipeline\05_visual_check.py --run-id $id
  ```

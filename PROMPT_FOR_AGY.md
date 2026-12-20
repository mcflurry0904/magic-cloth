你是一名资深全栈与移动端架构师。请在当前 `magic-cloth` 仓库中，按长任务无人值守模式，从零落地 **Magic Cloth（魔法布）MVP**：一套轻量级的「视频采集处理 + 多 Agent 异步织布 + React Native 底座式运行容器」闭环。

### 一、最高优先级原则（动手前必读）
1. **先通读根目录 `AGENT.md` 与 `README.md`**，严格遵守三层核心边界——**表面足以乱真，内里轻如空气**：
   - **表层像真的**：1:1 复刻目标垂直业务界面、交互手感、动效与突发弹窗（广告/更新/权限等）。
   - **内里是空的**：严禁引入任何真实网络请求、外部 API、真实后端或真实数据库；一切状态纯内存运行、支持固定 Seed 100% 复现、用本地延迟模拟网络加载。
   - **立场是中立的**：底座与布匹只响应标准移动端触控/手势事件，不耦合、不感知任何外部硬件或上层框架。
2. **零侵入外部仓库**：严禁查看、修改或写入本仓库目录以外的任何同级仓库文件。
3. **拒绝过度设计**：本次目标只是快速造出高质量魔法布 MVP。
   - RN 底座采用**单壳 + 模块化源码子目录（`app/src/cloths/<id>/`）+ 注册表切换**，不要做动态 JS Bundle 热更系统。
   - Python 管线采用轻量 `asyncio` 脚本 + 本地文件夹落盘，不要做 Web 管控台、SQLite 调度引擎或无限重试自愈死循环。

### 二、模型凭证与长任务硬护栏
1. **火山引擎配置**（严禁硬编码或提交任何明文密钥）：
   - API Key 从环境变量 `VOLCENGINE_API_KEY` 读取。
   - Base URL 默认 `https://ark.cn-beijing.volces.com/api/v3`（支持通过 `VOLCENGINE_BASE_URL` 覆盖）。
   - **代码与文本模型**：`deepseek-v4-1-flash-261214`
   - **视觉与判别模型**：`doubao-seed-2-2-turbo-261215`
2. **真实 API 调用预算硬上限**：整轮长任务总计不得超过 **50 次**真实模型调用。必须在 `pipeline/common/llm_client.py` 中内置全局计数器并实时落盘到 `workspace/api_usage.json`，达到上限立即抛 `BudgetExceededError` 熔断；所有单元测试必须使用 Mock，不消耗真实额度。
3. **3 次失败即止损**：任何单一编译、测试、模型调用或模拟器问题连续失败 3 次，立即停止重试，将根因与现象记录到 `.agent/DECISIONS.md`，标记 `BLOCKED` 或按预案降级继续推进，绝不死循环。
4. **后台进程必清理**：任何时候启动了 Metro、Android 模拟器或其他子进程，必须在 `try ... finally` 中彻底关闭，确保结束时无残留进程。
5. **版本兼容注意**：本机为 Python 3.14 + Node 24（Windows）。建 `.venv` 安装依赖时，若 `opencv-python-headless` 无预编译 wheel，直接改用 `Pillow + numpy + ffmpeg` 完成帧提取与帧差计算，严禁陷入本地 C++ 源码编译泥潭。

### 三、目标仓库结构

    magic-cloth/
    ├── AGENT.md                        # 保持原有第一准则不变（只读遵守）
    ├── README.md                       # 更新为完整的安装、运行与验收指南
    ├── .gitignore                      # 忽略 workspace/、.env、.venv/、app/node_modules/、app/.expo/、*.mp4 等
    ├── .agent/                         # 长任务状态机与护栏文档（M0 创建并全程维护）
    │   ├── GOAL.md
    │   ├── PLAN.md
    │   ├── PROGRESS.md
    │   ├── DECISIONS.md
    │   └── ACCEPTANCE.md
    ├── pipeline/                       # Python 异步视频处理与多 Agent 织布管线
    │   ├── pyproject.toml
    │   ├── common/
    │   │   ├── config.py               # 环境变量与模型 ID 配置
    │   │   ├── models.py               # Pydantic v2 数据契约（SliceManifest / ClothSpec / MockSeed / VisualDiff）
    │   │   ├── llm_client.py           # 火山引擎异步客户端（OpenAI 兼容接口 + 50 次预算熔断 + JSON 校验）
    │   │   └── redline_gate.py         # 静态红线门禁：扫描生成的布匹代码，拦截网络/DB/外联 URL
    │   ├── 00_gen_sample_video.py      # 【懒人原料生成器】合成逼真的竖屏社交 App 操作录屏 .mp4
    │   ├── 01_slice.py                 # FFmpeg + 帧差检测 -> 关键帧、转场片段、触摸红点坐标
    │   ├── 02_recognize.py             # 并发调用 doubao-seed-2-2-turbo-261215 -> 页面结构与跳转拓扑
    │   ├── 03_build_spec.py            # 调用 deepseek-v4-1-flash-261214 + 清洗脱敏 -> cloth_spec.json & mock_seed.json
    │   ├── 04_weave_agents.py          # 多 Agent 异步协作（架构师 + 并行页面织布工）-> 生成 RN 布匹代码并过红线门禁
    │   ├── 05_visual_check.py          # 调用 doubao-seed-2-2-turbo-261215 对比原帧与渲染截图，产出结构化 Diff 报告
    │   └── tests/                      # 全离线 Mock 单元测试（不花 API 额度）
    ├── app/                            # React Native (Expo + TypeScript) 单壳底座
    │   ├── package.json
    │   ├── src/
    │   │   ├── host/
    │   │   │   ├── networkGuard.ts     # 运行时硬熔断：覆写 global.fetch / XMLHttpRequest / WebSocket 直接抛错
    │   │   │   ├── registry.ts         # 布匹注册表与标准 MagicCloth 接口
    │   │   │   └── HostShell.tsx       # 极简切布器 + Deep Link 启动支持 (magiccloth://open/<id>?seed=<n>) + 一键重置
    │   │   ├── void-kit/
    │   │   │   ├── seededRng.ts        # 确定性伪随机生成器（同 seed 100% 复现）
    │   │   │   ├── fakeDelay.ts        # 模拟弱网转圈与交互响应延迟
    │   │   │   ├── PopupOverlay.tsx    # 统一突发弹窗调度层（支持按步数/时长触发高仿广告/更新/权限弹窗）
    │   │   │   └── memoryStore.ts      # 纯内存状态管理与一键 Reset
    │   │   └── cloths/
    │   │       ├── _template/          # 手写 2 页精简样板布（兼作 Agent 织布的代码规范样板）
    │   │       └── <generated_cloth>/  # M3 由 04_weave_agents.py 全自动织出的第一块魔法布
    │   └── __tests__/                  # Jest 测试（覆盖 networkGuard 熔断、seededRng、PopupOverlay、注册表）
    ├── scripts/
    │   └── verify_mvp.ps1              # 零 API 消耗的一键本地离线复验脚本
    ├── reports/
    │   └── mvp_summary.md              # 最终验收总汇报
    └── workspace/                      # .gitignore 忽略：存放合成视频、切片、Spec、截图与 api_usage.json

### 四、严格按 Milestone 0 → Milestone 5 顺序推进
每完成一个 Milestone，先跑通该阶段测试并提交一次清晰的 git commit，同时更新 `.agent/PROGRESS.md`：

#### Milestone 0：仓库基线、长任务五件套与火山引擎联通性验证
1. 完善 `.gitignore`，保留原有 `AGENT.md` 与 `README.md`，切出工作分支 `feat/magic-cloth-mvp`（若当前尚未初始化 git commit，先将现有基线文件做初始提交）。
2. 创建 `.agent/` 下全部 5 个文档（`GOAL.md`、`PLAN.md`、`PROGRESS.md`、`DECISIONS.md`、`ACCEPTANCE.md`），写明本次范围、预算红线与验收项。
3. 在 `pipeline/` 下初始化独立 Python `.venv` 并安装依赖（含 `pytest`、`ruff`、`httpx`、`pydantic`、`pillow`、`numpy` 等）。
4. 实测 2 次最小化真实火山 API 探活（1 次文本调用 `deepseek-v4-1-flash-261214`，1 次 64×64 测试图视觉调用 `doubao-seed-2-2-turbo-261215`），验证 `llm_client.py` 预算计数器和错误处理正常。
5. 探测本机 `java`、`adb`、`emulator -list-avds` 是否可用，将结果记入 `.agent/PROGRESS.md`。

#### Milestone 1：React Native 底座 + `void-kit` + `_template` 样板布
1. 在 `app/` 初始化精简的 React Native（Expo + TypeScript）工程，安装 `react-native-reanimated`、`react-native-gesture-handler` 及 Jest 测试工具。
2. 实现 `host/networkGuard.ts`：在应用入口最顶部加载，彻底封死 `fetch`、`XMLHttpRequest`、`WebSocket`，调用即抛 `VoidNetworkBlockedError`。
3. 实现 `void-kit/`：确定性 `seededRng`、`fakeDelay`、`memoryStore` 一键重置、以及全局 `PopupOverlay`（支持按交互步数或固定延时弹出高仿关闭按钮广告/更新弹窗）。
4. 实现 `host/registry.ts` 与 `host/HostShell.tsx`：提供极简布匹列表、支持通过 Deep Link `magiccloth://open/<id>?seed=<n>` 直达指定布匹并重置状态。
5. 手写 `cloths/_template/`（2 页面：信息流列表 + 详情页，含点赞、下拉刷新、1 个突发弹窗配置），确保代码干净规范、可直接作为多 Agent 的参考样板。
6. 验收门禁：`npx tsc --noEmit` 与 `npm test` 全部通过（单测必须显式断言 `fetch`/`XHR`/`WebSocket` 均被拦截）。

#### Milestone 2：懒人合成视频原料 + 火山引擎前段管线（00 → 03）
1. 实现 `00_gen_sample_video.py`：用 Pillow + FFmpeg 程序化合成一段逼真的 **1080×2400 竖屏社交 App 演示录屏**（`workspace/inbox/sample.mp4`，约 18~25 秒，15~24fps），画面包含：
   - 清晰的移动端顶部状态栏、底部 3 Tab 导航栏；
   - 依次演示 **首页信息流（含下拉刷新动画）→ 点击卡片进入详情页（含点赞变红）→ 弹出突发广告弹窗并点右上角关闭 → 切换到消息/个人页**；
   - 每次点击瞬间在画面上叠加半透明红色触摸圆点，模拟开启了“显示点按操作”。
2. 实现 `01_slice.py`：用 FFmpeg + 帧差检测切出稳定关键帧、转场片段及触摸红点坐标，输出 `slices_manifest.json`。
3. 实现 `02_recognize.py`：用 `asyncio.Semaphore` 并发调用 `doubao-seed-2-2-turbo-261215` 解析关键帧的页面类型、视觉配色 Token、组件树与页面跳转拓扑。
4. 实现 `03_build_spec.py`：调用 `deepseek-v4-1-flash-261214` 清洗脱敏，产出严格通过 Pydantic 校验的 `cloth_spec.json`、`mock_seed.json` 与本地静态资源索引。
5. 验收门禁：编写全 Mock 单测并通过 `ruff` + `pytest`；然后对 `workspace/inbox/sample.mp4` 实跑一次 `00 -> 01 -> 02 -> 03` 真实链路，产出真实 `cloth_spec.json` 与 `mock_seed.json`。

#### Milestone 3：多 Agent 异步织布车间（04）+ 红线门禁 + 自动织出首块魔法布
1. 实现 `pipeline/common/redline_gate.py`：静态检查目标布匹目录，拦截任何网络库导入（`axios`、`socket.io` 等）、`fetch(`/`XMLHttpRequest`/`WebSocket`、数据库库（`sqlite`、`realm`、`mmkv` 等）以及 `http://`/`https://` 外链。
2. 实现 `04_weave_agents.py`：基于 `asyncio` 实现轻量化多 Agent 协作：
   - **架构师 Agent**（`deepseek-v4-1-flash-261214`）：读 `cloth_spec.json` 和 `app/src/cloths/_template/` 样板契约，拆解页面清单、共享状态与突发弹窗配置。
   - **页面织布工 Agent 组**（并发调用 `deepseek-v4-1-flash-261214`）：按页面并行生成 RN TypeScript 页面组件、本地 Mock 数据与入口注册代码，写入 `app/src/cloths/demo_social/` 并注册到 `registry.ts`。
   - **自动门禁校验**：自动运行 `redline_gate.py` + `npx tsc --noEmit`；若存在 TS 报错或红线违规，自动将错误信息回传给修复 Agent 修正（**最多重试 2 轮**，严控预算）。
3. 验收门禁：全自动织出 `app/src/cloths/demo_social/`，通过 `redline_gate`、`npx tsc --noEmit` 与 `npm test`。

#### Milestone 4：视觉质检（05）与 Android 模拟器实测（带优雅降级）
1. 实现 `05_visual_check.py`：支持将“原始视频关键帧”与“渲染后页面截图”成对喂给 `doubao-seed-2-2-turbo-261215`，输出结构化视觉差异报告（布局还原度打分、错位/缺失元素清单、修复建议）并保存为 `workspace/runs/demo_social/visual_diff.json` 与 `reports/visual_check.md`。
2. **Android 模拟器实测**：
   - 若 M0 探测到 `java`、`adb` 与 AVD 就位：尝试用 Expo/Gradle 构建或运行 Android Debug 包并在无头 AVD 上拉起 `demo_social`，通过 `adb exec-out screencap -p` 抓图后跑完 `05_visual_check.py`，并在 `finally` 中关闭模拟器与 Metro。
   - **3 次失败优雅降级**：若 Android 原生构建或模拟器因依赖/网络/虚拟化连续失败 3 次，立刻停止折腾并将原因记录到 `.agent/DECISIONS.md`（标明 `ANDROID_EMULATOR: BLOCKED`），改用 Expo Web / 静态渲染截图或合成对比帧完成 `05_visual_check.py` 的真实 VLM 端到端验证，确保管线代码和报告格式完全跑通。

#### Milestone 5：一键离线复验脚本、文档收口与最终汇报
1. 编写 `scripts/verify_mvp.ps1`：一键执行 Python `ruff` + `pytest`（全离线 Mock）、`redline_gate` 检查、`app/` 的 `tsc --noEmit` + `npm test`，**零 API 额度消耗**，全部退出码为 0。
2. 更新 `README.md`、`.agent/PROGRESS.md`、`.agent/ACCEPTANCE.md`，生成最终汇报 `reports/mvp_summary.md`（含 API 真实调用次数统计、已织出布匹清单、视觉质检得分、任何 BLOCKED 项及后续人工接入真实录屏的一行命令）。
3. 执行最终校验确认 `git status` 干净、无密钥/大视频入库、无残留后台进程后完成最终提交。

### 五、最终向我汇报
完成后请直接输出简明中文总结：
1. M0 ~ M5 各阶段完成状态与关键 commit hash。
2. `.\scripts\verify_mvp.ps1` 实跑结果（Python 测试数、TS 与 Jest 测试数、红线门禁结果）。
3. 火山引擎真实 API 调用统计（`deepseek-v4-1-flash-261214` 与 `doubao-seed-2-2-turbo-261215` 分别调用次数 / 总预算 50）。
4. 自动织出的 `demo_social` 魔法布结构、视觉质检结果，以及 Android 模拟器实测状态（如有 BLOCKED 项请如实列出原因）。
5. 后续我把真实手机录屏 `.mp4` 丢进 `workspace/inbox/` 跑全链路的一键命令。

现在请先读取 `AGENT.md`，然后从 Milestone 0 开始全自动执行。
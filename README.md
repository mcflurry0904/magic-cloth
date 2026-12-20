## 关于名字：Magic Cloth（魔法布）

名字取自安徒生童话《皇帝的新装》——那块在空织布机前织就、实际上并不存在的布。

在故事里，两个织布工对着空气煞有介事地比划，宣称布上织着最精妙的花纹；而在工程世界里，我们把这出荒诞戏法反过来做成了一门正经手艺。`magic-cloth` 的背面空无一物：没有庞大的业务后端，没有真实的推荐算法，没有账号体系，也没有封号与风控的代价。它只把真实 App 中最核心、最棘手的垂直交互界面织在表层——信息流、评论抽屉、私信窗、冷不丁弹出的干扰框——然后安静地铺在屏幕上。

我们明知背后全是空气，但隔着镜头看过来的人或机器，却会信以为真，兢兢业业地滑动、停顿、点击、避坑。一场骗局，在这里成了一座零成本、可复现的织布练习场。

它就叫“魔法布”，不加任何故作高深的前缀，也不隶属于某一台特定的机器。无论落在屏幕上的是一根机械臂的硅胶指头、一段虚拟触控流、一个视觉 Agent，还是开发者自己的拇指，它都一视同仁。

留住这个带点土气和童话感的名字，算是给项目立一块路标：**表面足以乱真，内里轻如空气。**

---

## 架构总览（MVP）

```text
magic-cloth/
├── AGENT.md                  # 第一准则（只读遵守）
├── .agent/                   # 长任务状态机与决策记录（GOAL/PLAN/PROGRESS/DECISIONS/ACCEPTANCE）
├── pipeline/                 # Python 异步视频切片 + VLM 识别 + 多 Agent 织布管线
│   ├── common/               # config / Pydantic v2 契约 / 50 次预算熔断客户端 / 静态红线门禁
│   ├── 00_gen_sample_video.py# 合成 1080×2400 竖屏社交 App 演示录屏
│   ├── 01_slice.py           # FFmpeg + NumPy 帧差切片 + 瞬态红色触摸点坐标检测
│   ├── 02_recognize.py       # 并发调用 doubao-seed-2-2-turbo-261215 识别页面与跳转拓扑
│   ├── 03_build_spec.py      # 调用 deepseek-v4-1-flash-261214 清洗脱敏产出 cloth_spec & mock_seed
│   ├── 04_weave_agents.py    # 架构师 + 并行页面织布工 + 红线/TS 自动修复闭环
│   ├── 05_visual_check.py    # 对比原始关键帧与渲染截图，产出结构化视觉差异报告
│   └── tests/                # 全离线 Mock 单元测试（0 API 消耗）
├── app/                      # React Native (Expo + TypeScript) 单壳底座
│   ├── src/host/             # networkGuard（硬封死 fetch/XHR/WebSocket）、registry、HostShell
│   ├── src/void-kit/         # seededRng、fakeDelay、memoryStore、PopupOverlay
│   └── src/cloths/           # _template（手写样板布）+ demo_social（多 Agent 自动织出）
├── scripts/verify_mvp.ps1    # 零 API 消耗的一键离线复验脚本
└── reports/                  # 视觉质检报告 visual_check.md 与总汇报 mvp_summary.md
```

## 环境前置条件

- **Python 3.12+**（已在 Windows Python 3.14.7 + `uv` 下验证；使用 `Pillow + numpy + ffmpeg`，无需编译 OpenCV）
- **Node.js 20+**（已在 Node 24.15.0 + npm 11.12.1 下验证）
- **FFmpeg**（已在 `PATH` 中可用）
- **火山引擎凭证**（仅在运行 `02` / `03` / `04` / `05` 真实管线时需要，严禁写入代码库）：
  - `VOLCENGINE_API_KEY`（必填）
  - `VOLCENGINE_BASE_URL`（可选，默认 `https://ark.cn-beijing.volces.com/api/v3`）
- **Android 模拟器工具链**（可选，用于真机/AVD 调试）：JDK 17 (`C:\Android\Jdk17`)、Android SDK (`C:\Android\Sdk`)、AVD (`magic_cloth_api35`)。

## 快速安装

```powershell
# 1. 初始化 Python 管线虚拟环境
uv venv pipeline\.venv
uv pip install --python pipeline\.venv\Scripts\python.exe pytest pytest-asyncio ruff httpx pydantic pillow numpy

# 2. 安装 React Native 底座依赖
cd app
npm install
cd ..
```

## 一键离线复验（零 API 消耗）

```powershell
.\scripts\verify_mvp.ps1
```

该脚本强制开启 `MAGIC_CLOTH_OFFLINE=1`，依次执行：
1. Python `ruff check`
2. Python `pytest`（全 Mock）
3. `redline_gate` 静态红线扫描（`_template` 与 `demo_social`）
4. `app/` 的 `npx tsc --noEmit`
5. `app/` 的 `npm test -- --watchAll=false`（含 `fetch` / `XMLHttpRequest` / `WebSocket` 运行时熔断断言）

## 接入真实手机录屏 `.mp4` 跑全链路

将你的竖屏操作录屏（建议在手机开发者选项中开启“显示点按操作”）放入 `workspace/inbox/my_app.mp4`，然后一行命令串跑 `01 -> 05`：

```powershell
$env:PYTHONPATH = "$PWD\pipeline"; $py = ".\pipeline\.venv\Scripts\python.exe"; $id = "my_app"; & $py pipeline\01_slice.py --video workspace\inbox\$id.mp4 --run-id $id; & $py pipeline\02_recognize.py --run-id $id; & $py pipeline\03_build_spec.py --run-id $id; & $py pipeline\04_weave_agents.py --run-id $id; & $py pipeline\05_visual_check.py --run-id $id
```

> 说明：真实模型调用在 `pipeline/common/llm_client.py` 中受全局 50 次预算上限保护，实时落盘至 `workspace/api_usage.json`。

## React Native 底座与 Deep Link 启动

- 运行底座：
  ```powershell
  cd app
  npx expo start
  ```
- Deep Link 直达指定布匹并固定随机种子：
  - `magiccloth://open/_template?seed=42`
  - `magiccloth://open/demo_social?seed=42`
  - 可选参数：`&page=feed|detail|messages|profile`、`&chrome=0`（隐藏右上角极简控制胶囊以获得 100% 纯净画面）。

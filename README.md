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
│   ├── common/               # config / Pydantic v2 契约 / 可选调用上限与计量 / 静态红线门禁
│   ├── 00_gen_sample_video.py# 合成 1080×2400 竖屏社交 App 演示录屏
│   ├── 01_slice.py           # 稳定区间、导航栏与边缘特征去重，可选触点检测
│   ├── 02_recognize.py       # 并发调用 doubao-seed-2-2-turbo-261215 识别页面与跳转拓扑
│   ├── 03_build_spec.py      # 合并交互态并生成脱敏规格与本地虚构数据
│   ├── 04_weave_agents.py    # 架构师 + 并行页面织布工 + 红线/TS 自动修复闭环
│   ├── 05_visual_check.py    # 对比原始关键帧与渲染截图，产出结构化视觉差异报告
│   └── tests/                # 全离线 Mock 单元测试（0 API 消耗）
├── app/                      # React Native (Expo + TypeScript) 单壳底座
│   ├── src/host/             # networkGuard（硬封死 fetch/XHR/WebSocket）、registry、HostShell
│   ├── src/void-kit/         # seededRng、fakeDelay、memoryStore、PopupOverlay
│   └── src/cloths/           # _template、demo_social、qq、playground
├── service/                  # 宿主机 Magic Cloth Provider v1、目录与 ADB / mock 后端
├── config/service.yaml       # Provider 监听地址、Weaver 与机位绑定
├── tests/                    # Provider 离线契约测试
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
3. `redline_gate` 静态红线扫描全部布匹
4. `app/` 的 `npx tsc --noEmit`
5. `app/` 的 `npm test -- --watchAll=false`（含 `fetch` / `XMLHttpRequest` / `WebSocket` 运行时熔断断言）

## 宿主机 Magic Cloth Provider v1

在仓库根目录使用上面的 Python 虚拟环境。只有宿主机上的 Python 进程收发 HTTP 请求。手机端沿用离线 Deep Link，无需模型凭证。

```powershell
$py = ".\pipeline\.venv\Scripts\python.exe"
uv pip install --python $py -r service\requirements.txt
& $py -m service serve --port 8795 --weaver-url http://127.0.0.1:8790
```

默认监听 `127.0.0.1:8795`，向 Weaver 的 `/api/v1/cloths/providers/register` 上报四块布和八个机位。Weaver 离线时仍可挂载，服务按 1、2、5 秒退避，之后每 5 秒重试。租期默认 30 秒，心跳间隔默认 10 秒，必须小于租期的一半。心跳返回 404 时立即重注册。按 Ctrl+C 退出时最多等待 2 秒注销。

无 Weaver、无设备时，可用默认 mock 配置执行 `& $py -m service serve --no-register`。在另一个 PowerShell 窗口试挂载。

```powershell
$url = 'http://127.0.0.1:8795'
Invoke-RestMethod "$url/health"
Invoke-RestMethod "$url/api/v1/cloths"
$slot = "$url/api/v1/slots/phone_01"
$body = '{"cloth_id":"playground","route":"whack","seed":42,"params":{"theme":"pool","chaos":"1"}}'
Invoke-RestMethod "$slot/mount" -Method Post -ContentType application/json -Body $body
Invoke-RestMethod "$url/api/v1/slots"
Invoke-RestMethod "$slot/unmount" -Method Post
```

挂载只需传 `cloth_id`，缺省使用该布的 `default_route`、种子 `42` 和空参数。示例生成 `magiccloth://open/playground?seed=42&route=whack&chrome=0&chaos=1&theme=pool`。机位列表中已挂载的条目与挂载响应相同，空闲条目包含 `slot_id`、`backend` 和 `mounted: false`。状态只保存在内存中，重启后清空。

### 机位与目录

默认 [config/service.yaml](config/service.yaml) 将 `phone_01` 至 `phone_08` 绑定为 mock。使用已安装离线 Release 的设备或 `magic_cloth_api35` 时，确保 `adb` 在 PATH 中，按 `adb devices` 显示的序列号替换第一个绑定，其余机位可保留原配置。

```yaml
default_backend: mock
slot_bindings:
  phone_01:
    backend: adb
    serial: emulator-5554
    package: com.magiccloth.host
    timeout_s: 15
    force_stop_on_unmount: true
  phone_02: {backend: mock}
```

- `default_backend: mock` 允许按需挂载未列出的机位。设置为 `null` 后仅允许已配置机位。注册时只上报显式绑定的机位 ID。
- ADB 挂载调用 `am start -W`，卸载默认执行 `am force-stop`。设置 `force_stop_on_unmount: false` 可只清除记录。未知布匹或严格模式下的未知机位返回 404，非法路由或参数返回 422，ADB 失败返回 502 并保留上次成功状态。
- 命令行参数优先于环境变量和 YAML。用 `--config FILE` 选择配置，环境变量使用 `MAGIC_CLOTH_` 加大写字段名，例如 `MAGIC_CLOTH_PORT` 和 `MAGIC_CLOTH_WEAVER_URL`。`MAGIC_CLOTH_SLOT_BINDINGS` 接收完整 JSON 对象。默认按监听地址和端口生成上报地址，跨主机时用 `--base-url` 指定 Weaver 可访问的地址。服务没有身份验证，请仅在可信环境开放。
- [service/catalog.yaml](service/catalog.yaml) 同时用于注册和 `GET /api/v1/cloths`。已在 App 中实现的新布只需在清单中增加条目并重启 Provider。启动时校验 `app/src/cloths/<cloth_id>`、路由和 JSON Schema。`_template` 以 `internal: true` 展示。布匹的 `params_schema` 限定 Deep Link 字符串参数，技能的 `skill`、`label`、`parameters` 描述 Weaver 可用的宏及其 JSON Schema。Provider 仅负责挂载和卸载。

Provider 单独复验，全部使用进程内 HTTP 和模拟 ADB。

```powershell
.\pipeline\.venv\Scripts\ruff.exe check --config pipeline\pyproject.toml service tests
.\pipeline\.venv\Scripts\python.exe -m pytest -v tests\test_provider_service.py
```

## 接入真实手机录屏 `.mp4` 跑全链路

将竖屏录屏放入 `workspace/inbox/`。触摸标记可选。默认最多 12 帧，分栏及浮层较多时可提高上限。阶段 02 和 05 会把缩放后的画面发送给配置的视觉模型，只使用获授权的素材。原录屏、识别结果、截图和详细评语均保存在被 Git 忽略的 `workspace/`。

```powershell
$py = ".\pipeline\.venv\Scripts\python.exe"
$id = "my_app"
& $py pipeline\01_slice.py --video workspace\inbox\$id.mp4 --run-id $id --max-keyframes 17
& $py pipeline\02_recognize.py --run-id $id
& $py pipeline\03_build_spec.py --run-id $id
& $py pipeline\04_weave_agents.py --run-id $id
```

阶段 04 会重写目标布匹。保留已打磨的源码时，直接用现有源码构建。各路由的截图放入 `workspace/runs/<id>/screenshots/<route>.png` 后运行 `05_visual_check.py --run-id <id>`。阶段 03 对 `qq` 使用封闭的功能词表和独立的虚构种子，禁止原始文案进入代码生成。其他项目使用模型合成，入库前也应审核隐私。

调用默认不限次数，`VOLCENGINE_MAX_CALLS` 可设置累计上限。每次请求派发前计入 `workspace/api_usage.json`，重试单独计数。`MAGIC_CLOTH_OFFLINE=1` 阻止真实模型调用。

### QQ 离线 Release 与模拟器质检

使用已有 Gradle 缓存和 Android SDK，在仓库根目录执行。模拟器脚本使用 `magic_cloth_api35` 和 5556 端口，会替换模拟器上已安装的同包应用，结束后关闭本次启动的 AVD。

```powershell
$env:NODE_ENV = "production"
$env:EXPO_OFFLINE = "1"
Push-Location app
try {
    if (!(Test-Path android)) { npx expo prebuild --platform android --no-install }
    Set-Location android
    .\gradlew.bat :app:assembleRelease --offline --no-daemon --max-workers=4 "-PreactNativeArchitectures=x86_64" --init-script ..\..\scripts\android-short-path.gradle
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
    New-Item -ItemType Directory -Force ..\..\workspace\builds | Out-Null
    Copy-Item app\build\outputs\apk\release\app-release.apk ..\..\workspace\builds\magic-cloth-x86_64.apk
} finally { Pop-Location }
& .\pipeline\.venv\Scripts\python.exe scripts\capture_qq.py
if ($LASTEXITCODE -ne 0) { throw 'Capture failed' }
& .\pipeline\.venv\Scripts\python.exe pipeline\05_visual_check.py --run-id qq
```

## React Native 底座与 Deep Link 启动

- 运行底座：
  ```powershell
  cd app
  npx expo start
  ```
- Deep Link 直达指定布匹并固定随机种子：
  - `magiccloth://open/_template?seed=42`
  - `magiccloth://open/demo_social?seed=42`
  - `magiccloth://open/qq?seed=42&route=messages&chrome=0` 支持 `messages`、`add_friend`、`search`、`chat`、`contacts`。
  - 可选参数：`&page=feed|detail|messages|profile`、`&chrome=0`（隐藏右上角极简控制胶囊以获得 100% 纯净画面）。

## Playground · 掌上触觉游乐场

已有自包含 Release 的设备可用以下 PowerShell 命令打开大厅。

```powershell
adb shell "am start -W -a android.intent.action.VIEW -d 'magiccloth://open/playground?seed=42&route=hub&chrome=0' com.magiccloth.host"
```

将 `hub` 换为 `canvas`、`pads`、`whack`、`cards`、`grid2048`、`fidget` 或 `bloom` 即可进入对应玩具。可追加 `&theme=pool` 或 `&theme=plum` 换色，默认使用 `studio`。追加 `&chaos=1` 启用按手势次数触发的捣蛋卡片。切换玩具开启新一局，顶部复位键重建当前玩具，换色保留局面。

本卡带只使用本地资源。离线运行 `.\scripts\verify_mvp.ps1`，按上方 Release 步骤构建至复制 APK 为止。无需运行录屏识别、织布或视觉模型。

见 [Playground 玩法、实拍与验收记录](reports/playground_showcase.md)。关闭模拟器后，运行 `.\pipeline\.venv\Scripts\python.exe scripts\verify_playground_emulator.py --round replay` 可重新安装并验收八个路由。脚本使用专用的 `magic_cloth_api35`，会清空该模拟器的 logcat，重写本机 `workspace/runs/playground/replay/` 下的截图与日志，并在结束时关闭模拟器。

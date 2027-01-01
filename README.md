# Magic Cloth

`magic-cloth`（魔法布）是一个离线、纯内存运行的移动端 UI 仿真底座与自动织布管线。它只负责在屏幕表层复刻真实 App 的页面布局、交互手感和随机弹窗，不接真实业务后端、账号体系或网络请求，供机械臂、虚拟触控流、视觉模型或人工直接操作。

## 环境前置与快速安装

- **Python 3.12+**（已在 Windows Python 3.14 + `uv` 下验证；使用 `Pillow + numpy + ffmpeg`，无需编译 OpenCV）
- **Node.js 20+**（已在 Node 24 + npm 11 下验证）
- **FFmpeg**（已在 `PATH` 中可用）
- **火山引擎凭证**（仅运行 `02` / `03` / `04` / `05` 真实模型管线时需要，严禁写入代码库）：
  - `VOLCENGINE_API_KEY`（必填）
  - `VOLCENGINE_BASE_URL`（可选，默认 `https://ark.cn-beijing.volces.com/api/v3`）
- **Android 模拟器工具链**（可选，真机或 AVD 调试用）：JDK 17 (`C:\Android\Jdk17`)、Android SDK (`C:\Android\Sdk`)、AVD (`magic_cloth_api35`)。

```powershell
# 1. 初始化 Python 管线与 Provider 虚拟环境
uv venv pipeline\.venv
uv pip install --python pipeline\.venv\Scripts\python.exe pytest pytest-asyncio ruff httpx pydantic pillow numpy
uv pip install --python pipeline\.venv\Scripts\python.exe -r service\requirements.txt

# 2. 安装 React Native 底座依赖
cd app
npm install
cd ..
```

## 一键离线复验（零 API 消耗）

```powershell
.\scripts\verify_mvp.ps1
```

该脚本强制开启 `MAGIC_CLOTH_OFFLINE=1` 并清零密钥环境变量，依次执行：
1. Provider `ruff check`（`service/`、`tests/`）
2. Provider 离线 `pytest`（`tests/test_provider_service.py`）
3. Pipeline `ruff check`（`pipeline/`）
4. Pipeline 离线 `pytest`（`pipeline/tests/`，全 Mock）
5. `redline_gate` 静态红线扫描 `app/src/cloths/`
6. `app/` TypeScript 检查（`npx tsc --noEmit`）
7. `app/` Jest 单元测试（`npm test -- --watchAll=false`，含 `fetch` / `XMLHttpRequest` / `WebSocket` 运行时熔断断言）

脚本末尾会校验 `workspace/api_usage.json` 的调用增量为 `0`。

## 宿主机 Magic Cloth Provider v1

宿主机 Python 进程负责向 Weaver 注册、维护心跳与管理机位状态；手机端只通过离线 Deep Link 启动，不连网、不持模型凭证。

```powershell
$py = ".\pipeline\.venv\Scripts\python.exe"
& $py -m service serve --port 8795 --weaver-url http://127.0.0.1:8790
```

默认监听 `127.0.0.1:8795`，向 Weaver 的 `/api/v1/cloths/providers/register` 上报 [service/catalog.yaml](service/catalog.yaml) 中的 4 块布和 [config/service.yaml](config/service.yaml) 中的 8 个机位。Weaver 离线时按 1、2、5 秒退避重试，之后每 5 秒重试；租期默认 30 秒，心跳间隔默认 10 秒（必须小于租期的一半），心跳返回 404 时立即重注册，Ctrl+C 退出时最多等待 2 秒注销。

无 Weaver、无真机或模拟器时，可加 `--no-register` 启动本地 mock 模式测试挂载：

```powershell
& $py -m service serve --no-register
```

在另一个 PowerShell 窗口调试接口（访问 `127.0.0.1` 请确保未被系统代理拦截）：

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

挂载只传 `cloth_id` 时，默认使用该布的 `default_route`、种子 `42` 和空参数。上例生成 `magiccloth://open/playground?seed=42&route=whack&chrome=0&chaos=1&theme=pool`。机位状态只保存在内存中，重启后清空。mock 机位还支持 `GET /api/v1/slots/{slot_id}/screen.jpg` 与 `POST /api/v1/slots/{slot_id}/touch` 虚拟画面和触控注入。

### 机位绑定与目录配置

默认 [config/service.yaml](config/service.yaml) 将 `phone_01` 至 `phone_08` 绑定为 `mock`。连接真机或 `magic_cloth_api35` 时，确保 `adb` 在 `PATH` 中，按 `adb devices` 输出的序列号替换对应机位：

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

- `default_backend: mock` 允许按需挂载未列出的机位；改为 `null` 后仅允许已配置的机位，未知机位返回 404。
- ADB 挂载执行 `am start -W`，卸载默认执行 `am force-stop`（设 `force_stop_on_unmount: false` 则只清除内存记录）。未知布匹返回 404，非法路由或参数返回 422，ADB 执行失败返回 502 并保留上次成功状态。
- 参数优先级为：命令行参数 > `MAGIC_CLOTH_*` 环境变量 > YAML。可用 `--config FILE` 指定配置文件，或用 `MAGIC_CLOTH_PORT`、`MAGIC_CLOTH_WEAVER_URL`、`MAGIC_CLOTH_SLOT_BINDINGS`（JSON 对象）覆盖。跨主机时用 `--base-url` 指定 Weaver 可访问的地址。Provider 无鉴权，仅在可信内网使用。
- [service/catalog.yaml](service/catalog.yaml) 同时驱动注册信息和 `GET /api/v1/cloths`。新增布匹时需同步实现 `app/src/cloths/<cloth_id>` 并重启 Provider（启动时校验目录、路由和 `params_schema`）。`_template` 标为 `internal: true`。

单独复验 Provider（进程内 HTTP + 模拟 ADB）：

```powershell
.\pipeline\.venv\Scripts\ruff.exe check --config pipeline\pyproject.toml service tests
.\pipeline\.venv\Scripts\python.exe -m pytest -v tests\test_provider_service.py
```

## React Native 底座与 Deep Link 启动

- 启动 Metro 调试：
  ```powershell
  cd app
  npx expo start
  ```
- Deep Link 直达指定布匹并固定随机种子：
  - `magiccloth://open/_template?seed=42`
  - `magiccloth://open/demo_social?seed=42`
  - `magiccloth://open/qq?seed=42&route=messages&chrome=0`（支持 `messages`、`add_friend`、`search`、`chat`、`contacts`）
  - `magiccloth://open/playground?seed=42&route=hub&chrome=0`（支持 `hub`、`canvas`、`pads`、`whack`、`cards`、`grid2048`、`fidget`、`bloom`）
  - 通用参数：`&route=<route>`（兼容 `&page=<route>`）、`&chrome=0`（隐藏右上角底座浮球）、`&popup=<id>`。

## Playground · 掌上触觉游乐场

在已安装离线 Release APK 的设备或模拟器上可直接拉起大厅：

```powershell
adb shell "am start -W -a android.intent.action.VIEW -d 'magiccloth://open/playground?seed=42&route=hub&chrome=0' com.magiccloth.host"
```

将 `hub` 替换为 `canvas`、`pads`、`whack`、`cards`、`grid2048`、`fidget` 或 `bloom` 可直达对应玩具；可追加 `&theme=pool` 或 `&theme=plum` 切换配色（默认 `studio`），追加 `&chaos=1` 开启按触摸次数触发的干扰卡片。该布匹仅依赖本地资源，无需调用视觉或代码模型。

玩法说明与实拍验收记录见 [reports/playground_showcase.md](reports/playground_showcase.md)。关闭模拟器后，可用专用 `magic_cloth_api35` 复跑八个路由的真机验收（脚本会清空该模拟器的 logcat、重写 `workspace/runs/playground/replay/` 并于结束时关闭模拟器）：

```powershell
.\pipeline\.venv\Scripts\python.exe scripts\verify_playground_emulator.py --round replay
```

## 接入真实手机录屏 `.mp4` 跑全链路

将授权使用的竖屏录屏放入 `workspace/inbox/`（如 `workspace/inbox/my_app.mp4`）。`02` 与 `05` 阶段会将缩放后的画面发往配置的视觉模型；原视频、识别结果、截图和评审记录统一保存在被 Git 忽略的 `workspace/` 下。

```powershell
$py = ".\pipeline\.venv\Scripts\python.exe"
$id = "my_app"
& $py pipeline\01_slice.py --video workspace\inbox\$id.mp4 --run-id $id --max-keyframes 17
& $py pipeline\02_recognize.py --run-id $id
& $py pipeline\03_build_spec.py --run-id $id
& $py pipeline\04_weave_agents.py --run-id $id
```

- 阶段 01 默认最多抽取 12 帧（可通过 `--max-keyframes` 调整）。
- 阶段 03 对 `qq` 使用封闭功能词表与独立虚构数据，禁止原始隐私文案进入生成代码。
- 阶段 04 会覆盖写入 `app/src/cloths/<id>/`；若需保留手工打磨后的代码，跳过阶段 04 直接打包即可。
- 将各路由渲染截图放入 `workspace/runs/<id>/screenshots/<route>.png` 后，可执行 `pipeline\05_visual_check.py --run-id <id>` 生成视觉对比报告。
- 模型调用计数写入 `workspace/api_usage.json`，设置 `VOLCENGINE_MAX_CALLS` 可开启累计上限，设置 `MAGIC_CLOTH_OFFLINE=1` 可禁止真实模型请求。

### 离线 Release APK 构建与 QQ 模拟器质检

在仓库根目录执行离线 Gradle 构建（通过 `scripts/android-short-path.gradle` 限制 CMake 对象路径长度，避开 Windows 260 字符 `MAX_PATH` 问题）。`scripts/capture_qq.py` 使用 `magic_cloth_api35`（`emulator-5556`），结束后关闭该模拟器：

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

## 仓库目录

```text
magic-cloth/
├── AGENT.md                        # 仓库第一准则与跨仓红线
├── README.md                       # 本文件
├── config/service.yaml             # Provider 监听端口、Weaver 地址与机位绑定
├── service/                        # 宿主机 Magic Cloth Provider v1（catalog、backends、registrar）
├── pipeline/                       # 异步视频切片、VLM 识别、脱敏规格与多 Agent 织布管线
│   ├── common/                     # config、Pydantic 契约、llm_client、redline_gate
│   ├── 00_gen_sample_video.py      # 合成 1080×2400 竖屏社交演示录屏
│   ├── 01_slice.py                 # 稳定区间切分与关键帧去重
│   ├── 02_recognize.py             # 并发 VLM 页面与跳转拓扑识别
│   ├── 03_build_spec.py            # 合并交互态并生成虚构脱敏数据
│   ├── 04_weave_agents.py          # 架构师 + 并行织布工 + 红线/TS 自修复闭环
│   ├── 05_visual_check.py          # 双图视觉质检与报告生成
│   └── tests/                      # 管线全离线 Mock 单元测试
├── app/                            # React Native（Expo + TypeScript）单壳底座
│   ├── AGENTS.md                   # App 底座开发与红线规范
│   ├── App.tsx                     # 入口（首行安装 networkGuard）
│   └── src/
│       ├── host/                   # networkGuard、registry、HostShell
│       ├── void-kit/               # ClothRouter、seededRng、fakeDelay、memoryStore、PopupOverlay
│       └── cloths/                 # _template、demo_social、qq、playground
├── tests/                          # Provider 离线契约测试
├── scripts/                        # verify_mvp.ps1、android-short-path.gradle、模拟器验收脚本
└── reports/                        # 验收总结与视觉质检报告（mvp_summary.md 等）
```

开发者或接手的 Agent 请先阅读 [AGENT.md](AGENT.md) 和 [app/AGENTS.md](app/AGENTS.md)。

## 常见问题

- **离线复验报错**：确认已运行快速安装中的 `uv pip install`（包含 `service\requirements.txt`）和 `app\npm install`，且未在环境变量中遗漏 `pipeline\.venv`。
- **Android 离线 Gradle 编译因路径过长失败**：确保传入 `--init-script ..\..\scripts\android-short-path.gradle`，不要手工修改生成的 `app/android/` 目录。
- **Provider 无法注册到 Weaver**：先检查 Weaver（默认 `8790`）是否已启动，再确认未被本机代理（`HTTP_PROXY` / `HTTPS_PROXY`）劫持 `127.0.0.1` 请求；仅单测或本地调试可使用 `--no-register`。
- **ADB 挂载返回 502**：用 `adb devices` 核对设备序列号与 `config/service.yaml` 一致，且设备上已安装 `com.magiccloth.host`（即离线打包的 `magic-cloth-x86_64.apk`）。

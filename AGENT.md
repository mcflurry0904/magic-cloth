# Magic Cloth Agent 协作指南

## 项目原点与第一准则

`magic-cloth`（魔法布）得名于《皇帝的新装》里那块在空织布机前织出的“不存在的布”——表面足以乱真，内里轻如空气。在编写或修改任何代码前，必须始终遵守这三层边界：

- **表层像真的**：专注 1:1 复刻真实 App 的垂直业务界面、交互手感、动效与突发弹窗，让视觉与交互系统无法分辨真假。
- **内里是空的**：坚决克制后端膨胀，不构建真实业务服务端与账号存储体系，一切状态保持轻量、纯内存、可复现。
- **立场是中立的**：`magic-cloth` 独立存在，不绑定特定硬件或上层框架——无论是机械臂、3D 仿真探头、GUI Agent 还是人类手指，只忠实响应标准交互事件。

## 目录结构

```text
magic-cloth/
├── app/            # React Native (Expo + TypeScript) 单壳底座与布匹实现（详见 app/AGENTS.md）
├── service/        # 宿主机 Magic Cloth Provider v1（FastAPI 8795、目录校验、mock/ADB 后端、Weaver 注册）
├── config/         # service.yaml（默认监听端口、Weaver 地址、8 机位绑定）
├── pipeline/       # Python 视频切片、VLM 识别、脱敏规格合成、多 Agent 织布与视觉质检
├── scripts/        # verify_mvp.ps1、android-short-path.gradle、模拟器验收脚本
├── tests/          # Provider 离线契约测试（test_provider_service.py）
└── reports/        # 视觉质检与验收报告（mvp_summary.md、playground_showcase.md 等）
```

## 校验与测试命令

在仓库根目录 `C:\repo\magic-cloth` 的 Windows 原生 `pwsh` 中执行：

```powershell
# 一键全量离线门禁（覆盖 Provider、Pipeline、红线扫描、TS 类型检查、Jest 单测）
.\scripts\verify_mvp.ps1
```

单独复验 Provider：

```powershell
.\pipeline\.venv\Scripts\ruff.exe check --config pipeline\pyproject.toml service tests
.\pipeline\.venv\Scripts\python.exe -m pytest -v tests\test_provider_service.py
```

前端 / 底座专项规则与命令见 [app/AGENTS.md](app/AGENTS.md)。

## 安全与离线红线

1. **严禁联网与外部持久化**：
   - 底座入口 `app/App.tsx` 首行安装 `networkGuard`（`app/src/host/networkGuard.ts`），运行时硬熔断 `fetch`、`XMLHttpRequest`、`WebSocket`。
   - `app/src/cloths/` 下所有布匹代码必须通过 `pipeline/common/redline_gate.py` 静态扫描（禁止外部 URL、网络库/API、本地数据库/持久化存储及 `Math.random()`/`Date.now()`/`new Date()`）。
   - `app/app.json` 已禁用 `android.permission.INTERNET`。
2. **离线运行保护与密钥隔离**：
   - 日常校验与单测必须保持 `MAGIC_CLOTH_OFFLINE=1`，确保 `workspace/api_usage.json` 增量为 `0`。
   - **严禁在任何代码、日志、提交或文档中打印、写入或提交真实 API Key**（如 `VOLCENGINE_API_KEY`），仅允许通过环境变量传入。
   - 原始录屏、生成中间产物、截图与调用计数统一放在被 `.gitignore` 忽略的 `workspace/` 中，禁止把真实隐私文案写入源码或报告。
3. **跨仓边界（只读原则）**：
   - 在 `magic-cloth` 内开发时，同级仓库（`loom-workspace`、`weaver`、`loom-gateway`、`virtual-loom-3d`、`loom-arena`、`loom-cog`）默认**只读**，严禁跨仓修改。
   - Provider（`8795`）仅通过 HTTP 向 `weaver`（`8790`）注册、心跳并响应机位挂载，或按配置向 `virtual-loom-3d` 推送虚拟画面帧。

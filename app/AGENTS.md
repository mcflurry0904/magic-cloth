# `app/` 开发与红线规范

本目录是 Magic Cloth 的 React Native 单壳底座（Expo SDK 58 + React Native 0.88 + TypeScript 6 + Jest 30）。所有前端界面、路由状态与随机弹窗都在本地纯内存中运行。

## 技术栈与目录结构

- 包管理器使用 **`npm`**（存在 `package-lock.json`，**不要使用 `bunx`**）。
- **没有使用 `expo-router` 或 `src/app/`**。实际入口与路由结构如下：
  - `App.tsx`：应用入口，首行调用 `installNetworkGuard(true)` 后渲染 `HostShell`。
  - `src/host/HostShell.tsx`：单壳容器，负责布匹启动列表、Deep Link 解析（`magiccloth://open/<id>?seed=<n>&route=<route>&chrome=<0|1>`）及一键确定性重置。
  - `src/host/registry.ts`：布匹注册表与 Deep Link 参数解析器。
  - `src/host/networkGuard.ts`：运行时网络熔断器（硬拦截 `fetch`、`XMLHttpRequest`、`WebSocket`，抛出 `VoidNetworkBlockedError`）。
  - `src/void-kit/ClothRouter.tsx`：多页面布匹的轻量内存路由、Tab 栏、加载层与硬件返回键处理。
  - `src/void-kit/`：`seededRng.ts`、`fakeDelay.ts`、`memoryStore.ts`、`PopupOverlay.tsx`。
  - `src/cloths/index.ts`：静态注册清单（`_template`、`demo_social`、`qq`、`playground`）。

## 常用与校验命令

在 `C:\repo\magic-cloth\app` 下使用 `pwsh` 执行：

```powershell
npm install                     # 安装依赖（勿用 bunx）
npx expo start                  # 启动本地 Metro 调试服务
npx tsc --noEmit                # TypeScript 类型检查
npm test -- --watchAll=false    # 运行全部 Jest 单元测试
```

在仓库根目录 `C:\repo\magic-cloth` 运行全量门禁（包含静态红线扫描、`tsc` 与 Jest）：

```powershell
.\scripts\verify_mvp.ps1
```

## Android 本地离线 Release 构建

本项目使用**本地离线 Gradle 构建**，**不使用 EAS 云端构建**（`eas build`）。

- `app.json` 已配置 `scheme: "magiccloth"`、`package: "com.magiccloth.host"` 并禁用 `android.permission.INTERNET`。
- 如需重新生成原生工程目录，执行 `npx expo prebuild --platform android --no-install`；不要手改生成的 `android/` 目录内部文件。
- Windows 下 Ninja 易受 260 字符 `MAX_PATH` 限制失败，构建 Release APK 时必须从 `app\android` 挂载根目录的短路径脚本 `..\..\scripts\android-short-path.gradle`：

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
```

## 强制红线规则

1. **网络熔断不得旁路**：`App.tsx` 必须在首行导入并执行 `src/host/networkGuard.ts`；严禁移除或削弱对 `fetch`、`XMLHttpRequest`、`WebSocket` 的拦截。
2. **`redline_gate` 合规**：`src/cloths/<id>/` 下的所有 `.ts` / `.tsx` / `.js` / `.jsx` / `.json` 文件必须零违规通过 `pipeline/common/redline_gate.py`：
   - 禁止非确定性调用：`Math.random()`、`Date.now()`、`new Date()`（统一用 `src/void-kit/seededRng.ts`）。
   - 禁止任何网络库导入（`axios`、`ky`、`socket.io`、`swr`、`@tanstack/react-query` 等）与网络 API（`fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`navigator.sendBeacon`）。
   - 禁止任何外部 URL（`http://`、`https://`、`ws://`、`wss://`）。
   - 禁止本地数据库与持久化存储（`sqlite`、`realm`、`mmkv`、`async-storage`、`indexedDB` 等）。
3. **纯内存确定性重置**：所有布匹状态仅保存在内存中（推荐通过 `ClothRouter` + `memoryStore.ts`），当 `seed` 或 `resetNonce` 变化时必须完整重置。
4. **交付前必跑**：每次改动后必须通过 `npx tsc --noEmit`、`npm test -- --watchAll=false` 与根目录 `.\scripts\verify_mvp.ps1`。

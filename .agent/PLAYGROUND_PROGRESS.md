# Playground 进度

仅在 magic-cloth 内工作。分支 `feat/magic-cloth-playground` 从干净的 `main@ea1dec8` 切出。API 台账起点 115，SHA-256 为 `ECBABB4579574B6C78459BF55FDA75AD90BB3C3A8A915C843DF61682C77A403F`。

## M0 · 基线与设计

通读规范、历史决策、Host、void-kit、现有卡带和验证、构建与 ADB 脚本。核实本地 JDK、SDK 和 magic_cloth_api35，无运行中的模拟器。按本次纯离线要求使用本地依赖和 Gradle，不使用脚手架建议的在线文档、云构建或历史项目的模型管线。详见 [设计与验收矩阵](PLAYGROUND_DESIGN.md)。

`scripts/verify_mvp.ps1` 五关通过。Ruff 通过，Pytest 18/18，红线 24 文件零违规，TSC 通过，Jest 5 套 21/21，API 增量 0。

## M1 · 卡带、机身和触控引擎

注册七个玩具与大厅。只为 playground 增加可选启动参数。机身使用真实安全区、三组配色与可缩放印花，触点发出至多三组并发的原生动画。重置世代销毁旧特效及弹窗。已用 verify_mvp 验证 18 项 Pytest、33 个源文件零违规、TSC 与 6 套 33 个 Jest 全绿，台账未变。

## M2 · 七个可独立操作的玩具

完成三种画笔及回放、30 键四模式灯阵、30 秒追光、六张原创几何海报、四向合并与撤销、120 Hz 固定步长弹珠台，以及可叠印的 6/10/14 轴花火镜。新增 31 项交互和模型测试。使用本地缓存的 Prettier 统一新增源码格式。

verify_mvp 通过，Ruff、18/18 Pytest、47 个布匹文件零违规、TSC 及 10 套 64/64 Jest，API 增量 0。并发 Jest 首次退出有工作进程超时提示，单进程 --detectOpenHandles 复验 64/64，通过且无开放句柄报告。

## M3 · 离线复核与首包

专项扫描无网络、链接、数据库、随机源或敏感信息命中。verify_mvp 再次全绿（18/18、47 文件、64/64、API +0），Jest 正常退出。复制既有原生归档到已忽略的 app/android，保留原归档，按 README 的离线短路径方案增量编译。Gradle 410 项中 389 项已是最新，JS bundle 重新生成。首包 25,114,796 字节，耗时 86.85 秒。aapt dump permissions 未发现 INTERNET，dump badging 仅 x86_64。首包 SHA-256 为 D19AFF182D12B897A2245D5E4D7C46C3FB57C0C6A0D7547721E391679194F572，日志在 workspace/runs/playground/first。

## M4 · 三个版本实拍，两次改版复验

新增 scripts/verify_playground_emulator.py 与 [本地图文报告](../reports/playground_showcase.md)。逐页检查原始 1080 × 2400 和 540 × 1200 预览。第一轮修整花面、牌底、画坊高光与触控范围，纠正换色测试点。第二轮完善印章位置、花瓣分层、滑动插值、键帽动画复用与手势、得分读数。第二包 25,115,840 字节，定稿 25,118,228 字节，均仅 x86_64，清单无 INTERNET。定稿 SHA-256 为 95F24E9DD1A3C26A31494379D6AE29CF84A0965CDE171412063CD8BAAC03F6EE。

首轮大厅差分失败、进程查询超时以及一次独立复跑时系统桌面弹窗拦截输入均保留记录。改用 Windows 进程快照与前台窗口检查。replay 轮完整成功，8/8 COLD 与触控通过，7/7 复位通过，4 个加测、双主题切换与弹窗关闭通过。两次定稿的初始画面去除系统栏后逐像素一致。指定 logcat 异常为零，模拟器残留 0。两组定稿证据各 33 对 PNG，61 个本地链接验证有效。离线五关 18/18、47 文件、68/68、API +0，独立验收脚本 Ruff 通过。

## M5 · 收口

最终 verify_mvp.ps1 五关通过。Ruff 通过，Pytest 18/18，红线扫描 47 文件零违规，tsc --noEmit 通过，Jest 10 套 68/68（基线 21 项，新增 47 项）。API 增量 0，115 次历史计数和台账 SHA-256 均与起点一致。aapt 再次核实最终副本只有 x86_64 且不含 INTERNET。README 增补独立实拍入口。

基线对比确认 AGENT.md、三个旧布匹与原测试、void-kit、依赖、应用清单配置及 verify_mvp.ps1 均未改动。新增和修改共 36 个文本文件，无大文件或二进制。已将本次构建的原生目录归档到 workspace/runs/playground/android-build，app/android 不再存在。自动审批拒绝递归删除格式工具，改为保留在忽略目录 workspace/tools/prettier-3.8.1，并用它复核了新增代码格式。验收图和日志在 workspace/runs/playground/replay，无残留模拟器进程。

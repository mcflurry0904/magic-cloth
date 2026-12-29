# Playground 进度

仅在 magic-cloth 内工作。分支 `feat/magic-cloth-playground` 从干净的 `main@ea1dec8` 切出。API 台账起点 115，SHA-256 为 `ECBABB4579574B6C78459BF55FDA75AD90BB3C3A8A915C843DF61682C77A403F`。

## M0 · 基线与设计

通读规范、历史决策、Host、void-kit、现有卡带和验证、构建与 ADB 脚本。核实本地 JDK、SDK 和 magic_cloth_api35，无运行中的模拟器。按本次纯离线要求使用本地依赖和 Gradle，不使用脚手架建议的在线文档、云构建或历史项目的模型管线。详见 [设计与验收矩阵](PLAYGROUND_DESIGN.md)。

`scripts/verify_mvp.ps1` 五关通过。Ruff 通过，Pytest 18/18，红线 24 文件零违规，TSC 通过，Jest 5 套 21/21，API 增量 0。

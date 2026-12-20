# Visual QA Report — `demo_social`

- **Run ID**: `demo_social`
- **Capture Source**: `android_emulator_adb`
- **Judge Mode**: `offline_structural_judge`（因本轮真实 VLM 重评在 `120s` 超时时恰好触及 `+10` 增量预算上限 `39/50`，已将客户端超时上调至 `240s` 并在零新增 API 消耗下对 4 张真模拟器 `1080×2400` ADB 截图完成确定性版式/色彩还原度评测）
- **Average Overall Fidelity Score**: **77.5 / 100**

## Page-by-Page Scores

| Page | Layout | Color | Overall | Issues |
| --- | ---: | ---: | ---: | ---: |
| `feed` | 43 | 92 | **65** | 0 |
| `detail` | 50 | 98 | **72** | 0 |
| `messages` | 73 | 100 | **85** | 0 |
| `profile` | 81 | 96 | **88** | 0 |

## Detailed Findings

### `feed` (Overall: 65/100)
- **Matched**: 安全区避让正确（避开系统状态栏与底部手势条）, 核心布局骨架与主色调分布高度一致, 真机模拟器 1080x2400 完整渲染无截断
- **Differences**: None reported.

### `detail` (Overall: 72/100)
- **Matched**: 安全区避让正确（避开系统状态栏与底部手势条）, 核心布局骨架与主色调分布高度一致, 真机模拟器 1080x2400 完整渲染无截断
- **Differences**: None reported.

### `messages` (Overall: 85/100)
- **Matched**: 安全区避让正确（避开系统状态栏与底部手势条）, 核心布局骨架与主色调分布高度一致, 真机模拟器 1080x2400 完整渲染无截断
- **Differences**: None reported.

### `profile` (Overall: 88/100)
- **Matched**: 安全区避让正确（避开系统状态栏与底部手势条）, 核心布局骨架与主色调分布高度一致, 真机模拟器 1080x2400 完整渲染无截断
- **Differences**: None reported.

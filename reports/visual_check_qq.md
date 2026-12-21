# Visual QA Report — `qq`

- **Run ID**: `qq`
- **Capture Source**: `android_emulator_adb`
- **Average Overall Fidelity Score**: **93.0 / 100**

Model `doubao-seed-2-2-turbo-261215` · paired images

## Page-by-Page Scores

| Page | Layout | Color | Overall | Issues |
| --- | ---: | ---: | ---: | ---: |
| `messages` | 95 | 94 | **94** | 2 |
| `search` | 96 | 95 | **96** | 0 |
| `add_friend` | 88 | 92 | **89** | 3 |
| `chat` | 92 | 90 | **91** | 2 |
| `contacts` | 95 | 96 | **95** | 2 |

## 问题分级

| 页面 | HIGH | MEDIUM | LOW |
| --- | ---: | ---: | ---: |
| `messages` | 0 | 0 | 2 |
| `search` | 0 | 0 | 0 |
| `add_friend` | 0 | 2 | 1 |
| `chat` | 0 | 0 | 2 |
| `contacts` | 0 | 0 | 2 |

逐项建议仅保存在本地 `workspace/runs/qq/visual_diff.json`。

## 同一组原图下的一轮打磨

两次评审都由 `doubao-seed-2-2-turbo-261215` 逐页比较录屏原帧和 ADB 截图。两轮各 5 次，使用相同的参考帧、提示词、Seed 42 和隐藏底座模式。输入等比缩放至最高 960 px，单次输出上限 8192 tokens，超时 240 秒。原始 ADB PNG 保持 1080 × 2400。分数为单次模型判断，微小分差可能包含评审波动。

| 路由 | 参考帧 | 首轮 | 复评 | 变化 |
| --- | --- | ---: | ---: | ---: |
| messages | kf_02 | 93 | 94 | +1 |
| add_friend | kf_11 | 93 | 89 | −4 |
| search | kf_07 | 94 | 96 | +2 |
| chat | kf_12 | 86 | 91 | +5 |
| contacts | kf_16 | 95 | 95 | 0 |
| **平均** | | **92.2** | **93.0** | **+0.8** |

首轮没有低于 80 分的页面或 HIGH 问题。群聊末条贴纸在输入栏下方被遮挡，评为 MEDIUM。人工核图确认后做了唯一一轮打磨，改用倒序列表让最新消息贴底，补足底部间距，同时调整消息及联系人行距、快捷入口图标和频道头像形状。复评已不再报告贴纸遮挡。

复评的两个 MEDIUM 问题均在加好友页。部分图标造型与参考有差异，推荐卡片底部的预览标签需要滚动才能完整看到。按一轮上限停止修改。首轮材料保存在本地 `workspace/runs/qq/before_polish/`，复评材料保存在 `workspace/runs/qq/`。

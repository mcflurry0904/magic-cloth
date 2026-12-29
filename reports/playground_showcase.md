# Playground  ·  掌上触觉游乐场

一台能用手指换面板的小机器。大厅的大花盘可以直接打开花火镜。底栏把玩具印花缩成单色小图标，顶部记录最近一次触摸的动作、方向、时长和连击次数。换色时保留局面，换玩具时开启新局。顶部复位会清除当前玩具的内容和纪录，同一颗种子会再现相同开局。

下方预览来自 API 35 无头模拟器里安装的 Release，点图打开 1080 × 2400 原图。截图在本地忽略目录中，单独克隆仓库后请按文末步骤生成。

## 试玩路线

| 页面 | 直达链接 | 值得拍的动作 |
| --- | --- | --- |
| 玩具盒 | `magiccloth://open/playground?seed=42&route=hub&chrome=0` | 点换色，再按任一印花。三组配色依次是奶油、泳池、莓果。 |
| 流光画坊 | `magiccloth://open/playground?seed=42&route=canvas&chrome=0` | 按住蓄墨，松手后从慢到快画弧。换星砂和印章叠色，按重放重绘。 |
| 节拍灯阵 | `magiccloth://open/playground?seed=42&route=pads&chrome=0` | 扫过整行，留意邻键波纹和电平柱。可切锁灯、瞬亮、扫频与泡泡，整盘戳完自动回填。 |
| 追光街机 | `magiccloth://open/playground?seed=42&route=whack&chrome=0` | 先点右边的金星，再双击左上的紫块。笑脸 10 分、限时金星 30 分、双击 25 分，红叉扣 15 分，连击最高五倍。 |
| 海报滑场 | `magiccloth://open/playground?seed=42&route=cards&chrome=0` | 短拖让卡面弹回，再右甩喜欢、左甩略过或上抛珍藏。六张原创印花按种子洗牌。 |
| 数字熔炉 | `magiccloth://open/playground?seed=42&route=grid2048&chrome=0` | 依次滑动 ← ↑ → ↓ ← ↑，第六步得 132 分。撤一步再上滑，紫色 64 会在原位重现。 |
| 机关盒子 | `magiccloth://open/playground?seed=42&route=fidget&chrome=0` | 关重力、转角度、推高推力，再反向弹射。飞行中仍可拨动强弹和重力。 |
| 花火镜 | `magiccloth://open/playground?seed=42&route=bloom&chrome=0` | 手指离轴心远近控制花瓣半径，甩开的角速度决定余转。试试 6、10、14 轴叠印。 |

可附加 `&theme=studio`、`&theme=pool` 或 `&theme=plum`。捣蛋默认关闭，使用 `&chaos=1` 或顶部拨钮打开。捣蛋卡片复用 void-kit，按触摸次数触发，右上角 × 和下方按钮都能关掉。所有分数和作品只存在内存中。画坊为保证连续涂画的响应速度，保留最近 24 笔，累计最多 360 个采样点，长笔画会抽稀。

## main 复验 · 交互中断与恢复

这一版按玩具的实际可用区域定位触点。画坊、灯阵、花火镜、海报和弹珠台都用自身的布局尺寸计算坐标。数字熔炉四边留出相同的间距。粒子从松手点绽开，底座控制条和安全区引起的位置偏移由粒子层自己测量。

| 场景 | 复验动作与预期 |
| --- | --- |
| 画坊 | 按住 800 ms 再快甩。墨团按总时长变大，起笔宽度按最近一次采样计算。第 25 笔挤掉第一笔时，其余笔画沿用原编号。 |
| 灯阵 | 扫频中扫过键盘，波纹跟随刚触及的键，下一拍回到扫描列。按住已破的泡泡，空坑保持原大小。 |
| 追光 | 命中即换靶，手指抬起仍算一次操作。捣蛋卡挡住游戏时，计时和目标一起冻结。再来一局保留纪录、换一套目标，复位则回到种子 42 的初始局。 |
| 海报 | 一次右滑后连点五次。每次打断都结算上一张，六次投票恰好翻完一圈。 |
| 机关 | 弹珠停稳后保留落点，调整任何机关才回到发射口，发射计数不变。横穿旋钮中心时暂时脱开，离开中心后重新跟手。 |
| 花火 | 余转时再落指，从屏幕上当前角度继续。切换花瓣、羽片或珍珠，现有花轮和后续落笔统一变形。 |

底座保留 `seed`、`route`、`page`、`chrome`、`popup` 的语义，将其他查询字段按字符串传给卡带。只有玩具盒解释 `theme` 和 `chaos`。从大厅选玩具不消耗捣蛋步数。

### 实测发现与回归证据

第一次跑新增的追光场景时，第四次触摸后还没显示弹窗，下一次本应关闭弹窗的点击反而把它打开，导致停表、重开和复位检查失败。[首次记录](../workspace/runs/playground/review-initial/capture.json) 保留了这次异常。由于按下就会换靶，命中的图案可能在松手前被卸载。改为让常驻格位独占触摸，复验时特意按住金星跨过换靶，画面显示 [HOLD 513ms 和 +30](../workspace/runs/playground/review/screens/whack-hold.png)。

第四次操作后，间隔 2.4 秒拍摄的 [第一帧](../workspace/runs/playground/review/screens/whack-paused.png) 和 [第二帧](../workspace/runs/playground/review/screens/whack-covered.png) 的 PNG 哈希完全相同，时钟停在 28 秒。关闭后从 [27 秒](../workspace/runs/playground/review/screens/whack-closed.png) 继续到 [25 秒](../workspace/runs/playground/review/screens/whack-resumed.png)。自然超时后再开局保留最高分 30，金星从第二行移到第三行，点复位恢复初始布局且纪录归零。

| 弹窗停表 | 再来一局 | 顶部复位 |
| --- | --- | --- |
| [![停表](../workspace/runs/playground/review/preview/whack-paused.png)](../workspace/runs/playground/review/screens/whack-paused.png) | [![重开](../workspace/runs/playground/review/preview/whack-rematch.png)](../workspace/runs/playground/review/screens/whack-rematch.png) | [![复位](../workspace/runs/playground/review/preview/whack-reset.png)](../workspace/runs/playground/review/screens/whack-reset.png) |

| 弹珠停稳 | 调参归位 | 六次投票 |
| --- | --- | --- |
| [![停稳](../workspace/runs/playground/review/preview/fidget-still.png)](../workspace/runs/playground/review/screens/fidget-still.png) | [![归位](../workspace/runs/playground/review/preview/fidget-dock.png)](../workspace/runs/playground/review/screens/fidget-dock.png) | [![连投](../workspace/runs/playground/review/preview/cards-wrap.png)](../workspace/runs/playground/review/screens/cards-wrap.png) |

弹珠停稳后拨回正向，球回到左侧虚线起点，弹射 01 和击中 06 均保留。海报一圈后回到太阳花，略过、珍藏和喜欢各 02 票。

### 本轮设备数据

在 `magic_cloth_api35` 上安装最新包，按首发同一口径测量主体差异。8 个路由全部冷启动成功并通过局部画面断言。7 个玩具复位差异最大 0.012%，低于 0.25% 上限。9 项加测及莓果主题捣蛋弹窗开关全部通过。logcat 中 FATAL EXCEPTION、Fatal signal、RedBox、VoidNetworkBlockedError、应用 ANR、ReactNativeJS 错误均为 0。模拟器退出后进程残留为 0。

| 路由 | 冷启动 | 触控差异 | 复位差异 | 原始 PNG |
| --- | ---: | ---: | ---: | --- |
| hub | 1220 ms | 62.111% | 换色进画坊 | [初始](../workspace/runs/playground/review/screens/hub.png) · [触控后](../workspace/runs/playground/review/screens/hub-after.png) |
| canvas | 1215 ms | 32.64% | 0% | [初始](../workspace/runs/playground/review/screens/canvas.png) · [触控后](../workspace/runs/playground/review/screens/canvas-after.png) |
| pads | 998 ms | 27.086% | 0.012% | [初始](../workspace/runs/playground/review/screens/pads.png) · [触控后](../workspace/runs/playground/review/screens/pads-after.png) |
| whack | 929 ms | 16.533% | 0% | [初始](../workspace/runs/playground/review/screens/whack.png) · [触控后](../workspace/runs/playground/review/screens/whack-after.png) |
| cards | 801 ms | 64.982% | 0% | [初始](../workspace/runs/playground/review/screens/cards.png) · [触控后](../workspace/runs/playground/review/screens/cards-after.png) |
| grid2048 | 910 ms | 30.304% | 0% | [初始](../workspace/runs/playground/review/screens/grid2048.png) · [触控后](../workspace/runs/playground/review/screens/grid2048-after.png) |
| fidget | 1028 ms | 12.228% | 0% | [初始](../workspace/runs/playground/review/screens/fidget.png) · [触控后](../workspace/runs/playground/review/screens/fidget-after.png) |
| bloom | 808 ms | 31.52% | 0% | [初始](../workspace/runs/playground/review/screens/bloom.png) · [触控后](../workspace/runs/playground/review/screens/bloom-after.png) |

### 最新离线包

[自包含 x86_64 Release](../workspace/builds/magic-cloth-x86_64.apk) 共 25,122,160 字节。SHA-256 为 `04E512173D5E14DA0EF0FDA2824D16E17DAB17678E9A8E7F48B284ED8CEEB807`。[增量构建](../workspace/runs/playground/review/build.json) 用时 86.48 秒，Gradle 410 项中执行 21 项。aapt 核实仅 x86_64，权限无 INTERNET。Ruff、18 项 Pytest、48 文件红线扫描、TSC、13 套 100 项 Jest 全部通过，较首发新增 32 项 Jest，API 调用增量为 0。

## 首发镜头验收

固定种子 42，关闭 Host 胶囊。每个路由先 `am force-stop`，再经系统 VIEW Intent 打开，核对包名、Activity、`LaunchState: COLD` 和进程。冷启动列取 `am start -W` 的 TotalTime，不含启动模拟器和截图等待。

验证脚本用 ADB 注入 tap、swipe 和连续的 DOWN/MOVE/UP，直接保存 screencap PNG。主体矩形从 (38, 375) 到 (1042, 2090)，不含系统栏、顶部手势标签和底部导航。任一 RGB 通道绝对差至少 32 即记为变化像素，主体变化至少 2% 且各页局部信号达标才通过。色块识别容许每个通道 ±12。顶部复位后对同一区域再次比对，容差 0.25%。时间、动画帧及手势采样密度会影响差分大小。

画坊长按 930 ms，画连续弧，再快划并切到星砂。灯阵扫三行再点一键。追光按画面金色像素的重心点击，并同时检查得分区。卡牌要求短拖回弹、持拖出现薄荷绿章、甩出后进入黄色海报。数字熔炉检查第六步紫块位置。机关盒需要反向、重力、旋钮、推力和弹射数五处同时响应。花火镜单独检测花心区域。

| route | 冷启动 | 主体变化 | 局部证据 | 复位差异 |
| --- | ---: | ---: | --- | ---: |
| hub | 1575 ms | 62.111% | 泳池黄绿新增像素 218087 | 换色后进画坊 |
| canvas | 1074 ms | 32.489% | 长按落点深色减少像素 97744 | 0% |
| pads | 993 ms | 27.037% | 上三行变化 67.419% | 0.013% |
| whack | 854 ms | 16.48% | 金星减少像素，得分区同步变化 24855 | 0% |
| cards | 897 ms | 65.141% | 新海报黄色净增像素 347946 | 0% |
| grid2048 | 955 ms | 28.897% | 第一行第二格紫色像素 35300 | 0% |
| fidget | 825 ms | 13.341% | 反向开关紫色净增像素 54065 | 0% |
| bloom | 898 ms | 29.952% | 花心区域变化 56.642% | 0.061% |

| 页面 | 初始 | 触控后 |
| --- | --- | --- |
| hub | [![实拍 hub](../workspace/runs/playground/replay/preview/hub.png)](../workspace/runs/playground/replay/screens/hub.png) | [![实拍 hub-after](../workspace/runs/playground/replay/preview/hub-after.png)](../workspace/runs/playground/replay/screens/hub-after.png) |
| canvas | [![实拍 canvas](../workspace/runs/playground/replay/preview/canvas.png)](../workspace/runs/playground/replay/screens/canvas.png) | [![实拍 canvas-after](../workspace/runs/playground/replay/preview/canvas-after.png)](../workspace/runs/playground/replay/screens/canvas-after.png) |
| pads | [![实拍 pads](../workspace/runs/playground/replay/preview/pads.png)](../workspace/runs/playground/replay/screens/pads.png) | [![实拍 pads-after](../workspace/runs/playground/replay/preview/pads-after.png)](../workspace/runs/playground/replay/screens/pads-after.png) |
| whack | [![实拍 whack](../workspace/runs/playground/replay/preview/whack.png)](../workspace/runs/playground/replay/screens/whack.png) | [![实拍 whack-after](../workspace/runs/playground/replay/preview/whack-after.png)](../workspace/runs/playground/replay/screens/whack-after.png) |
| cards | [![实拍 cards](../workspace/runs/playground/replay/preview/cards.png)](../workspace/runs/playground/replay/screens/cards.png) | [![实拍 cards-after](../workspace/runs/playground/replay/preview/cards-after.png)](../workspace/runs/playground/replay/screens/cards-after.png) |
| grid2048 | [![实拍 grid2048](../workspace/runs/playground/replay/preview/grid2048.png)](../workspace/runs/playground/replay/screens/grid2048.png) | [![实拍 grid2048-after](../workspace/runs/playground/replay/preview/grid2048-after.png)](../workspace/runs/playground/replay/screens/grid2048-after.png) |
| fidget | [![实拍 fidget](../workspace/runs/playground/replay/preview/fidget.png)](../workspace/runs/playground/replay/screens/fidget.png) | [![实拍 fidget-after](../workspace/runs/playground/replay/preview/fidget-after.png)](../workspace/runs/playground/replay/screens/fidget-after.png) |
| bloom | [![实拍 bloom](../workspace/runs/playground/replay/preview/bloom.png)](../workspace/runs/playground/replay/screens/bloom.png) | [![实拍 bloom-after](../workspace/runs/playground/replay/preview/bloom-after.png)](../workspace/runs/playground/replay/screens/bloom-after.png) |

| 盖章中 | 捣蛋弹窗 | 关闭后 |
|---|---|---|
| [![实拍 cards-stamp](../workspace/runs/playground/replay/preview/cards-stamp.png)](../workspace/runs/playground/replay/screens/cards-stamp.png) | [![实拍 chaos](../workspace/runs/playground/replay/preview/chaos.png)](../workspace/runs/playground/replay/screens/chaos.png) | [![实拍 dismissed](../workspace/runs/playground/replay/preview/dismissed.png)](../workspace/runs/playground/replay/screens/dismissed.png) |

**复现检查**　两次定稿拍摄使用同一份 APK。比较原图第 128 到 2319 行及半尺寸图的对应区域，8 个页面的开局像素完全一致。复位后最大变化 0.061%。真实触控后，灯阵 9 盏变为 19 盏，追光金星 +30，复位后双击紫块 +25。机关盒从 49°、63% 调到 73°、96%，截到弹珠第二次命中。莓果主题下第 4 次点按触发捣蛋卡片，点 × 返回原局。

附加实拍包括 [撤销星砂](../workspace/runs/playground/replay/screens/canvas-undo.png)、[泡泡压下](../workspace/runs/playground/replay/screens/pads-bubble.png)、[双击紫块](../workspace/runs/playground/replay/screens/whack-double.png)、[海报回弹](../workspace/runs/playground/replay/screens/cards-rebound.png)、[棋盘撤回](../workspace/runs/playground/replay/screens/grid2048-undo.png) 和 [再次合并](../workspace/runs/playground/replay/screens/grid2048-repeat.png)。

## 两次实拍修整

**首包 → 第二包**　逐页看原图时，太阳花的嘴角伸进眼睛，下一张的字露在底边，快滑笔迹的高光被后画的色段切断。改用透明侧边的笑弧、移正花心，给底牌加纸背，统一印字留白。画坊把外晕、主色与高光分层，替换示范曲线，细化月白色板，增加落笔扩散环。大厅数字卡图标缩小，给中文字留空间。

首轮七件玩具都产生预期变化，大厅换色却是 0%。从原图定位到输入点在按钮上方约 3 px。扩大顶部按钮可点范围，验收点击也移到按钮中心。首轮退出时全量进程枚举超时，检查确认没有模拟器残留。后续只查询指定进程，并逐路由收集日志。第二包全部通过，复位最大差异 0.061%。

**第二包 → 定稿**　缩到半尺寸后，手势小字容易漏看，三个顶部标签的基线也不齐。统一了图标占位，手势读数换成黄色标签。第二轮按住卡牌拍下的 LIKE 章超出右边，改成印章随拖动方向向内收。追光保留上一击实际加减分，灯阵按格子相对距离复用波纹曲线。花火镜的大羽片曾盖住花心，改为小圈在前、按触点半径换色，甩动结束吸附回对称轴。画坊在 Android 合并的移动事件之间补色与宽度，单次最多分为六段。

| 第一轮花面 | 第二轮花面 | 定稿持拖 |
| --- | --- | --- |
| [![初稿](../workspace/runs/playground/first/preview/cards.png)](../workspace/runs/playground/first/screens/cards.png) | [![二稿](../workspace/runs/playground/second/preview/cards.png)](../workspace/runs/playground/second/screens/cards.png) | [![定稿](../workspace/runs/playground/replay/preview/cards-stamp.png)](../workspace/runs/playground/replay/screens/cards-stamp.png) |

| 第二轮花火 | 定稿花火 |
| --- | --- |
| [![二稿](../workspace/runs/playground/second/preview/bloom-after.png)](../workspace/runs/playground/second/screens/bloom-after.png) | [![定稿](../workspace/runs/playground/replay/preview/bloom-after.png)](../workspace/runs/playground/replay/screens/bloom-after.png) |

## 首发包与日志

- 首发 x86_64 Release 共 25,118,228 字节，SHA-256 为 `95F24E9DD1A3C26A31494379D6AE29CF84A0965CDE171412063CD8BAAC03F6EE`。Windows 离线增量编译 216.64 秒，Gradle 410 项中 389 项已是最新。aapt 只列出 x86_64，权限清单不含 INTERNET。见 [构建记录](../workspace/runs/playground/final/build.json)。
- 没有增加原生依赖。旧布匹与 void-kit 源码保持基线。Ruff、18 项 Pytest、47 文件红线检查、TypeScript 和 68 项 Jest 通过。API 台账保持 115 次，增量为 0。
- 定稿首次采集的 [结果](../workspace/runs/playground/final/capture.json) 已覆盖全部页面与加测，模拟器退出后的 PowerShell 进程查询超时，导致该次脚本返回失败。改用 Windows 原生进程快照。另一次开机时 [Pixel Launcher 的系统弹窗](../workspace/runs/playground/launcher-blocked/preview/hub.png) 遮挡输入，ADB 随后中断，该次结果排除。脚本增加开机缓冲及前台窗口校验，只对系统启动器的提示选等待，应用 ANR 仍判为失败。
- 上表采用脚本完整通过的同包复验。按路由采集 logcat，未发现 FATAL EXCEPTION、原生 Fatal signal、RedBox、VoidNetworkBlockedError、应用 ANR 或 ReactNativeJS 错误。退出后两种模拟器进程均为 0。

## 本地复验

在此仓库根目录的 PowerShell 运行。先按 [README](../README.md) 的 Windows 短路径构建步骤准备自包含 APK，确认 `magic_cloth_api35` 未启动、端口 5556 可用，设备保留默认的 1080 × 2400 分辨率与密度。运行脚本会在该专用模拟器上重新安装应用并清空 logcat，覆盖同名轮次的截图和验收记录。

```powershell
.\scripts\verify_mvp.ps1
.\pipeline\.venv\Scripts\python.exe -u scripts\verify_playground_emulator.py --round review
```

[验收结果](../workspace/runs/playground/review/capture.json) 和 [分路由采集的完整日志](../workspace/runs/playground/review/logcat.txt) 与图片在同一轮次目录。`review` 在常规验收后续测换靶、停表、再开局、连投和弹珠归位。脚本用 finally 收尾，并检查 emulator 和 qemu-system 进程。各轮原图和构建日志仅保存在本机，旧版本的截图需要保留的本机归档才能查看。

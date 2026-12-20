# Visual QA Report — `demo_social`

- **Run ID**: `demo_social`
- **Capture Source**: `static_cloth_renderer_fallback`
- **Average Overall Fidelity Score**: **71.2 / 100**

## Page-by-Page Scores

| Page | Layout | Color | Overall | Issues |
| --- | ---: | ---: | ---: | ---: |
| `feed` | 78 | 72 | **75** | 4 |
| `detail` | 62 | 82 | **64** | 6 |
| `messages` | 84 | 60 | **74** | 6 |
| `profile` | 66 | 91 | **72** | 6 |

## Detailed Findings

### `feed` (Overall: 75/100)
- **Matched**: 顶部关注/发现/同城标签栏及发现红色下划线, 白色圆角信息流卡片结构与卡片间距, 封面左下角分类胶囊标签, 标题、灰色摘要、作者头像昵称、右侧评论数胶囊的层级布局, 底部首页/消息/我的导航及首页红色选中态
- **Differences & Fix Suggestions**:
  - `[MEDIUM]` **系统状态栏**: 渲染图缺少原图中的14:20、5G和92%状态栏信息，顶部仅留空白安全区。 — *Fix*: 在页面顶部加入StatusBar，设置dark-content样式，并使用SafeAreaView或paddingTop匹配状态栏高度。
  - `[MEDIUM]` **封面占位图形**: 原图每张彩色封面内有白色圆形和两条白色圆角占位条，渲染图封面为纯色色块，缺少这些结构。 — *Fix*: 在封面容器内添加绝对定位的白色圆形和两个不同宽度的白色圆角矩形，保持与原图一致的间距和尺寸。
  - `[HIGH]` **第二、三张卡片配色顺序**: 原图第二张为绿色封面配绿色头像、第三张为蓝色封面配蓝色头像；渲染图将两者互换为蓝色和绿色。 — *Fix*: 将数码桌面卡片封面改为浅绿色、陈墨头像改为深绿色；将户外摄影卡片封面改为浅蓝色、南枝头像改为蓝色。
  - `[MEDIUM]` **卡片文案**: 第一张卡片标题与原图不同，且摘要文案比原图更长，部分文字接近卡片右边缘，存在拥挤或截断风险。 — *Fix*: 对齐目标数据文案，或为摘要Text设置numberOfLines={1}、ellipsizeMode='tail'并保留右侧内边距。

### `detail` (Overall: 64/100)
- **Matched**: 顶部导航栏的返回箭头、粉色圆形头像、用户名“林微光”和红边“+ 关注”按钮位置一致, 浅粉色大圆角头图容器、页面左右边距和整体纵向结构一致, 标题、正文、分割线、评论列表、底部固定输入栏的区块顺序一致, 评论卡片保持浅灰圆角背景，昵称加粗、正文为灰色的层级关系一致, 底部输入框与右侧评论计数按钮的双栏布局基本一致
- **Differences & Fix Suggestions**:
  - `[LOW]` **系统状态栏**: 渲染图缺少原稿顶部的 14:20、5G、92% 状态栏，顶部安全区间距也不同。 — *Fix*: 使用 SafeAreaView 或 StatusBar 占位，并设置与设计稿一致的顶部 paddingTop。
  - `[HIGH]` **头图内部元素**: 原稿头图包含白色大圆、右上两个白色圆角占位条和左下“精选推荐”胶囊，渲染图只剩空白粉色块。 — *Fix*: 在头图容器内用绝对定位补回圆形、两个圆角矩形和白底胶囊标签，或直接使用包含这些元素的头图资源。
  - `[MEDIUM]` **文章标题**: 渲染标题缺少“【上新】”前缀，与原稿标题“【上新】老厂房改造的日光书店”不一致。 — *Fix*: 校正标题文案并拼接“【上新】”，保持原有 fontSize、fontWeight 和颜色。
  - `[HIGH]` **正文段落**: 正文内容不同，且首行右侧被截断，没有像原稿一样完整换行显示为两行。 — *Fix*: 给正文 Text 设置 flexShrink:1、numberOfLines={0}、width:'100%'、paddingRight 和合适 lineHeight，并校正文案。
  - `[MEDIUM]` **评论列表**: 渲染为“共 3 条评论”并多出“陈墨”评论，且缺少每条评论右侧的“5分钟前”“12分钟前”时间戳。 — *Fix*: 使用正确评论数据和数量；在评论卡片头部用 flexDirection:'row'、marginLeft:'auto' 渲染灰色时间文本。
  - `[MEDIUM]` **底部输入框与计数按钮**: placeholder 为“写下你的评论...”而非“说点什么...”，计数为 129 而非 128；计数按钮变成浅粉底红色数字，原稿为浅灰底深色数字。 — *Fix*: 校正 placeholder 和计数值；计数容器设置 backgroundColor:'#f2f3f5'，图标和数字使用 color:'#111827'，移除粉红高亮态。

### `messages` (Overall: 74/100)
- **Matched**: 居中的“消息”标题与顶部分隔线, 浅灰背景上的四张白色圆角消息卡片, 圆形头像、加粗标题、灰色摘要、右侧时间的行结构, 红色未读圆形角标 3 和 1, 底部三栏导航，“消息”为红色选中态, 卡片间距、圆角和整体留白基本一致
- **Differences & Fix Suggestions**:
  - `[MEDIUM]` **系统状态栏**: 渲染图缺少 Original 中的 14:20、5G、92% 状态栏，顶部安全区表现不一致。 — *Fix*: 使用 SafeAreaView 包裹页面，并通过 StatusBar.currentHeight 或 safeAreaInsets.top 补充顶部内边距。
  - `[HIGH]` **会话头像配色**: 新增关注应为蓝色却显示粉色，陈墨应为绿色却显示蓝色，南枝应为橙色却显示绿色，橙色完全缺失。 — *Fix*: 为每条会话显式设置头像 backgroundColor：互动通知 #FF2D55、新增关注 #4285F4、陈墨 #10B981、南枝 #F59E0B。
  - `[MEDIUM]` **消息预览文案**: 互动通知、陈墨、南枝的摘要文案与 Original 不同且更长，首条摘要已接近右侧角标。 — *Fix*: 恢复设计稿中的固定 mock 文案，并为文本容器设置 paddingRight，同时使用 numberOfLines={1} 和 ellipsizeMode="tail"。
  - `[LOW]` **时间戳文本**: “15分钟前”变成“25分钟前”，“1小时前”变成“2小时前”，与 Original 数据不一致。 — *Fix*: 统一使用 Original 对应的 mock 时间字段，或由相同的格式化函数生成时间文案。
  - `[LOW]` **首条未读角标位置**: 摘要变长后，文字与红色角标间距过小，Original 中角标更独立地固定在卡片右侧。 — *Fix*: 将角标设为 position: absolute、right: 16，并给摘要文本设置 marginRight 或 paddingRight 避免贴近。
  - `[LOW]` **底部 Home 指示条**: Original 底部有黑色 Home 指示条，渲染图中缺失或未显示。 — *Fix*: 在底部导航下方保留 safeAreaInsets.bottom 区域，并按系统规范渲染 Home 指示条或安全区间距。

### `profile` (Overall: 72/100)
- **Matched**: 深色个人资料头部与红色圆形头像, 昵称、头像和三列数据统计结构, 双列圆角笔记卡片网格, 粉、蓝、绿、黄 pastel 卡片配色, 底部导航栏及红色“我的”选中态
- **Differences & Fix Suggestions**:
  - `[MEDIUM]` **顶部状态栏**: 渲染图缺少时间、5G 和电量等系统状态栏内容，头部直接从屏幕顶部开始。 — *Fix*: 添加 SafeAreaView 顶部内边距，并使用 StatusBar 保持与原图一致的状态栏高度和样式。
  - `[HIGH]` **个人简介与账号信息**: 账号变为 @magic_observer 且缺少“· 离线镜像空间”；简介文案不同，并在右侧被截断溢出。 — *Fix*: 替换为原始文案，给文本容器设置 flexShrink: 1、paddingHorizontal，并允许 numberOfLines={2} 或自动换行。
  - `[LOW]` **数据统计**: 数字缺少千分位逗号，第三项标签显示为“获赞”，原图为“获赞与收藏”。 — *Fix*: 使用 toLocaleString() 格式化数字，并将标签文本和字号调整为原图的“获赞与收藏”。
  - `[HIGH]` **内容分类标签栏**: 原图头部下方的“笔记(3) / 收藏(12) / 赞过(29)”白色圆角分段标签栏完全缺失。 — *Fix*: 在头部和卡片列表之间添加白色圆角容器，使用三个等宽 Tab，选中项加粗黑色，未选中项灰色。
  - `[MEDIUM]` **笔记卡片顺序与标题**: 第二行绿、黄卡片顺序与原图相反，且标题更长并被单行截断，如“三件好物提”“穿搭灵”。 — *Fix*: 按原始数据顺序排列卡片，标题设置 numberOfLines={2}、lineHeight 和合适字号，避免强行单行裁剪。
  - `[LOW]` **页面纵向间距**: 由于标签栏缺失，卡片区域整体上移，头部与内容区的比例和原图不一致。 — *Fix*: 恢复标签栏高度，并统一头部 paddingBottom、列表 paddingHorizontal 和卡片间距。

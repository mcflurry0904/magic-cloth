"""Locally authored replacements. The recording never supplies strings or images to this seed."""

from common.models import MockMessageItem, MockSeed, MockUserProfile

# Public controls only. Used as an allowlist when projecting private recordings.
QQ_CONTROLS = {
    "messages": (
        "消息",
        ["头像和在线状态", "+", "搜索", "会话摘要", "消息", "频道", "联系人", "动态"],
    ),
    "add_friend": (
        "加好友/群",
        [
            "找人",
            "找群",
            "搜索",
            "手机联系人",
            "扫一扫",
            "面对面添加",
            "条件查找",
            "面对面建群",
            "附近的人",
            "结伴交友",
            "可能感兴趣的人",
            "添加",
        ],
    ),
    "search": (
        "搜索",
        [
            "搜索输入",
            "取消",
            "网络查找",
            "全部",
            "用户",
            "群聊",
            "频道",
            "空间动态",
            "智能排序",
            "人数不限",
            "全国",
            "添加",
            "加入",
        ],
    ),
    "chat": ("群聊", ["群名及人数", "等级", "时间戳", "气泡", "文本输入", "工具栏", "表情"]),
    "contacts": (
        "联系人",
        [
            "头像",
            "加好友",
            "搜索",
            "可能感兴趣",
            "新朋友",
            "群通知",
            "分组",
            "好友",
            "群聊",
            "频道",
            "设备",
            "展开收起",
        ],
    ),
}

QQ_OVERLAYS = {
    "popover": ("+", ["创建群聊", "创建频道", "加好友/群", "扫一扫", "传文件", "收付款"]),
    "loading": ("切换搜索分栏", []),
    "drawer": ("表情", ["最近", "表情", "收藏", "贴纸"]),
    "modal": ("点击", []),
}


def messenger_seed(cloth_id: str) -> MockSeed:
    rows = [
        ("island", "🏕️ 海盐手帐研究社 🌤️", "栗子茶：周末来画蓝晒吧  [表情]", "20:48", "#81B4CC"),
        ("news", "公众号", "城市漫游：河岸的新展览开幕啦", "17:23", "#0086FF"),
        ("safe", "QQ安全中心", "账号安全提醒", "12/16", "#105CFF"),
        ("play", "游戏消息", "游戏提醒：花园小屋的风铃已经收好啦", "12/09", "#0086FF"),
        ("pc", "我的电脑", "[文件] 湖边采风计划-第二版.pdf", "12/07", "#0588FF"),
        ("maple", "柚子拌糖", "下次见呀", "11/28", "#EAC19B"),
    ]
    return MockSeed(
        cloth_id=cloth_id,
        profile=MockUserProfile(nickname="小满汽水", handle="QQ-虚构-0042", bio="去收集风的颜色"),
        messages=[
            MockMessageItem(
                id=key, sender=name, preview=preview, time_label=time, avatar_color=color, unread=0
            )
            for key, name, preview, time, color in rows
        ],
    )

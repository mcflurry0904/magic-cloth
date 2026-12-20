"""Stage 00: Procedural 1080x2400 vertical social App screen recording generator.

Generates workspace/inbox/sample.mp4 (20s @ 15fps) with realistic UI chrome,
pull-to-refresh animation, detail view + like interaction, sudden ad popup,
tab switching (首页 / 消息 / 我的), and translucent red touch indicators.
"""

from __future__ import annotations

import argparse
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common.config import INBOX_DIR  # noqa: E402

WIDTH = 1080
HEIGHT = 2400
FPS = 15
DURATION_SEC = 20

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
    r"C:\Windows\Fonts\arial.ttf",
]

_FONT_CACHE: dict[tuple[int, bool], ImageFont.FreeTypeFont | ImageFont.ImageFont] = {}


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    key = (size, bold)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    order = FONT_CANDIDATES if bold else FONT_CANDIDATES[1:] + FONT_CANDIDATES[:1]
    for path in order:
        if Path(path).exists():
            try:
                font = ImageFont.truetype(path, size=size)
                _FONT_CACHE[key] = font
                return font
            except OSError:
                continue
    fallback = ImageFont.load_default()
    _FONT_CACHE[key] = fallback
    return fallback


def draw_status_bar(draw: ImageDraw.ImageDraw) -> None:
    draw.rectangle([0, 0, WIDTH, 108], fill="#FFFFFF")
    draw.text((64, 34), "14:20", fill="#111827", font=load_font(38, bold=True))
    draw.text((820, 36), "5G   92%", fill="#111827", font=load_font(34, bold=True))


def draw_bottom_tabs(draw: ImageDraw.ImageDraw, active_tab: str) -> None:
    top = 2190
    draw.rectangle([0, top, WIDTH, HEIGHT], fill="#FFFFFF")
    draw.line([(0, top), (WIDTH, top)], fill="#E5E7EB", width=2)
    tabs = [
        ("feed", "首页", 180),
        ("messages", "消息", 540),
        ("profile", "我的", 900),
    ]
    for tab_id, label, cx in tabs:
        is_active = tab_id == active_tab
        color = "#FF2D55" if is_active else "#6B7280"
        draw.rounded_rectangle([cx - 28, top + 34, cx + 28, top + 76], radius=14, fill=color)
        draw.text((cx - 34, top + 92), label, fill=color, font=load_font(34, bold=is_active))
    draw.rounded_rectangle([390, 2368, 690, 2382], radius=7, fill="#111827")


def draw_touch_dot(img: Image.Image, x: int, y: int, pulse: float = 1.0) -> None:
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    r_outer = int(52 * pulse)
    r_inner = int(34 * pulse)
    od.ellipse(
        [x - r_outer, y - r_outer, x + r_outer, y + r_outer],
        fill=(255, 36, 48, 130),
        outline=(255, 255, 255, 230),
        width=5,
    )
    od.ellipse(
        [x - r_inner, y - r_inner, x + r_inner, y + r_inner],
        fill=(255, 28, 42, 220),
    )
    img.paste(Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB"))


def draw_feed_screen(
    img: Image.Image,
    *,
    refresh_progress: float = 0.0,
    refreshed: bool = False,
) -> None:
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, WIDTH, HEIGHT], fill="#F7F8FA")
    draw_status_bar(draw)

    # Top tab bar
    draw.rectangle([0, 108, WIDTH, 230], fill="#FFFFFF")
    draw.line([(0, 230), (WIDTH, 230)], fill="#E5E7EB", width=2)
    draw.text((250, 146), "关注", fill="#6B7280", font=load_font(44))
    draw.text((488, 142), "发现", fill="#111827", font=load_font(48, bold=True))
    draw.rounded_rectangle([498, 212, 578, 224], radius=6, fill="#FF2D55")
    draw.text((740, 146), "同城", fill="#6B7280", font=load_font(44))

    y_offset = 256
    if refresh_progress > 0.0:
        pull_h = int(120 * refresh_progress)
        draw.rounded_rectangle([310, 246, 770, 246 + max(64, pull_h)], radius=32, fill="#FFFFFF")
        angle = refresh_progress * 360 * 2
        cx, cy = 370, 246 + max(32, pull_h // 2)
        dx = int(16 * math.cos(math.radians(angle)))
        dy = int(16 * math.sin(math.radians(angle)))
        draw.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], outline="#FF2D55", width=5)
        draw.ellipse([cx + dx - 6, cy + dy - 6, cx + dx + 6, cy + dy + 6], fill="#FF2D55")
        draw.text((415, cy - 20), "正在刷新推荐内容...", fill="#4B5563", font=load_font(32))
        y_offset += pull_h + 24

    cards = (
        [
            ("秋日巷口手冲咖啡探店笔记", "林微光", "128", "#FFD6E0", "#FF5C8A", "城市漫步"),
            ("极简桌面改造：三件好物提升效率", "陈墨", "256", "#D8F3DC", "#40916C", "数码桌面"),
            ("雨后滨江骑行色卡与穿搭灵感", "南枝", "89", "#DBEAFE", "#3B82F6", "户外摄影"),
        ]
        if not refreshed
        else [
            ("【上新】老厂房改造的日光书店", "林微光", "128", "#FFE4E6", "#FB7185", "精选推荐"),
            ("周末轻徒步路线与便携装备清单", "山风", "312", "#FEF3C7", "#F59E0B", "城市户外"),
            ("用胶片色调记录傍晚地铁站", "阿青", "194", "#E0E7FF", "#6366F1", "视觉笔记"),
        ]
    )

    for idx, (title, author, likes, cover_bg, avatar_bg, tag) in enumerate(cards):
        top = y_offset + idx * 620
        if top > 2100:
            break
        draw.rounded_rectangle([40, top, WIDTH - 40, top + 585], radius=34, fill="#FFFFFF")
        draw.rounded_rectangle([64, top + 24, WIDTH - 64, top + 340], radius=26, fill=cover_bg)
        # Decorative graphic blocks inside cover
        draw.ellipse([110, top + 64, 290, top + 244], fill="#FFFFFF")
        draw.rounded_rectangle([330, top + 86, 940, top + 148], radius=18, fill="#FFFFFF")
        draw.rounded_rectangle([330, top + 174, 760, top + 224], radius=16, fill="#FFFFFF")
        draw.rounded_rectangle([92, top + 266, 280, top + 318], radius=24, fill="#FFFFFF")
        draw.text((118, top + 276), tag, fill="#111827", font=load_font(28, bold=True))

        draw.text((76, top + 368), title, fill="#111827", font=load_font(42, bold=True))
        draw.text(
            (76, top + 432),
            "纯本地离线灵感卡片 · 点击查看完整图文与互动评论",
            fill="#6B7280",
            font=load_font(30),
        )
        draw.ellipse([76, top + 498, 132, top + 554], fill=avatar_bg)
        draw.text((148, top + 506), author, fill="#374151", font=load_font(32, bold=True))
        draw.rounded_rectangle([830, top + 496, 1000, top + 554], radius=28, fill="#F3F4F6")
        draw.text((866, top + 508), f"♡ {likes}", fill="#4B5563", font=load_font(32, bold=True))

    draw_bottom_tabs(draw, "feed")


def draw_detail_screen(img: Image.Image, *, liked: bool = False, show_popup: bool = False) -> None:
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, WIDTH, HEIGHT], fill="#FFFFFF")
    draw_status_bar(draw)

    # Top nav bar
    draw.rectangle([0, 108, WIDTH, 232], fill="#FFFFFF")
    draw.line([(0, 232), (WIDTH, 232)], fill="#E5E7EB", width=2)
    draw.text((54, 142), "←", fill="#111827", font=load_font(54, bold=True))
    draw.ellipse([156, 138, 224, 206], fill="#FB7185")
    draw.text((246, 150), "林微光", fill="#111827", font=load_font(40, bold=True))
    draw.rounded_rectangle([840, 140, 1020, 204], radius=32, fill="#FFF1F2", outline="#FF2D55", width=3)
    draw.text((878, 154), "+ 关注", fill="#FF2D55", font=load_font(32, bold=True))

    # Hero illustration
    draw.rounded_rectangle([44, 264, WIDTH - 44, 1020], radius=32, fill="#FFE4E6")
    draw.ellipse([120, 340, 440, 660], fill="#FFFFFF")
    draw.rounded_rectangle([490, 380, 960, 490], radius=26, fill="#FFFFFF")
    draw.rounded_rectangle([490, 530, 880, 620], radius=24, fill="#FFFFFF")
    draw.rounded_rectangle([96, 916, 320, 980], radius=30, fill="#FFFFFF")
    draw.text((130, 930), "精选推荐", fill="#111827", font=load_font(32, bold=True))

    # Content
    draw.text((52, 1064), "【上新】老厂房改造的日光书店", fill="#111827", font=load_font(48, bold=True))
    draw.text(
        (52, 1146),
        "保留了红砖拱窗与高挑天窗，午后阳光斜射在木质长桌上。",
        fill="#374151",
        font=load_font(34),
    )
    draw.text(
        (52, 1204),
        "点一杯冰美式翻完半本设计年鉴，整个人都安静下来。",
        fill="#374151",
        font=load_font(34),
    )

    draw.line([(48, 1300), (WIDTH - 48, 1300)], fill="#E5E7EB", width=2)
    draw.text((52, 1336), "共 2 条评论", fill="#111827", font=load_font(38, bold=True))

    comments = [
        ("山风", "光影太治愈了，周末一定去现场打卡！", "5分钟前"),
        ("小满", "请问具体在几号园区？看着非常适合看书。", "12分钟前"),
    ]
    for idx, (author, text, tm) in enumerate(comments):
        y = 1418 + idx * 200
        draw.rounded_rectangle([48, y, WIDTH - 48, y + 174], radius=24, fill="#F9FAFB")
        draw.text((80, y + 26), author, fill="#111827", font=load_font(34, bold=True))
        draw.text((900, y + 30), tm, fill="#9CA3AF", font=load_font(28))
        draw.text((80, y + 88), text, fill="#374151", font=load_font(32))

    # Bottom action bar
    draw.rectangle([0, 2194, WIDTH, HEIGHT], fill="#FFFFFF")
    draw.line([(0, 2194), (WIDTH, 2194)], fill="#E5E7EB", width=2)
    draw.rounded_rectangle([48, 2232, 760, 2328], radius=48, fill="#F3F4F6")
    draw.text((92, 2262), "说点什么...", fill="#9CA3AF", font=load_font(34))

    like_bg = "#FFF1F2" if liked else "#F3F4F6"
    like_fg = "#FF2D55" if liked else "#374151"
    like_count = "129" if liked else "128"
    draw.rounded_rectangle([800, 2232, 1032, 2328], radius=48, fill=like_bg)
    draw.text((846, 2260), f"{'♥' if liked else '♡'} {like_count}", fill=like_fg, font=load_font(38, bold=True))

    if show_popup:
        overlay = Image.new("RGBA", img.size, (15, 23, 42, 165))
        img.paste(Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB"))
        draw = ImageDraw.Draw(img)
        draw.rounded_rectangle([110, 600, 970, 1620], radius=48, fill="#FFFFFF")
        # Top-right close button at (900, 660)
        draw.ellipse([854, 614, 946, 706], fill="#F3F4F6")
        draw.text((882, 628), "×", fill="#4B5563", font=load_font(56, bold=True))

        draw.rounded_rectangle([390, 700, 690, 764], radius=32, fill="#FFF1F2")
        draw.text((442, 714), "限时福利活动", fill="#FF2D55", font=load_font(32, bold=True))

        draw.text((220, 816), "创作者灵感激励周", fill="#111827", font=load_font(58, bold=True))
        draw.text((200, 910), "连续打卡互动即可解锁专属配色模板", fill="#6B7280", font=load_font(34))

        draw.rounded_rectangle([176, 1004, 904, 1340], radius=32, fill="#FFF1F2", outline="#FDA4AF", width=4)
        draw.text((296, 1140), "专属礼包 · 离线模拟弹窗", fill="#FF2D55", font=load_font(42, bold=True))

        draw.rounded_rectangle([184, 1414, 896, 1540], radius=63, fill="#FF2D55")
        draw.text((446, 1452), "立即领取", fill="#FFFFFF", font=load_font(44, bold=True))


def draw_messages_screen(img: Image.Image) -> None:
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, WIDTH, HEIGHT], fill="#F7F8FA")
    draw_status_bar(draw)

    draw.rectangle([0, 108, WIDTH, 232], fill="#FFFFFF")
    draw.line([(0, 232), (WIDTH, 232)], fill="#E5E7EB", width=2)
    draw.text((480, 146), "消息", fill="#111827", font=load_font(48, bold=True))

    threads = [
        ("互动通知", "山风赞了你的笔记《日光书店》", "2分钟前", "#FF2D55", "3"),
        ("新增关注", "小满 关注了你", "15分钟前", "#3B82F6", "1"),
        ("陈墨", "上次聊到的桌面支架链接我整理成清单啦", "1小时前", "#10B981", ""),
        ("南枝", "周六早上一起去滨江拍日出吗？", "昨天", "#F59E0B", ""),
    ]
    for idx, (name, preview, tm, color, badge) in enumerate(threads):
        y = 264 + idx * 212
        draw.rounded_rectangle([36, y, WIDTH - 36, y + 188], radius=28, fill="#FFFFFF")
        draw.ellipse([72, y + 40, 180, y + 148], fill=color)
        draw.text((216, y + 42), name, fill="#111827", font=load_font(40, bold=True))
        draw.text((216, y + 106), preview, fill="#6B7280", font=load_font(32))
        draw.text((880, y + 44), tm, fill="#9CA3AF", font=load_font(28))
        if badge:
            draw.ellipse([936, y + 104, 994, y + 162], fill="#FF2D55")
            draw.text((955, y + 112), badge, fill="#FFFFFF", font=load_font(30, bold=True))

    draw_bottom_tabs(draw, "messages")


def draw_profile_screen(img: Image.Image) -> None:
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, WIDTH, HEIGHT], fill="#F7F8FA")
    draw_status_bar(draw)

    draw.rectangle([0, 108, WIDTH, 690], fill="#111827")
    draw.ellipse([64, 210, 244, 390], fill="#FF2D55", outline="#FFFFFF", width=6)
    draw.text((284, 232), "魔法观察员", fill="#FFFFFF", font=load_font(52, bold=True))
    draw.text((284, 310), "@magic_weaver · 离线镜像空间", fill="#9CA3AF", font=load_font(32))
    draw.text((64, 444), "记录城市日常、极简交互与移动端视觉细节", fill="#E5E7EB", font=load_font(34))

    stats = [("48", "关注", 140), ("1,260", "粉丝", 460), ("5,420", "获赞与收藏", 780)]
    for val, lbl, x in stats:
        draw.text((x, 540), val, fill="#FFFFFF", font=load_font(44, bold=True))
        draw.text((x, 600), lbl, fill="#9CA3AF", font=load_font(30))

    draw.rounded_rectangle([36, 728, WIDTH - 36, 830], radius=24, fill="#FFFFFF")
    draw.text((86, 760), "笔记 (3)", fill="#111827", font=load_font(38, bold=True))
    draw.text((340, 760), "收藏 (12)", fill="#6B7280", font=load_font(38))
    draw.text((620, 760), "赞过 (29)", fill="#6B7280", font=load_font(38))

    grid_cards = [
        (36, 864, "#FFE4E6", "日光书店笔记"),
        (556, 864, "#DBEAFE", "滨江骑行色卡"),
        (36, 1380, "#FEF3C7", "周末徒步装备"),
        (556, 1380, "#D8F3DC", "桌面好物清单"),
    ]
    for x, y, bg, title in grid_cards:
        draw.rounded_rectangle([x, y, x + 488, y + 484], radius=28, fill="#FFFFFF")
        draw.rounded_rectangle([x + 18, y + 18, x + 470, y + 360], radius=22, fill=bg)
        draw.text((x + 28, y + 392), title, fill="#111827", font=load_font(36, bold=True))

    draw_bottom_tabs(draw, "profile")


def render_frame(frame_idx: int, fps: int = FPS) -> Image.Image:
    """Render a deterministic 1080x2400 frame for time t = frame_idx / fps."""
    t = frame_idx / float(fps)
    img = Image.new("RGB", (WIDTH, HEIGHT), "#FFFFFF")

    if t < 3.6:
        draw_feed_screen(img, refresh_progress=0.0, refreshed=False)
    elif t < 5.0:
        progress = min(1.0, (t - 3.6) / 1.4)
        draw_feed_screen(img, refresh_progress=progress, refreshed=False)
    elif t < 7.2:
        draw_feed_screen(img, refresh_progress=0.0, refreshed=True)
        if 6.7 <= t < 7.1:
            draw_touch_dot(img, 540, 620)
    elif t < 10.2:
        draw_detail_screen(img, liked=False, show_popup=False)
        if 9.8 <= t < 10.2:
            draw_touch_dot(img, 916, 2280)
    elif t < 12.2:
        draw_detail_screen(img, liked=True, show_popup=False)
    elif t < 15.6:
        draw_detail_screen(img, liked=True, show_popup=True)
        if 15.1 <= t < 15.5:
            draw_touch_dot(img, 900, 660)
    elif t < 16.4:
        draw_feed_screen(img, refresh_progress=0.0, refreshed=True)
        if 16.0 <= t < 16.4:
            draw_touch_dot(img, 540, 2290)
    elif t < 18.2:
        draw_messages_screen(img)
        if 17.8 <= t < 18.2:
            draw_touch_dot(img, 900, 2290)
    else:
        draw_profile_screen(img)

    return img


def generate_sample_video(output_path: Path, fps: int = FPS, duration_sec: int = DURATION_SEC) -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    total_frames = fps * duration_sec
    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "rawvideo",
        "-vcodec",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{WIDTH}x{HEIGHT}",
        "-r",
        str(fps),
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "veryfast",
        str(output_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        for i in range(total_frames):
            frame = render_frame(i, fps=fps)
            proc.stdin.write(frame.tobytes())
        proc.stdin.close()
        stderr_data = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"ffmpeg failed (exit {ret}): {stderr_data[-500:]}")
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
    return output_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate synthetic vertical social App screen recording.")
    parser.add_argument("--output", type=Path, default=INBOX_DIR / "sample.mp4")
    parser.add_argument("--fps", type=int, default=FPS)
    parser.add_argument("--duration", type=int, default=DURATION_SEC)
    args = parser.parse_args()

    out = generate_sample_video(args.output, fps=args.fps, duration_sec=args.duration)
    size_kb = out.stat().st_size / 1024.0
    print(f"Generated sample video: {out} ({size_kb:.1f} KB, {WIDTH}x{HEIGHT} @ {args.fps}fps, {args.duration}s)")


if __name__ == "__main__":
    main()

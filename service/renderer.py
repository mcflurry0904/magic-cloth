"""Deterministic stateful virtual screen renderer for Magic Cloth mock slots.

Renders crisp, colorful 540x1200 mobile UIs (playground, demo_social, qq,
_template) using Pillow so pure-virtual Loom sessions display real cloth UIs
and respond to vertical scrolling and taps without requiring an Android AVD.
"""

from __future__ import annotations

import hashlib
import io
import math
import random
from functools import lru_cache
from pathlib import Path
from typing import Literal

from PIL import Image, ImageDraw, ImageFont

WIDTH = 540
HEIGHT = 1200
STATUS_BAR_H = 56
HEADER_H = 76
VP_TOP = STATUS_BAR_H + HEADER_H  # 132
NAV_BAR_H = 108
VP_BOTTOM = HEIGHT - NAV_BAR_H  # 1092
CARD_H = 270
CARD_GAP = 16
CARD_PITCH = CARD_H + CARD_GAP  # 286

TouchAction = Literal["down", "move", "up"]

_PLAYGROUND_THEMES: dict[str, dict[str, str]] = {
    "studio": {
        "bg": "#F4F6FB",
        "banner": "#4F46E5",
        "banner2": "#06B6D4",
        "chip": "#EEF2FF",
        "chip_text": "#3730A3",
        "accent": "#4F46E5",
    },
    "pool": {
        "bg": "#ECFEFF",
        "banner": "#0891B2",
        "banner2": "#10B981",
        "chip": "#CFFAFE",
        "chip_text": "#155E75",
        "accent": "#0284C7",
    },
    "plum": {
        "bg": "#FDF4FF",
        "banner": "#9333EA",
        "banner2": "#EC4899",
        "chip": "#F3E8FF",
        "chip_text": "#6B21A8",
        "accent": "#A855F7",
    },
}

_TOYS: list[tuple[str, str, str, str]] = [
    ("target", "Target Tap", "连击靶心训练", "#4F46E5"),
    ("canvas", "Canvas Draw", "自由涂鸦画板", "#0EA5E9"),
    ("pads", "Sound Pads", "律动打击垫", "#10B981"),
    ("whack", "Whack-a-Mole", "极速打地鼠", "#F59E0B"),
    ("cards", "Swipe Cards", "卡片左滑右滑", "#EC4899"),
    ("grid2048", "Grid 2048", "数字合成挑战", "#EF4444"),
    ("fidget", "Fidget Lab", "开关与滑块", "#8B5CF6"),
    ("bloom", "Bloom Garden", "触控绽放粒子", "#14B8A6"),
]

_SEED_POSTS: list[tuple[str, str, str, str, str, int, int]] = [
    ("林小满", "@linxm", "周末去山顶看云海，日出金光太治愈了", "#0EA5E9", "#F59E0B", 1284, 96),
    ("陈屿", "@chenyu", "新搭的桌面机械臂工位终于调试完成啦", "#6366F1", "#EC4899", 842, 64),
    ("苏打水", "@soda", "手冲耶加雪菲，柑橘和花香层次非常清晰", "#10B981", "#06B6D4", 517, 41),
    ("阿北", "@abei", "傍晚江边慢跑五公里，晚风刚刚好", "#F97316", "#EF4444", 390, 28),
    ("知遥", "@zhiyao", "整理了一套高对比度移动端排版色彩卡片", "#8B5CF6", "#3B82F6", 2048, 153),
    ("木子", "@muzi", "雨后花园的绣球花开成了一片淡蓝色", "#14B8A6", "#6366F1", 675, 52),
]

_EXTRA_TITLES = [
    "城市街角光影记录 · 第 {n} 辑",
    "极简工作台收纳灵感分享 #{n}",
    "今日份蓝天与白云打卡 · {n}",
    "周末烘焙日记：焦糖可颂出炉",
    "胶片色彩练习：日落余晖",
    "深夜阅读笔记：关于设计与秩序",
    "通勤路上的绿意与微风",
    "手作陶瓷杯的釉色变化观察",
]

_EXTRA_PALETTES = [
    ("#3B82F6", "#06B6D4"),
    ("#EC4899", "#F43F5E"),
    ("#10B981", "#84CC16"),
    ("#F59E0B", "#F97316"),
    ("#8B5CF6", "#6366F1"),
    ("#0EA5E9", "#2563EB"),
    ("#14B8A6", "#0EA5E9"),
    ("#E11D48", "#FB7185"),
]

_EXTRA_AUTHORS = [
    ("周舟", "@zhouzhou"),
    ("陆离", "@luli"),
    ("夏末", "@xiamo"),
    ("顾影", "@guying"),
    ("程澈", "@chengche"),
    ("沈星", "@shenxing"),
]


@lru_cache(maxsize=16)
def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            r"C:\Windows\Fonts\msyhbd.ttc",
            r"C:\Windows\Fonts\simhei.ttf",
            r"C:\Windows\Fonts\msyh.ttc",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\msyh.ttc",
            r"C:\Windows\Fonts\simhei.ttf",
            r"C:\Windows\Fonts\msyhbd.ttc",
        ]
    )
    for path in candidates:
        if Path(path).is_file():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _hex_rgb(color: str) -> tuple[int, int, int]:
    c = color.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))


def _mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def _draw_status_bar(draw: ImageDraw.ImageDraw, bg: str = "#FFFFFF", fg: str = "#0F172A") -> None:
    draw.rectangle([0, 0, WIDTH, STATUS_BAR_H], fill=bg)
    draw.text((28, 18), "09:41", fill=fg, font=_load_font(18, bold=True))
    # Signal / battery icons on right
    for i in range(4):
        bh = 6 + i * 3
        draw.rectangle([432 + i * 7, 32 - bh, 436 + i * 7, 32], fill=fg)
    draw.rounded_rectangle([468, 19, 506, 35], radius=4, outline=fg, width=2)
    draw.rectangle([471, 22, 498, 32], fill="#10B981")
    draw.rectangle([507, 24, 510, 30], fill=fg)


def _draw_art_banner(
    img: Image.Image,
    box: tuple[int, int, int, int],
    c1_hex: str,
    c2_hex: str,
    seed_key: int,
) -> None:
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    if w <= 0 or h <= 0:
        return
    c1, c2 = _hex_rgb(c1_hex), _hex_rgb(c2_hex)
    art = Image.new("RGB", (w, h), c1)
    ad = ImageDraw.Draw(art)
    steps = max(1, h // 4)
    for i in range(steps):
        t = i / max(1, steps - 1)
        yy0 = int(i * h / steps)
        yy1 = int((i + 1) * h / steps) + 1
        ad.rectangle([0, yy0, w, yy1], fill=_mix(c1, c2, t))
    rng = random.Random(seed_key)
    for _ in range(3):
        cx = rng.randint(int(w * 0.1), int(w * 0.9))
        cy = rng.randint(int(h * 0.15), int(h * 0.85))
        r = rng.randint(24, 62)
        tint = _mix((255, 255, 255), c2, 0.35)
        ad.ellipse([cx - r, cy - r, cx + r, cy + r], fill=tint)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, h], radius=12, fill=255)
    img.paste(art, (x0, y0), mask)


class ClothSession:
    """In-memory interactive screen state for one mounted Magic Cloth slot."""

    def __init__(
        self,
        cloth_id: str,
        route: str,
        seed: int = 42,
        params: dict[str, str] | None = None,
    ) -> None:
        self.cloth_id = cloth_id
        self.route = route
        self.seed = seed
        self.params = dict(params or {})
        self.scroll_y: float = 0.0
        self.liked_ids: set[int] = set()
        self.active_toy: str = route if cloth_id == "playground" else ""
        self.tap_count: int = 0
        self._pointer_down: tuple[float, float] | None = None
        self._last_xy: tuple[float, float] | None = None
        self._dragged: bool = False

    def _post_for(self, index: int) -> tuple[str, str, str, str, str, int, int]:
        if index < len(_SEED_POSTS):
            author, handle, title, c1, c2, likes, comments = _SEED_POSTS[index]
            shift = (self.seed + index * 37) % 100
            return (author, handle, title, c1, c2, likes + shift, comments + shift // 4)
        digest = hashlib.sha256(f"{self.seed}:{index}".encode()).digest()
        author, handle = _EXTRA_AUTHORS[digest[0] % len(_EXTRA_AUTHORS)]
        title = _EXTRA_TITLES[digest[1] % len(_EXTRA_TITLES)].format(n=index + 1)
        c1, c2 = _EXTRA_PALETTES[digest[2] % len(_EXTRA_PALETTES)]
        likes = 120 + (digest[3] * 7 + index * 13) % 1800
        comments = 8 + (digest[4] * 3 + index * 5) % 140
        return (author, handle, title, c1, c2, likes, comments)

    def apply_touch(
        self,
        action: TouchAction,
        u: int,
        v: int,
        width: int = 1080,
        height: int = 2400,
    ) -> bool:
        cx = u * WIDTH / max(1, width)
        cy = v * HEIGHT / max(1, height)
        if action == "down":
            self._pointer_down = (cx, cy)
            self._last_xy = (cx, cy)
            self._dragged = False
            return False
        if action == "move":
            if self._last_xy is None:
                self._last_xy = (cx, cy)
                self._pointer_down = (cx, cy)
                return False
            dy = cy - self._last_xy[1]
            if self._pointer_down is not None:
                dx0 = cx - self._pointer_down[0]
                dy0 = cy - self._pointer_down[1]
                if math.hypot(dx0, dy0) >= 18.0:
                    self._dragged = True
            self._last_xy = (cx, cy)
            if abs(dy) < 0.5:
                return False
            next_scroll = max(0.0, self.scroll_y - dy)
            if next_scroll == self.scroll_y:
                return False
            self.scroll_y = next_scroll
            return True
        # action == "up"
        self.tap_count += 1
        changed = True
        down = self._pointer_down
        was_dragged = self._dragged
        self._pointer_down = None
        self._last_xy = None
        self._dragged = False
        if not was_dragged and down is not None:
            ty = down[1]
            if self.cloth_id == "demo_social" and VP_TOP <= ty <= VP_BOTTOM:
                idx = int((ty - VP_TOP + self.scroll_y) // CARD_PITCH)
                if idx in self.liked_ids:
                    self.liked_ids.remove(idx)
                else:
                    self.liked_ids.add(idx)
            elif self.cloth_id == "playground" and VP_TOP <= ty <= VP_BOTTOM:
                row = int((ty - 208 + self.scroll_y) // 196)
                col = 0 if down[0] < WIDTH / 2 else 1
                idx = row * 2 + col
                if 0 <= idx < len(_TOYS):
                    self.active_toy = _TOYS[idx][0]
        return changed

    def render_image(self) -> Image.Image:
        if self.cloth_id == "playground":
            return self._render_playground()
        if self.cloth_id == "demo_social":
            return self._render_demo_social()
        if self.cloth_id == "qq":
            return self._render_qq()
        return self._render_generic()

    def render_jpeg(self, quality: int = 88) -> bytes:
        img = self.render_image()
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=quality)
        return buf.getvalue()

    def _render_playground(self) -> Image.Image:
        theme = _PLAYGROUND_THEMES.get(self.params.get("theme", "studio"), _PLAYGROUND_THEMES["studio"])
        img = Image.new("RGB", (WIDTH, HEIGHT), theme["bg"])
        draw = ImageDraw.Draw(img)
        _draw_status_bar(draw, bg=theme["bg"])

        # Vibrant gradient header banner
        _draw_art_banner(img, (20, 62, WIDTH - 20, 178), theme["banner"], theme["banner2"], self.seed)
        draw.text((40, 82), "Magic Cloth · Playground", fill="#FFFFFF", font=_load_font(26, bold=True))
        draw.text(
            (40, 124),
            f"掌上交互玩具箱  |  route: {self.route}  |  seed: {self.seed}",
            fill="#F8FAFC",
            font=_load_font(15),
        )

        # 2-column grid of colorful interactive toy cards
        scroll = int(self.scroll_y)
        card_w = 240
        card_h = 176
        gap = 20
        start_y = 202 - scroll
        for i, (key, title, subtitle, accent) in enumerate(_TOYS):
            col = i % 2
            row = i // 2
            x0 = 20 + col * (card_w + gap)
            y0 = start_y + row * (card_h + gap)
            x1, y1 = x0 + card_w, y0 + card_h
            if y1 < 185 or y0 > HEIGHT - 96:
                continue
            active = key == self.active_toy
            draw.rounded_rectangle(
                [x0, y0, x1, y1],
                radius=20,
                fill="#FFFFFF",
                outline=accent if active else "#CBD5E1",
                width=4 if active else 2,
            )
            draw.rounded_rectangle([x0 + 16, y0 + 16, x1 - 16, y0 + 82], radius=14, fill=accent)
            draw.ellipse([x0 + 28, y0 + 28, x0 + 68, y0 + 68], fill="#FFFFFF")
            draw.text((x0 + 40, y0 + 36), title[:2].upper(), fill=accent, font=_load_font(18, bold=True))
            draw.text((x0 + 18, y0 + 98), title, fill="#0F172A", font=_load_font(19, bold=True))
            draw.text((x0 + 18, y0 + 130), subtitle, fill="#475569", font=_load_font(14))

        # Bottom status strip
        draw.rectangle([0, HEIGHT - 92, WIDTH, HEIGHT], fill="#FFFFFF")
        draw.line([(0, HEIGHT - 92), (WIDTH, HEIGHT - 92)], fill="#CBD5E1", width=2)
        draw.rounded_rectangle([24, HEIGHT - 72, 220, HEIGHT - 24], radius=24, fill=theme["chip"])
        draw.text(
            (46, HEIGHT - 59),
            f"当前: {self.active_toy or self.route}",
            fill=theme["chip_text"],
            font=_load_font(16, bold=True),
        )
        draw.text(
            (WIDTH - 160, HEIGHT - 59),
            f"taps: {self.tap_count}",
            fill="#334155",
            font=_load_font(16, bold=True),
        )
        return img

    def _render_demo_social(self) -> Image.Image:
        img = Image.new("RGB", (WIDTH, HEIGHT), "#EEF2F6")
        draw = ImageDraw.Draw(img)
        _draw_status_bar(draw, bg="#FFFFFF")

        # Brand header
        draw.rectangle([0, STATUS_BAR_H, WIDTH, VP_TOP], fill="#FFFFFF")
        draw.rounded_rectangle([20, STATUS_BAR_H + 14, 188, STATUS_BAR_H + 58], radius=22, fill="#E11D48")
        draw.text((38, STATUS_BAR_H + 24), "Loom Social", fill="#FFFFFF", font=_load_font(20, bold=True))
        draw.text((208, STATUS_BAR_H + 24), f"推荐 · {self.route}", fill="#0F172A", font=_load_font(18, bold=True))
        draw.rounded_rectangle([WIDTH - 122, STATUS_BAR_H + 20, WIDTH - 20, STATUS_BAR_H + 52], radius=16, fill="#F1F5F9")
        draw.text((WIDTH - 106, STATUS_BAR_H + 26), f"seed={self.seed}", fill="#475569", font=_load_font(14))
        draw.line([(0, VP_TOP - 1), (WIDTH, VP_TOP - 1)], fill="#CBD5E1", width=2)

        # Feed cards viewport
        first_idx = max(0, int(self.scroll_y // CARD_PITCH))
        for idx in range(first_idx, first_idx + 6):
            y0 = int(VP_TOP + 12 + idx * CARD_PITCH - self.scroll_y)
            y1 = y0 + CARD_H
            if y1 <= VP_TOP or y0 >= VP_BOTTOM:
                continue
            author, handle, title, c1, c2, likes, comments = self._post_for(idx)
            liked = idx in self.liked_ids
            bg = "#FFF1F2" if liked else "#FFFFFF"
            border = "#E11D48" if liked else "#CBD5E1"
            bw = 4 if liked else 2
            draw.rounded_rectangle([18, y0, WIDTH - 18, y1], radius=18, fill=bg, outline=border, width=bw)

            # Author row
            draw.ellipse([36, y0 + 16, 76, y0 + 56], fill=c1)
            draw.text((48, y0 + 25), author[0], fill="#FFFFFF", font=_load_font(18, bold=True))
            draw.text((88, y0 + 16), author, fill="#0F172A", font=_load_font(18, bold=True))
            draw.text((88, y0 + 40), f"{handle} · #{idx + 1}", fill="#64748B", font=_load_font(13))

            # Post title
            draw.text((36, y0 + 66), title, fill="#111827", font=_load_font(18, bold=True))

            # Colorful photo banner
            _draw_art_banner(img, (36, y0 + 100, WIDTH - 36, y0 + 216), c1, c2, self.seed * 1000 + idx)

            # Footer row
            fy = y0 + 226
            if liked:
                draw.rounded_rectangle([36, fy - 2, 178, fy + 30], radius=16, fill="#E11D48")
                draw.text((52, fy + 3), f"♥ 已赞 {likes + 1}", fill="#FFFFFF", font=_load_font(16, bold=True))
            else:
                draw.rounded_rectangle([36, fy - 2, 156, fy + 30], radius=16, fill="#F1F5F9")
                draw.text((52, fy + 3), f"♡ 赞 {likes}", fill="#334155", font=_load_font(15, bold=True))
            draw.text((196, fy + 4), f"评论 {comments}", fill="#475569", font=_load_font(15))
            draw.text((WIDTH - 108, fy + 4), "分享 ↗", fill="#475569", font=_load_font(15))

        # Keep status bar & header clean above scrolled cards
        draw.rectangle([0, 0, WIDTH, STATUS_BAR_H], fill="#FFFFFF")
        _draw_status_bar(draw, bg="#FFFFFF")

        # Bottom navigation bar
        draw.rectangle([0, VP_BOTTOM, WIDTH, HEIGHT], fill="#FFFFFF")
        draw.line([(0, VP_BOTTOM), (WIDTH, VP_BOTTOM)], fill="#CBD5E1", width=2)
        tabs = ["发现", "消息", "创作", "我的"]
        tab_w = WIDTH // len(tabs)
        for i, label in enumerate(tabs):
            cx = i * tab_w + tab_w // 2
            active = i == 0
            color = "#E11D48" if active else "#64748B"
            draw.ellipse([cx - 12, VP_BOTTOM + 22, cx + 12, VP_BOTTOM + 46], fill=color)
            draw.text((cx - 18, VP_BOTTOM + 56), label, fill=color, font=_load_font(16, bold=active))
        return img

    def _render_qq(self) -> Image.Image:
        img = Image.new("RGB", (WIDTH, HEIGHT), "#F1F5F9")
        draw = ImageDraw.Draw(img)
        _draw_status_bar(draw, bg="#0EA5E9", fg="#FFFFFF")
        draw.rectangle([0, STATUS_BAR_H, WIDTH, VP_TOP], fill="#0EA5E9")
        draw.text((28, STATUS_BAR_H + 22), f"QQ · {self.route}", fill="#FFFFFF", font=_load_font(26, bold=True))
        draw.text((WIDTH - 120, STATUS_BAR_H + 30), f"seed={self.seed}", fill="#E0F2FE", font=_load_font(15))

        contacts = [
            ("林同学", "晚上一起联调机械臂吗？", "#3B82F6", 3),
            ("技术交流群", "[图片] 新的 3D 渲染效果很清晰", "#10B981", 12),
            ("陈工", "收到，参数已经更新到配置里", "#F59E0B", 0),
            ("产品组", "明早十点过一下演示脚本", "#8B5CF6", 5),
            ("小助手", "设备运行状态正常", "#EC4899", 0),
            ("阿明", "周末去爬山吗", "#14B8A6", 1),
        ]
        scroll = int(self.scroll_y)
        for i in range(10):
            name, msg, color, unread = contacts[i % len(contacts)]
            y0 = VP_TOP + 12 + i * 112 - scroll
            y1 = y0 + 100
            if y1 < VP_TOP or y0 > VP_BOTTOM:
                continue
            draw.rounded_rectangle([16, y0, WIDTH - 16, y1], radius=16, fill="#FFFFFF", outline="#E2E8F0", width=1)
            draw.ellipse([32, y0 + 18, 92, y0 + 78], fill=color)
            draw.text((52, y0 + 34), name[0], fill="#FFFFFF", font=_load_font(22, bold=True))
            draw.text((108, y0 + 22), f"{name} #{i + 1}", fill="#0F172A", font=_load_font(19, bold=True))
            draw.text((108, y0 + 56), msg, fill="#64748B", font=_load_font(15))
            if unread:
                draw.ellipse([WIDTH - 68, y0 + 34, WIDTH - 36, y0 + 66], fill="#EF4444")
                draw.text((WIDTH - 59, y0 + 39), str(unread), fill="#FFFFFF", font=_load_font(14, bold=True))
        draw.rectangle([0, VP_BOTTOM, WIDTH, HEIGHT], fill="#FFFFFF")
        draw.line([(0, VP_BOTTOM), (WIDTH, VP_BOTTOM)], fill="#CBD5E1", width=2)
        draw.text((48, VP_BOTTOM + 36), "消息", fill="#0EA5E9", font=_load_font(18, bold=True))
        draw.text((240, VP_BOTTOM + 36), "联系人", fill="#64748B", font=_load_font(18))
        draw.text((430, VP_BOTTOM + 36), "动态", fill="#64748B", font=_load_font(18))
        return img

    def _render_generic(self) -> Image.Image:
        img = Image.new("RGB", (WIDTH, HEIGHT), "#F5F3FF")
        draw = ImageDraw.Draw(img)
        _draw_status_bar(draw, bg="#7C3AED", fg="#FFFFFF")
        draw.rectangle([0, STATUS_BAR_H, WIDTH, VP_TOP], fill="#7C3AED")
        draw.text((28, STATUS_BAR_H + 22), self.cloth_id, fill="#FFFFFF", font=_load_font(26, bold=True))
        for i in range(4):
            y0 = VP_TOP + 24 + i * 210 - int(self.scroll_y)
            if y0 + 186 < VP_TOP or y0 > VP_BOTTOM:
                continue
            draw.rounded_rectangle([24, y0, WIDTH - 24, y0 + 186], radius=20, fill="#FFFFFF", outline="#C4B5FD", width=2)
            _draw_art_banner(img, (44, y0 + 20, WIDTH - 44, y0 + 120), "#7C3AED", "#EC4899", self.seed + i)
            draw.text((44, y0 + 136), f"{self.route} · Card #{i + 1}", fill="#1E1B4B", font=_load_font(19, bold=True))
        return img

"""Pydantic v2 data contracts shared across pipeline stages 01 -> 05."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class TouchPoint(BaseModel):
    timestamp_sec: float
    frame_index: int
    x: int
    y: int
    norm_x: float = Field(ge=0.0, le=1.0)
    norm_y: float = Field(ge=0.0, le=1.0)
    confidence: float = Field(ge=0.0, le=1.0, default=0.9)


class KeyframeItem(BaseModel):
    keyframe_id: str
    frame_index: int
    timestamp_sec: float
    image_path: str
    width: int
    height: int
    segment_start_sec: float
    segment_end_sec: float
    system_candidate: bool = False


class TransitionClip(BaseModel):
    clip_id: str
    from_keyframe_id: str
    to_keyframe_id: str
    start_sec: float
    end_sec: float
    clip_path: str
    trigger_touch: TouchPoint | None = None


class SliceManifest(BaseModel):
    run_id: str
    source_video: str
    width: int
    height: int
    fps: float
    duration_sec: float
    keyframes: list[KeyframeItem] = Field(default_factory=list)
    touch_points: list[TouchPoint] = Field(default_factory=list)
    transitions: list[TransitionClip] = Field(default_factory=list)


class ThemeTokens(BaseModel):
    background: str = "#F7F8FA"
    surface: str = "#FFFFFF"
    primary: str = "#FF2D55"
    secondary: str = "#111827"
    text_primary: str = "#111827"
    text_secondary: str = "#6B7280"
    border: str = "#E5E7EB"


class UIComponentNode(BaseModel):
    kind: str
    label: str = ""
    interactive: bool = False
    region: str = ""


class PageRecognition(BaseModel):
    keyframe_id: str
    image_path: str
    page_id: str
    page_type: str
    title: str
    summary: str = ""
    ignore_frame: bool = False
    input_focused: bool = False
    overlay: Literal["none", "popover", "loading", "drawer", "modal"] = "none"
    state: str = ""
    trigger: str = ""
    tab: bool = False
    theme_tokens: ThemeTokens = Field(default_factory=ThemeTokens)
    components: list[UIComponentNode] = Field(default_factory=list)
    interactive_hotspots: list[str] = Field(default_factory=list)


class TransitionEdge(BaseModel):
    from_page_id: str
    to_page_id: str
    trigger: str
    touch_norm_x: float | None = None
    touch_norm_y: float | None = None


class RecognitionReport(BaseModel):
    run_id: str
    ignored_frames: list[PageRecognition] = Field(default_factory=list)
    pages: list[PageRecognition] = Field(default_factory=list)
    edges: list[TransitionEdge] = Field(default_factory=list)


class PopupTriggerSpec(BaseModel):
    id: str
    kind: Literal["ad", "update", "permission"] = "ad"
    title: str
    subtitle: str
    cta_text: str = "立即查看"
    badge_text: str = "限时推荐"
    accent_color: str = "#FF2D55"
    trigger_type: Literal["steps", "delay"] = "steps"
    after_steps: int = 3
    after_ms: int = 6000


class OverlaySpec(BaseModel):
    kind: Literal["popover", "loading", "drawer", "modal"]
    trigger: str
    items: list[str] = Field(default_factory=list)


class ClothPageSpec(BaseModel):
    reference_frame: str = ""
    input_focused: bool = False
    states: list[str] = Field(default_factory=list)
    overlays: list[OverlaySpec] = Field(default_factory=list)
    page_id: str
    route: str
    title: str
    page_type: str
    tab_label: str | None = None
    components: list[str] = Field(default_factory=list)
    interactions: list[str] = Field(default_factory=list)


class ClothSpec(BaseModel):
    cloth_id: str
    display_name: str
    description: str
    version: str = "0.1.0"
    default_seed: int = 42
    theme: ThemeTokens = Field(default_factory=ThemeTokens)
    tabs: list[str] = Field(default_factory=list)
    shared_state: list[str] = Field(default_factory=list)
    pages: list[ClothPageSpec] = Field(default_factory=list)
    edges: list[TransitionEdge] = Field(default_factory=list)
    popups: list[PopupTriggerSpec] = Field(default_factory=list)


class MockFeedItem(BaseModel):
    id: str
    title: str
    excerpt: str
    body: str
    author: str
    avatar_color: str = "#FF6B6B"
    cover_color: str = "#FFE5EC"
    tag: str = "推荐"
    likes: int = 100
    comments_count: int = 12


class MockCommentItem(BaseModel):
    id: str
    author: str
    content: str
    time_label: str = "刚刚"
    likes: int = 5


class MockMessageItem(BaseModel):
    id: str
    sender: str
    avatar_color: str = "#4ECDC4"
    preview: str
    time_label: str = "2分钟前"
    unread: int = 1


class MockUserProfile(BaseModel):
    nickname: str = "魔法观察员"
    handle: str = "@magic_weaver"
    bio: str = "记录城市日常与交互灵感"
    following: int = 48
    followers: int = 1260
    total_likes: int = 5420


class MockSeed(BaseModel):
    cloth_id: str
    default_seed: int = 42
    feed_items: list[MockFeedItem] = Field(default_factory=list)
    comments: list[MockCommentItem] = Field(default_factory=list)
    messages: list[MockMessageItem] = Field(default_factory=list)
    profile: MockUserProfile = Field(default_factory=MockUserProfile)


class VisualIssue(BaseModel):
    element: str
    severity: Literal["low", "medium", "high"] = "medium"
    description: str
    fix_suggestion: str = ""


class PageVisualDiff(BaseModel):
    page_name: str
    original_image: str
    rendered_image: str
    layout_score: int = Field(ge=0, le=100)
    color_score: int = Field(ge=0, le=100)
    overall_score: int = Field(ge=0, le=100)
    matched_elements: list[str] = Field(default_factory=list)
    issues: list[VisualIssue] = Field(default_factory=list)


class VisualDiffReport(BaseModel):
    run_id: str
    cloth_id: str
    capture_source: str
    average_overall_score: float
    pages: list[PageVisualDiff] = Field(default_factory=list)

"""Stage 04: Multi-agent async weaving workshop (Architect + Parallel Page Weavers + Redline/TSC Repair Loop)."""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import subprocess
import sys
from pathlib import Path

from pydantic import BaseModel, Field

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common.config import APP_DIR, CLOTHS_DIR, RUNS_DIR, TEXT_CODE_MODEL  # noqa: E402
from common.llm_client import VolcengineLLMClient  # noqa: E402
from common.models import ClothSpec, MockSeed  # noqa: E402
from common.redline_gate import scan_directory  # noqa: E402


class ScreenTask(BaseModel):
    screen_name: str
    route: str
    title: str
    design_notes: str


class WeaveBlueprint(BaseModel):
    cloth_id: str
    display_name: str
    description: str
    screens: list[ScreenTask] = Field(default_factory=list)
    architect_notes: str = ""


def strip_code_fences(raw: str) -> str:
    cleaned = re.sub(r"<think>.*?</think>", "", raw, flags=re.DOTALL).strip()
    m = re.search(r"```(?:tsx|ts|typescript|javascript|jsx)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE)
    if m:
        return m.group(1).strip() + "\n"
    return cleaned + "\n"


def render_types_ts(spec: ClothSpec) -> str:
    theme_json = json.dumps(spec.theme.model_dump(), ensure_ascii=False, indent=2)
    return f"""export type ClothTabRoute = 'feed' | 'messages' | 'profile';
export type ClothActiveRoute = ClothTabRoute | 'detail';

export interface ClothPost {{
  id: string;
  title: string;
  excerpt: string;
  body: string;
  author: string;
  avatarColor: string;
  coverColor: string;
  tag: string;
  likes: number;
  liked: boolean;
  commentsCount: number;
}}

export interface ClothComment {{
  id: string;
  author: string;
  content: string;
  timeLabel: string;
  likes: number;
}}

export interface ClothMessage {{
  id: string;
  sender: string;
  avatarColor: string;
  preview: string;
  timeLabel: string;
  unread: number;
}}

export interface ClothProfile {{
  nickname: string;
  handle: string;
  bio: string;
  following: number;
  followers: number;
  totalLikes: number;
}}

export interface ClothState {{
  activeTab: ClothTabRoute;
  selectedPostId: string | null;
  refreshing: boolean;
  refreshCount: number;
  posts: ClothPost[];
  commentsByPostId: Record<string, ClothComment[]>;
  messages: ClothMessage[];
  profile: ClothProfile;
}}

export interface FeedViewProps {{
  posts: ClothPost[];
  refreshing: boolean;
  onRefresh: () => void;
  onSelectPost: (postId: string) => void;
  onToggleLike: (postId: string) => void;
}}

export interface DetailViewProps {{
  post: ClothPost;
  comments: ClothComment[];
  onBack: () => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (text: string) => void;
}}

export interface MessagesViewProps {{
  messages: ClothMessage[];
  onMarkRead: (messageId: string) => void;
}}

export interface ProfileViewProps {{
  profile: ClothProfile;
  posts: ClothPost[];
  onSelectPost: (postId: string) => void;
}}

export const CLOTH_THEME = {theme_json} as const;
"""


def render_mock_data_ts(seed: MockSeed) -> str:
    posts_js = [
        {
            "id": p.id,
            "title": p.title,
            "excerpt": p.excerpt,
            "body": p.body,
            "author": p.author,
            "avatarColor": p.avatar_color,
            "coverColor": p.cover_color,
            "tag": p.tag,
            "likes": p.likes,
            "commentsCount": p.comments_count,
        }
        for p in seed.feed_items
    ]
    comments_js = [
        {
            "id": c.id,
            "author": c.author,
            "content": c.content,
            "timeLabel": c.time_label,
            "likes": c.likes,
        }
        for c in seed.comments
    ]
    messages_js = [
        {
            "id": m.id,
            "sender": m.sender,
            "avatarColor": m.avatar_color,
            "preview": m.preview,
            "timeLabel": m.time_label,
            "unread": m.unread,
        }
        for m in seed.messages
    ]
    profile_js = {
        "nickname": seed.profile.nickname,
        "handle": seed.profile.handle,
        "bio": seed.profile.bio,
        "following": seed.profile.following,
        "followers": seed.profile.followers,
        "totalLikes": seed.profile.total_likes,
    }
    return f"""import {{ createSeededRng }} from '../../void-kit/seededRng';
import type {{ ClothComment, ClothMessage, ClothPost, ClothProfile, ClothState }} from './types';

const SEED_POSTS: Omit<ClothPost, 'liked'>[] = {json.dumps(posts_js, ensure_ascii=False, indent=2)};

const SEED_COMMENTS: ClothComment[] = {json.dumps(comments_js, ensure_ascii=False, indent=2)};

const SEED_MESSAGES: ClothMessage[] = {json.dumps(messages_js, ensure_ascii=False, indent=2)};

const SEED_PROFILE: ClothProfile = {json.dumps(profile_js, ensure_ascii=False, indent=2)};

export function createInitialClothState(seed: number): ClothState {{
  const rng = createSeededRng(seed);
  const shuffled = rng.shuffle(SEED_POSTS);
  const commentsByPostId: Record<string, ClothComment[]> = {{}};
  for (const item of shuffled) {{
    commentsByPostId[item.id] = SEED_COMMENTS.map((c, idx) => ({{
      ...c,
      id: `${{item.id}}-${{c.id}}-${{idx}}`,
    }}));
  }}
  const posts: ClothPost[] = shuffled.map((item) => ({{
    ...item,
    likes: Math.max(1, item.likes + rng.nextInt(-12, 24)),
    liked: false,
    commentsCount: (commentsByPostId[item.id] ?? []).length,
  }}));
  return {{
    activeTab: 'feed',
    selectedPostId: null,
    refreshing: false,
    refreshCount: 0,
    posts,
    commentsByPostId,
    messages: SEED_MESSAGES.map((m) => ({{ ...m }})),
    profile: {{ ...SEED_PROFILE }},
  }};
}}
"""


def render_cloth_index_ts(spec: ClothSpec) -> str:
    popups_js = [
        {
            "id": p.id,
            "kind": p.kind,
            "title": p.title,
            "subtitle": p.subtitle,
            "ctaText": p.cta_text,
            "badgeText": p.badge_text,
            "accentColor": p.accent_color,
            "trigger": (
                {"type": "steps", "afterSteps": p.after_steps}
                if p.trigger_type == "steps"
                else {"type": "delay", "afterMs": p.after_ms}
            ),
            "once": True,
        }
        for p in spec.popups
    ]
    export_var = re.sub(r"[^a-zA-Z0-9_]", "_", spec.cloth_id) + "Cloth"
    return f"""import React, {{ useCallback, useEffect, useMemo, useRef }} from 'react';
import {{ Pressable, StyleSheet, Text, View }} from 'react-native';

import type {{ MagicClothDefinition, MagicClothProps }} from '../../host/registry';
import {{ fakeDelay }} from '../../void-kit/fakeDelay';
import {{ createMemoryStore, useMemoryStore }} from '../../void-kit/memoryStore';
import {{ createSeededRng }} from '../../void-kit/seededRng';
import {{ createInitialClothState }} from './mockData';
import {{ DetailView }} from './screens/DetailView';
import {{ FeedView }} from './screens/FeedView';
import {{ MessagesView }} from './screens/MessagesView';
import {{ ProfileView }} from './screens/ProfileView';
import {{ CLOTH_THEME, type ClothTabRoute }} from './types';

function GeneratedClothView({{
  seed,
  resetNonce,
  initialRoute,
  onInteractionStep,
}}: MagicClothProps): React.JSX.Element {{
  const store = useMemo(
    () => createMemoryStore(createInitialClothState, seed),
    [seed]
  );
  const state = useMemoryStore(store);
  const mountedRef = useRef<boolean>(true);
  const versionRef = useRef<number>(0);

  useEffect(() => {{
    mountedRef.current = true;
    return () => {{
      mountedRef.current = false;
    }};
  }}, []);

  useEffect(() => {{
    versionRef.current += 1;
    const next = store.reset(seed);
    if (initialRoute === 'detail' && next.posts.length > 0) {{
      store.setState((prev) => ({{ ...prev, selectedPostId: prev.posts[0].id }}));
    }} else if (initialRoute === 'messages' || initialRoute === 'profile' || initialRoute === 'feed') {{
      store.setState((prev) => ({{ ...prev, activeTab: initialRoute, selectedPostId: null }}));
    }}
  }}, [store, seed, resetNonce, initialRoute]);

  const handleToggleLike = useCallback(
    (postId: string) => {{
      onInteractionStep?.();
      store.setState((prev) => ({{
        ...prev,
        posts: prev.posts.map((p) =>
          p.id === postId
            ? {{ ...p, liked: !p.liked, likes: p.liked ? p.likes - 1 : p.likes + 1 }}
            : p
        ),
      }}));
    }},
    [store, onInteractionStep]
  );

  const handleSelectPost = useCallback(
    (postId: string) => {{
      onInteractionStep?.();
      store.setState((prev) => ({{ ...prev, selectedPostId: postId }}));
    }},
    [store, onInteractionStep]
  );

  const handleBack = useCallback(() => {{
    onInteractionStep?.();
    store.setState((prev) => ({{ ...prev, selectedPostId: null }}));
  }}, [store, onInteractionStep]);

  const handleRefresh = useCallback(() => {{
    const reqVersion = versionRef.current;
    onInteractionStep?.();
    store.setState((prev) => ({{ ...prev, refreshing: true }}));
    const rng = createSeededRng(seed + store.getState().refreshCount + 1);
    void fakeDelay(420, rng, 0.2).then(() => {{
      if (!mountedRef.current || versionRef.current !== reqVersion) {{
        return;
      }}
      store.setState((prev) => ({{
        ...prev,
        refreshing: false,
        refreshCount: prev.refreshCount + 1,
        posts: rng.shuffle(prev.posts),
      }}));
    }});
  }}, [store, seed, onInteractionStep]);

  const handleAddComment = useCallback(
    (text: string) => {{
      const clean = text.trim();
      if (!clean) return;
      const activePostId = store.getState().selectedPostId;
      if (!activePostId) return;
      onInteractionStep?.();
      store.setState((prev) => {{
        const existing = prev.commentsByPostId[activePostId] ?? [];
        const nextList = [
          {{
            id: `c-${{activePostId}}-${{existing.length + 1}}`,
            author: prev.profile.nickname,
            content: clean,
            timeLabel: '刚刚',
            likes: 1,
          }},
          ...existing,
        ];
        return {{
          ...prev,
          commentsByPostId: {{
            ...prev.commentsByPostId,
            [activePostId]: nextList,
          }},
          posts: prev.posts.map((p) =>
            p.id === activePostId ? {{ ...p, commentsCount: nextList.length }} : p
          ),
        }};
      }});
    }},
    [store, onInteractionStep]
  );

  const handleMarkRead = useCallback(
    (messageId: string) => {{
      onInteractionStep?.();
      store.setState((prev) => ({{
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === messageId ? {{ ...m, unread: 0 }} : m
        ),
      }}));
    }},
    [store, onInteractionStep]
  );

  const handleSwitchTab = useCallback(
    (tab: ClothTabRoute) => {{
      onInteractionStep?.();
      store.setState((prev) => ({{ ...prev, activeTab: tab, selectedPostId: null }}));
    }},
    [store, onInteractionStep]
  );

  const selectedPost = state.selectedPostId
    ? state.posts.find((p) => p.id === state.selectedPostId) ?? null
    : null;

  if (selectedPost) {{
    return (
      <DetailView
        post={{selectedPost}}
        comments={{state.commentsByPostId[selectedPost.id] ?? []}}
        onBack={{handleBack}}
        onToggleLike={{handleToggleLike}}
        onAddComment={{handleAddComment}}
      />
    );
  }}

  const totalUnread = state.messages.reduce((sum, m) => sum + m.unread, 0);

  return (
    <View style={{styles.container}}>
      <View style={{styles.content}}>
        {{state.activeTab === 'feed' && (
          <FeedView
            posts={{state.posts}}
            refreshing={{state.refreshing}}
            onRefresh={{handleRefresh}}
            onSelectPost={{handleSelectPost}}
            onToggleLike={{handleToggleLike}}
          />
        )}}
        {{state.activeTab === 'messages' && (
          <MessagesView messages={{state.messages}} onMarkRead={{handleMarkRead}} />
        )}}
        {{state.activeTab === 'profile' && (
          <ProfileView
            profile={{state.profile}}
            posts={{state.posts}}
            onSelectPost={{handleSelectPost}}
          />
        )}}
      </View>

      <View style={{styles.tabBar}}>
        {{([
          ['feed', '首页'],
          ['messages', '消息'],
          ['profile', '我的'],
        ] as Array<[ClothTabRoute, string]>).map(([tabKey, label]) => {{
          const active = state.activeTab === tabKey;
          const showBadge = tabKey === 'messages' && totalUnread > 0;
          return (
            <Pressable
              key={{tabKey}}
              onPress={{() => handleSwitchTab(tabKey)}}
              style={{styles.tabItem}}
            >
              <View style={{styles.tabIconWrap}}>
                <View style={{[styles.tabDot, active && styles.tabDotActive]}} />
                {{showBadge ? (
                  <View style={{styles.tabBadge}}>
                    <Text style={{styles.tabBadgeText}}>
                      {{totalUnread > 99 ? '99+' : String(totalUnread)}}
                    </Text>
                  </View>
                ) : null}}
              </View>
              <Text style={{[styles.tabLabel, active && styles.tabLabelActive]}}>{{label}}</Text>
            </Pressable>
          );
        }})}}
      </View>
    </View>
  );
}}

const styles = StyleSheet.create({{
  container: {{
    flex: 1,
    backgroundColor: CLOTH_THEME.background,
  }},
  content: {{
    flex: 1,
  }},
  tabBar: {{
    flexDirection: 'row',
    backgroundColor: CLOTH_THEME.surface,
    borderTopWidth: 1,
    borderTopColor: CLOTH_THEME.border,
    paddingTop: 8,
    paddingBottom: 14,
  }},
  tabItem: {{
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  }},
  tabIconWrap: {{
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  }},
  tabDot: {{
    width: 18,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D1D5DB',
  }},
  tabDotActive: {{
    backgroundColor: CLOTH_THEME.primary,
  }},
  tabBadge: {{
    position: 'absolute',
    top: -6,
    right: -13,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: CLOTH_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  }},
  tabBadgeText: {{
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  }},
  tabLabel: {{
    fontSize: 12,
    color: CLOTH_THEME.text_secondary,
    fontWeight: '600',
  }},
  tabLabelActive: {{
    color: CLOTH_THEME.primary,
    fontWeight: '700',
  }},
}});

export const {export_var}: MagicClothDefinition = {{
  id: {json.dumps(spec.cloth_id)},
  name: {json.dumps(spec.display_name, ensure_ascii=False)},
  description: {json.dumps(spec.description, ensure_ascii=False)},
  version: {json.dumps(spec.version)},
  defaultSeed: {spec.default_seed},
  popups: {json.dumps(popups_js, ensure_ascii=False, indent=2)},
  Component: GeneratedClothView,
}};
"""


def register_cloth_in_manifest(cloths_dir: Path, cloth_id: str) -> None:
    manifest_file = cloths_dir / "index.ts"
    export_var = re.sub(r"[^a-zA-Z0-9_]", "_", cloth_id) + "Cloth"
    import_line = f"import {{ {export_var} }} from './{cloth_id}';"
    reg_line = f"registerCloth({export_var});"

    content = manifest_file.read_text(encoding="utf-8")
    if import_line not in content:
        lines = content.splitlines()
        insert_idx = 0
        for i, ln in enumerate(lines):
            if ln.startswith("import "):
                insert_idx = i + 1
        lines.insert(insert_idx, import_line)
        content = "\n".join(lines) + "\n"
    if reg_line not in content:
        content = content.rstrip() + f"\n{reg_line}\n"
    manifest_file.write_text(content, encoding="utf-8")


async def run_architect_agent(
    client: VolcengineLLMClient,
    spec: ClothSpec,
    template_ref: str,
) -> WeaveBlueprint:
    prompt = f"""You are the Lead Mobile Architect Agent for Magic Cloth.
Review the ClothSpec and the _template reference contract, and return STRICT JSON for WeaveBlueprint:
{{
  "cloth_id": "{spec.cloth_id}",
  "display_name": "{spec.display_name}",
  "description": "{spec.description}",
  "screens": [
    {{"screen_name": "FeedView", "route": "feed", "title": "发现", "design_notes": "concise layout & interaction notes"}},
    {{"screen_name": "DetailView", "route": "detail", "title": "详情", "design_notes": "concise layout & interaction notes"}},
    {{"screen_name": "MessagesView", "route": "messages", "title": "消息", "design_notes": "concise layout & interaction notes"}},
    {{"screen_name": "ProfileView", "route": "profile", "title": "我的", "design_notes": "concise layout & interaction notes"}}
  ],
  "architect_notes": "short summary of visual consistency rules"
}}

ClothSpec:
{spec.model_dump_json(indent=2)}

Template Reference (excerpt):
{template_ref[:1200]}
"""
    return await client.chat_structured(
        WeaveBlueprint,
        prompt,
        model=TEXT_CODE_MODEL,
        purpose=f"04_architect_{spec.cloth_id}",
        max_tokens=2048,
    )


async def weave_single_screen(
    client: VolcengineLLMClient,
    sem: asyncio.Semaphore,
    screen: ScreenTask,
    types_ts: str,
    spec: ClothSpec,
) -> tuple[str, str]:
    props_map = {
        "FeedView": "FeedViewProps",
        "DetailView": "DetailViewProps",
        "MessagesView": "MessagesViewProps",
        "ProfileView": "ProfileViewProps",
    }
    props_name = props_map.get(screen.screen_name, "FeedViewProps")
    prompt = f"""You are a Senior React Native UI Weaver Agent. Write ONLY the complete TypeScript React Native file for `screens/{screen.screen_name}.tsx`.

STRICT RULES:
1. Export a named function: `export function {screen.screen_name}(props: {props_name}): React.JSX.Element`
2. Allowed imports ONLY: `react`, `react-native`, and `../types`. NO third-party libraries, NO network calls (`fetch`, `XMLHttpRequest`, `WebSocket`), NO `http://` or `https://` URLs anywhere (not even in comments!).
3. Use `CLOTH_THEME` from `../types` and clean `StyleSheet.create(...)`.
4. Render a polished, authentic mobile UI matching the design notes: {screen.design_notes}
5. Ensure strict TypeScript compliance (`strict: true`, no implicit any, use `React.useState` if local input state is needed). Keep the file concise (under 170 lines total including `StyleSheet.create`).
6. Return ONLY the TSX source code (no explanation prose).

Exact `../types.ts` contract:
```ts
{types_ts}
```
"""
    async with sem:
        raw = await client.chat_text(
            prompt,
            system="You output clean, strict TypeScript React Native TSX code only. Zero network APIs, zero external URLs.",
            model=TEXT_CODE_MODEL,
            purpose=f"04_weaver_{spec.cloth_id}_{screen.screen_name}",
            max_tokens=8192,
        )
        return screen.screen_name, strip_code_fences(raw)


def run_tsc_check(app_dir: Path) -> tuple[bool, str]:
    proc = subprocess.run(
        ["cmd.exe", "/c", "npx tsc --noEmit"],
        cwd=str(app_dir),
        capture_output=True,
        text=True,
    )
    output = (proc.stdout + "\n" + proc.stderr).strip()
    return proc.returncode == 0, output


async def repair_file_with_agent(
    client: VolcengineLLMClient,
    file_path: Path,
    diagnostics: str,
    types_ts: str,
    round_idx: int,
) -> None:
    current_code = file_path.read_text(encoding="utf-8")
    prompt = f"""Fix the following React Native TypeScript file `{file_path.name}` so that it has ZERO TypeScript errors and ZERO redline violations (no network calls, no DB imports, no http/https URLs).
Return ONLY the complete corrected TSX file.

Diagnostics:
{diagnostics[:2000]}

Contract `../types.ts`:
```ts
{types_ts}
```

Current `{file_path.name}`:
```tsx
{current_code}
```
"""
    raw = await client.chat_text(
        prompt,
        system="You repair React Native TypeScript files cleanly. Output ONLY the full corrected TSX source code.",
        model=TEXT_CODE_MODEL,
        purpose=f"04_repair_r{round_idx}_{file_path.name}",
        max_tokens=8192,
    )
    file_path.write_text(strip_code_fences(raw), encoding="utf-8")


async def run_weave(
    run_id: str,
    run_dir: Path | None = None,
    cloths_dir: Path | None = None,
    app_dir: Path | None = None,
    client: VolcengineLLMClient | None = None,
    run_tsc: bool = True,
) -> Path:
    base_run = run_dir or (RUNS_DIR / run_id)
    target_cloths_dir = cloths_dir or CLOTHS_DIR
    target_app_dir = app_dir or APP_DIR

    spec = ClothSpec.model_validate_json((base_run / "cloth_spec.json").read_text(encoding="utf-8"))
    seed = MockSeed.model_validate_json((base_run / "mock_seed.json").read_text(encoding="utf-8"))

    template_index = target_cloths_dir / "_template" / "index.tsx"
    template_ref = template_index.read_text(encoding="utf-8") if template_index.exists() else ""

    cloth_out = target_cloths_dir / spec.cloth_id
    screens_dir = cloth_out / "screens"
    screens_dir.mkdir(parents=True, exist_ok=True)

    types_ts = render_types_ts(spec)
    (cloth_out / "types.ts").write_text(types_ts, encoding="utf-8")
    (cloth_out / "mockData.ts").write_text(render_mock_data_ts(seed), encoding="utf-8")

    async def _execute_with_client(active_client: VolcengineLLMClient) -> None:
        blueprint = await run_architect_agent(active_client, spec, template_ref)
        required_screens = {
            "FeedView": ScreenTask(screen_name="FeedView", route="feed", title="发现", design_notes="Vertical social feed cards with cover, tag, author, like button, and pull-to-refresh."),
            "DetailView": ScreenTask(screen_name="DetailView", route="detail", title="详情", design_notes="Top back bar, large hero card, body text, comments list, bottom comment input + heart like button."),
            "MessagesView": ScreenTask(screen_name="MessagesView", route="messages", title="消息", design_notes="Message thread rows with colored avatars, previews, timestamps, and red unread badges."),
            "ProfileView": ScreenTask(screen_name="ProfileView", route="profile", title="我的", design_notes="Dark profile header with avatar, bio, following/followers/likes stats, and 2-column posts grid."),
        }
        for s in blueprint.screens:
            if s.screen_name in required_screens:
                required_screens[s.screen_name] = s

        sem = asyncio.Semaphore(4)
        woven = await asyncio.gather(
            *(
                weave_single_screen(active_client, sem, task, types_ts, spec)
                for task in required_screens.values()
            )
        )
        for screen_name, code in woven:
            (screens_dir / f"{screen_name}.tsx").write_text(code, encoding="utf-8")

        (cloth_out / "index.tsx").write_text(render_cloth_index_ts(spec), encoding="utf-8")
        if (target_cloths_dir / "index.ts").exists():
            register_cloth_in_manifest(target_cloths_dir, spec.cloth_id)

        # Automated Redline + TypeScript gate & max 2 repair rounds
        for repair_round in range(1, 3):
            redline = scan_directory(cloth_out)
            tsc_ok, tsc_out = (run_tsc_check(target_app_dir) if run_tsc else (True, ""))
            if redline.passed and tsc_ok:
                print(f"[WEAVE GATE PASSED] {spec.cloth_id} passed redline & tsc on check #{repair_round}.")
                return

            failing_files: dict[Path, list[str]] = {}
            for v in redline.violations:
                failing_files.setdefault(Path(v.file), []).append(f"[REDLINE {v.rule}] line {v.line}: {v.snippet}")
            if not tsc_ok:
                for line in tsc_out.splitlines():
                    for screen_name in required_screens:
                        if f"{screen_name}.tsx" in line:
                            failing_files.setdefault(screens_dir / f"{screen_name}.tsx", []).append(line)

            if not failing_files:
                raise RuntimeError(f"Gate failed outside generated screens:\n{tsc_out}")

            print(f"[WEAVE REPAIR ROUND {repair_round}] Repairing {len(failing_files)} file(s)...")
            for fpath, msgs in failing_files.items():
                await repair_file_with_agent(
                    active_client,
                    fpath,
                    "\n".join(msgs),
                    types_ts,
                    round_idx=repair_round,
                )

        # Final verification after max 2 repair rounds
        final_redline = scan_directory(cloth_out)
        final_tsc_ok, final_tsc_out = (run_tsc_check(target_app_dir) if run_tsc else (True, ""))
        if not final_redline.passed or not final_tsc_ok:
            raise RuntimeError(
                f"Weave gate still failing after 2 repair rounds. "
                f"Redline violations: {len(final_redline.violations)}, TSC: {final_tsc_out[:500]}"
            )

    if client is not None:
        await _execute_with_client(client)
    else:
        async with VolcengineLLMClient() as owned_client:
            await _execute_with_client(owned_client)

    return cloth_out


def main() -> None:
    parser = argparse.ArgumentParser(description="Multi-agent async weaver for Magic Cloth.")
    parser.add_argument("--run-id", type=str, default="demo_social")
    args = parser.parse_args()

    out_dir = asyncio.run(run_weave(run_id=args.run_id))
    print(f"Successfully wove cloth at {out_dir}")


if __name__ == "__main__":
    main()

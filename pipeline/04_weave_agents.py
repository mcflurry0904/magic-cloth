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
from common.models import ClothPageSpec, ClothSpec, MockSeed  # noqa: E402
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
    if not raw.strip():
        raise ValueError("Model produced no code")
    cleaned = re.sub(r"<think>.*?</think>", "", raw, flags=re.DOTALL).strip()
    m = re.search(
        r"```(?:tsx|ts|typescript|javascript|jsx)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE
    )
    if m:
        return m.group(1).strip() + "\n"
    return cleaned + "\n"


def route_to_name(route: str) -> str:
    if not re.fullmatch(r"[a-z][a-z0-9_]*", route):
        raise ValueError("Unsafe route name")
    return "".join(word.capitalize() for word in route.split("_")) + "View"


def render_types_ts(spec: ClothSpec) -> str:
    names = [route_to_name(p.route) for p in spec.pages]
    if len(set(names)) != len(names):
        raise ValueError("Screen names collide")
    routes = " | ".join(json.dumps(p.route) for p in spec.pages)
    aliases = "\n".join(f"export type {name}Props = Props;" for name in names)
    return f"""import type {{ ScreenProps }} from '../../void-kit/ClothRouter';
import type {{ mockData }} from './mockData';

export type Route = {routes};
export type Props = ScreenProps<Route, typeof mockData>;
{aliases}

export const CLOTH_THEME = {spec.theme.model_dump_json(indent=2)} as const;
"""


def render_mock_data_ts(seed: MockSeed) -> str:
    return f"export const mockData = {seed.model_dump_json(indent=2)};\n"


def render_cloth_index_ts(spec: ClothSpec) -> str:
    imports = []
    mapping = []
    for page in spec.pages:
        name = route_to_name(page.route)
        imports.append(f"import {{ {name} }} from './screens/{name}';")
        mapping.append(f"{page.route}: {name}")
    tabs = {p.route: p.tab_label or p.title for p in spec.pages if p.route in spec.tabs}
    popups = [
        dict(
            id=p.id,
            kind=p.kind,
            title=p.title,
            subtitle=p.subtitle,
            ctaText=p.cta_text,
            badgeText=p.badge_text,
            accentColor=p.accent_color,
            once=True,
            trigger=(
                {"type": "steps", "afterSteps": p.after_steps}
                if p.trigger_type == "steps"
                else {"type": "delay", "afterMs": p.after_ms}
            ),
        )
        for p in spec.popups
    ]
    return f"""import React from 'react';
import type {{ MagicClothDefinition }} from '../../host/registry';
import {{ ClothRouter }} from '../../void-kit/ClothRouter';
import {{ mockData }} from './mockData';
import {{ CLOTH_THEME, type Route }} from './types';
{chr(10).join(imports)}

const screens = {{ {", ".join(mapping)} }};
const tabs = {json.dumps(tabs, ensure_ascii=False)};

export const {spec.cloth_id}Cloth: MagicClothDefinition = {{
  id: {json.dumps(spec.cloth_id)}, name: {json.dumps(spec.display_name, ensure_ascii=False)},
  description: {json.dumps(spec.description, ensure_ascii=False)},
  version: {json.dumps(spec.version)}, defaultSeed: {spec.default_seed},
  popups: {json.dumps(popups, ensure_ascii=False)},
  Component: props => <ClothRouter<Route, typeof mockData> {{...props}} screens={{screens}}
    tabs={{tabs}} initial="{spec.pages[0].route}" data={{mockData}} accent={{CLOTH_THEME.primary}} />,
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
    prompt = f"""Plan a WeaveBlueprint for the given ClothSpec. One task per unique route, preserving order.
Use exactly the route names. Describe interactions and overlay triggers. Coordinate shared state keys,
value types and updates across all screens. No personal data. Return concise JSON only.
Schema: {WeaveBlueprint.model_json_schema()}
Contract: {template_ref[:1100]}
ClothSpec: {spec.model_dump_json()}"""
    return await client.chat_structured(
        WeaveBlueprint,
        prompt,
        model=TEXT_CODE_MODEL,
        purpose=f"04_architect_{spec.cloth_id}",
        max_tokens=8192,
    )


async def weave_single_screen(
    client: VolcengineLLMClient,
    sem: asyncio.Semaphore,
    screen: ScreenTask,
    types_ts: str,
    spec: ClothSpec,
) -> tuple[str, str]:
    props_name = screen.screen_name + "Props"
    prompt = f"""You are a Senior React Native UI Weaver Agent. Write ONLY the complete TypeScript React Native file for `screens/{screen.screen_name}.tsx`.

STRICT RULES:
1. Export a named function: `export function {screen.screen_name}(props: {props_name}): React.JSX.Element`
2. Use StyleSheet.absoluteFill (absoluteFillObject was removed). Allowed imports ONLY: `react`, `react-native`, and `../types`. NO third-party libraries, NO network calls (`fetch`, `XMLHttpRequest`, `WebSocket`), NO `http://` or `https://` URLs anywhere (not even in comments!).
3. Use `CLOTH_THEME` from `../types` and clean `StyleSheet.create(...)`.
4. Render a polished, authentic mobile UI matching the design notes: {screen.design_notes}
5. Ensure strict TypeScript compliance (`strict: true`, no implicit any, use `React.useState` if local input state is needed). Keep the file concise (under 170 lines total including `StyleSheet.create`).
6. Return ONLY TSX. The shell renders bottom tabs and safe insets. Use props.navigate(route), props.back(),
props.shared and props.update(patch) for cross-page state. Use props.load(patch) for a centered loading HUD.
Use props.show('popover'|'drawer'|'modal'|null) and render that layer within this screen when props.overlay matches.
Only use props.load for delays. Do not implement timers, RNG, Date, Math.random or side effects in screens.
Use actual TextInput and the system IME. Never draw OS controls. Use local vector-style badges or emoji only.
All data is fictional. Never output real identifiers or long numbers. Display IDs like 虚构-0042.
Screen spec: {next(p.model_dump_json() for p in spec.pages if p.route == screen.route)}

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
            max_tokens=12000,
        )
        return screen.screen_name, strip_code_fences(raw).replace(
            "StyleSheet.absoluteFillObject", "StyleSheet.absoluteFill"
        )


def run_tsc_check(app_dir: Path) -> tuple[bool, str]:
    proc = subprocess.run(
        ["cmd.exe", "/c", "npx tsc --noEmit"],
        cwd=str(app_dir),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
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
    prompt = f"""Fix the following React Native TypeScript file `{file_path.name}` so that it has ZERO TypeScript errors and ZERO redline violations (no network, DB, URLs, Math.random, new Date or Date.now).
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
        max_tokens=12000,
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

    if not re.fullmatch(r"[a-z][a-z0-9_]*", spec.cloth_id) or seed.cloth_id != spec.cloth_id:
        raise ValueError("Invalid or inconsistent cloth id")
    template_ref = (APP_DIR / "src/void-kit/ClothRouter.tsx").read_text(encoding="utf-8")

    cloth_out = target_cloths_dir / spec.cloth_id
    screens_dir = cloth_out / "screens"
    screens_dir.mkdir(parents=True, exist_ok=True)

    async def _execute_with_client(active_client: VolcengineLLMClient) -> None:
        blueprint = await run_architect_agent(active_client, spec, template_ref)
        if not spec.pages:
            # Older specs can leave routing entirely to the architect.
            spec.pages = [
                ClothPageSpec(page_id=t.route, page_type=t.route, title=t.title, route=t.route)
                for t in blueprint.screens
            ]
        if not spec.pages:
            raise ValueError("No screens to weave")
        types_ts = render_types_ts(spec)
        data_ts = render_mock_data_ts(seed)
        (cloth_out / "types.ts").write_text(types_ts, encoding="utf-8")
        (cloth_out / "mockData.ts").write_text(data_ts, encoding="utf-8")
        notes = {t.route: t.design_notes for t in blueprint.screens}
        required_screens = {}
        for page in spec.pages:
            name = route_to_name(page.route)
            required_screens[name] = ScreenTask(
                screen_name=name,
                route=page.route,
                title=page.title,
                design_notes=blueprint.architect_notes + " " + notes.get(page.route, page.title),
            )
        contract = (
            types_ts
            + "\n// For reference only, data from props.data:\n"
            + data_ts
            + "\n// Router props:\n"
            + template_ref[
                template_ref.index("type Layer") : template_ref.index("interface RouterProps")
            ]
        )
        sem = asyncio.Semaphore(4)
        woven = await asyncio.gather(
            *(
                weave_single_screen(active_client, sem, task, contract, spec)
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
            tsc_ok, tsc_out = run_tsc_check(target_app_dir) if run_tsc else (True, "")
            if redline.passed and tsc_ok:
                print(
                    f"[WEAVE GATE PASSED] {spec.cloth_id} passed redline & tsc on check #{repair_round}."
                )
                return

            failing_files: dict[Path, list[str]] = {}
            for v in redline.violations:
                failing_files.setdefault(Path(v.file), []).append(
                    f"[REDLINE {v.rule}] line {v.line}: {v.snippet}"
                )
            if not tsc_ok:
                for line in tsc_out.splitlines():
                    for screen_name in required_screens:
                        if f"{screen_name}.tsx" in line or f"./screens/{screen_name}" in line:
                            failing_files.setdefault(screens_dir / f"{screen_name}.tsx", []).append(
                                line
                            )

            if not failing_files:
                raise RuntimeError(f"Gate failed outside generated screens:\n{tsc_out}")

            print(f"[WEAVE REPAIR ROUND {repair_round}] Repairing {len(failing_files)} file(s)...")
            for fpath, msgs in failing_files.items():
                await repair_file_with_agent(
                    active_client,
                    fpath,
                    "\n".join(msgs),
                    contract,
                    round_idx=repair_round,
                )

        # Final verification after max 2 repair rounds
        final_redline = scan_directory(cloth_out)
        final_tsc_ok, final_tsc_out = run_tsc_check(target_app_dir) if run_tsc else (True, "")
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

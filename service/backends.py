"""Per-slot launchers. Both paths validate and record the same Deep Link."""

import asyncio
import logging
import shlex
import subprocess
import time
from abc import ABC, abstractmethod
from collections import defaultdict
from urllib.parse import quote, urlencode

import httpx

from .catalog import resolve_route
from .config import SlotBinding
from .models import BackendName, Cloth, MountedClothState, MountRequest
from .renderer import ClothSession, TouchAction

logger = logging.getLogger(__name__)


def build_deep_link(cloth_id: str, seed: int, route: str, params: dict[str, str]) -> str:
    query = [("seed", str(seed)), ("route", route), ("chrome", "0"), *sorted(params.items())]
    # HostShell uses decodeURIComponent, which leaves '+' intact.
    return f"magiccloth://open/{quote(cloth_id, safe='')}?{urlencode(query, quote_via=quote)}"


class SlotBackend(ABC):
    name: BackendName

    def __init__(self, catalog: dict[str, Cloth]) -> None:
        self.catalog = catalog
        self.mounted: dict[str, MountedClothState] = {}

    def _build_mount_state(self, slot_id: str, request: MountRequest) -> MountedClothState:
        cloth = self.catalog.get(request.cloth_id)
        if cloth is None:
            raise LookupError(f"Unknown cloth: {request.cloth_id}")
        route = resolve_route(cloth, request)
        link = build_deep_link(cloth.cloth_id, request.seed, route, request.params)
        return MountedClothState(
            slot_id=slot_id,
            cloth_id=cloth.cloth_id,
            route=route,
            seed=request.seed,
            params=request.params,
            deep_link=link,
            backend=self.name,
            mounted_at_ms=time.time_ns() // 1_000_000,
        )

    async def mount(self, slot_id: str, request: MountRequest) -> MountedClothState:
        state = self._build_mount_state(slot_id, request)
        await self._launch(slot_id, state.deep_link)
        self.mounted[slot_id] = state
        return state

    @abstractmethod
    async def _launch(self, slot_id: str, link: str) -> None: ...

    async def unmount(self, slot_id: str) -> None:
        self.mounted.pop(slot_id, None)


class MockSlotBackend(SlotBackend):
    name = "mock"

    def __init__(
        self,
        catalog: dict[str, Cloth],
        *,
        virtual_stage_url: str | None = None,
        advertised_url: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        super().__init__(catalog)
        self.virtual_stage_url = virtual_stage_url.rstrip("/") if virtual_stage_url else None
        self.advertised_url = advertised_url.rstrip("/") if advertised_url else None
        self._transport = transport
        self._sessions: dict[str, ClothSession] = {}
        self._frames: dict[str, bytes] = {}
        self._stage_slots_bound: set[str] = set()
        self._locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)

    async def mount(self, slot_id: str, request: MountRequest) -> MountedClothState:
        async with self._locks[slot_id]:
            state = self._build_mount_state(slot_id, request)
            await self._launch(slot_id, state.deep_link)
            session = ClothSession(
                cloth_id=state.cloth_id,
                route=state.route,
                seed=state.seed,
                params=state.params,
            )
            jpeg = await asyncio.to_thread(session.render_jpeg)
            self.mounted[slot_id] = state
            self._sessions[slot_id] = session
            self._frames[slot_id] = jpeg
            if self.virtual_stage_url:
                await self._push_stage_frame(slot_id, jpeg)
            return state

    async def _launch(self, slot_id: str, link: str) -> None:
        pass

    async def unmount(self, slot_id: str) -> None:
        async with self._locks[slot_id]:
            self._sessions.pop(slot_id, None)
            self._frames.pop(slot_id, None)
            self._stage_slots_bound.discard(slot_id)
            await super().unmount(slot_id)
            if self.virtual_stage_url:
                await self._unbind_stage_slot(slot_id)

    def get_screen_jpeg(self, slot_id: str) -> bytes | None:
        return self._frames.get(slot_id)

    async def inject_touch(
        self,
        slot_id: str,
        action: TouchAction,
        u: int,
        v: int,
        width: int = 1080,
        height: int = 2400,
    ) -> bytes | None:
        async with self._locks[slot_id]:
            session = self._sessions.get(slot_id)
            if session is None:
                raise LookupError(f"Slot not mounted: {slot_id}")
            changed = session.apply_touch(action, u, v, width, height)
            if not changed:
                return None
            jpeg = await asyncio.to_thread(session.render_jpeg)
            self._frames[slot_id] = jpeg
            if self.virtual_stage_url:
                await self._push_stage_frame(slot_id, jpeg)
            return jpeg

    async def _bind_stage_slot(self, client: httpx.AsyncClient, slot_id: str) -> bool:
        resp = await client.patch(
            f"{self.virtual_stage_url}/api/slots/{slot_id}",
            json={"adapter_type": "magic_cloth", "adapter_target": self.advertised_url or ""},
        )
        if resp.status_code < 400:
            self._stage_slots_bound.add(slot_id)
            return True
        logger.warning("virtual-loom PATCH %s returned %s", slot_id, resp.status_code)
        return False

    async def _push_stage_frame(self, slot_id: str, jpeg: bytes) -> None:
        try:
            async with httpx.AsyncClient(
                timeout=3.0, transport=self._transport, trust_env=False
            ) as client:
                if slot_id not in self._stage_slots_bound and not await self._bind_stage_slot(
                    client, slot_id
                ):
                    return
                resp = await client.post(
                    f"{self.virtual_stage_url}/api/slots/{slot_id}/screen-frame",
                    content=jpeg,
                    headers={"Content-Type": "image/jpeg"},
                )
                if resp.status_code in (404, 409):
                    self._stage_slots_bound.discard(slot_id)
                    if await self._bind_stage_slot(client, slot_id):
                        resp = await client.post(
                            f"{self.virtual_stage_url}/api/slots/{slot_id}/screen-frame",
                            content=jpeg,
                            headers={"Content-Type": "image/jpeg"},
                        )
                if resp.status_code >= 400:
                    logger.warning("virtual-loom screen-frame %s returned %s", slot_id, resp.status_code)
        except httpx.HTTPError as exc:
            logger.warning("virtual-loom unreachable for %s: %s", slot_id, exc)

    async def _unbind_stage_slot(self, slot_id: str) -> None:
        try:
            async with httpx.AsyncClient(
                timeout=3.0, transport=self._transport, trust_env=False
            ) as client:
                await client.patch(
                    f"{self.virtual_stage_url}/api/slots/{slot_id}",
                    json={"adapter_type": "web_mock"},
                )
        except httpx.HTTPError as exc:
            logger.warning("virtual-loom unmount PATCH failed for %s: %s", slot_id, exc)


class AdbError(RuntimeError):
    """ADB failed to apply the requested change."""


class AdbSlotBackend(SlotBackend):
    name = "adb"

    def __init__(self, catalog: dict[str, Cloth], bindings: dict[str, SlotBinding]) -> None:
        super().__init__(catalog)
        self.bindings = bindings
        self._locks = {slot_id: asyncio.Lock() for slot_id in bindings}

    async def mount(self, slot_id: str, request: MountRequest) -> MountedClothState:
        # Keep the device action and state commit in the same per-slot critical section.
        async with self._locks[slot_id]:
            return await super().mount(slot_id, request)

    async def _launch(self, slot_id: str, link: str) -> None:
        # adb shell rejoins arguments on Android. Quote '&' for the device's shell.
        await self._am(
            slot_id, "start", "-W", "-a", "android.intent.action.VIEW", "-d", shlex.quote(link)
        )

    async def unmount(self, slot_id: str) -> None:
        async with self._locks[slot_id]:
            if self.bindings[slot_id].force_stop_on_unmount:
                await self._am(slot_id, "force-stop")
            await super().unmount(slot_id)

    async def _am(self, slot_id: str, *args: str) -> None:
        binding = self.bindings[slot_id]
        command = ["adb", "-s", binding.serial, "shell", "am", *args, binding.package]
        # subprocess.run reaps timed-out children and works on Windows selector loops.
        try:
            result = await asyncio.to_thread(
                subprocess.run,
                command,
                capture_output=True,
                timeout=binding.timeout_s,
                encoding="utf-8",
                errors="replace",
            )
        except subprocess.TimeoutExpired as exc:
            raise AdbError(f"adb {slot_id} timed out after {binding.timeout_s:g}s") from exc
        except OSError as exc:
            raise AdbError(f"Cannot run adb for {slot_id}: {exc}") from exc

        # Some Android versions report intent errors on stdout with exit code 0.
        output = (result.stderr + "\n" + result.stdout).strip()
        for line in output.splitlines():
            line = line.strip()
            if line.startswith(("Error:", "Error type", "Exception")) or (
                line.startswith("Status:") and line.split(":", 1)[1].strip() != "ok"
            ):
                raise AdbError(f"adb {slot_id}: {line[:500]}")
        if result.returncode:
            raise AdbError(f"adb {slot_id} exited {result.returncode}: {output[:500]}")

"""Magic Cloth Provider HTTP API. All state lives in the host process."""

import os
from contextlib import asynccontextmanager, nullcontext
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pydantic import Field

from .backends import AdbError, AdbSlotBackend, MockSlotBackend, SlotBackend
from .catalog import load_catalog
from .config import ServiceConfig, load_config
from .models import (
    Cloth,
    Contract,
    Health,
    IdleSlot,
    MountedClothState,
    MountRequest,
    ProviderRegistration,
    UnmountResponse,
)
from .registrar import Registrar


class TouchPayload(Contract):
    action: Literal["down", "move", "up"]
    u: int = Field(ge=0)
    v: int = Field(ge=0)
    width: int = Field(default=1080, gt=0)
    height: int = Field(default=2400, gt=0)


def create_app(
    config: ServiceConfig | None = None,
    *,
    register: bool = True,
    transport: httpx.AsyncBaseTransport | None = None,
) -> FastAPI:
    config = config or load_config()
    catalog = load_catalog()
    registration = ProviderRegistration(
        provider_id=config.provider_id,
        name=config.name,
        base_url=config.advertised_url,
        ttl_sec=config.ttl_sec,
        slot_bindings=list(config.slot_bindings),
        cloths=list(catalog.values()),
    )
    registrar = None
    if register and config.weaver_url:
        registrar = Registrar(
            config.weaver_url, registration, config.heartbeat_interval_s, transport=transport
        )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with registrar or nullcontext():
            yield

    app = FastAPI(title="Magic Cloth Provider", version="1", lifespan=lifespan)
    virtual_stage_url = config.virtual_stage_url or (
        os.getenv("LOOM_VIRTUAL_URL") if register else None
    )
    mock = MockSlotBackend(
        catalog,
        virtual_stage_url=virtual_stage_url,
        advertised_url=config.advertised_url,
        transport=transport,
    )
    adb = AdbSlotBackend(
        catalog,
        {
            slot: binding
            for slot, binding in config.slot_bindings.items()
            if binding.backend == "adb"
        },
    )

    def backend_for(slot_id: str) -> SlotBackend:
        if slot_id in adb.bindings:
            return adb
        if slot_id in config.slot_bindings or config.default_backend == "mock":
            return mock
        raise HTTPException(404, f"Unknown slot: {slot_id}")

    @app.exception_handler(AdbError)
    async def adb_error(request: Request, exc: AdbError) -> JSONResponse:
        return JSONResponse(status_code=502, content={"detail": str(exc)})

    @app.get("/health")
    async def health() -> Health:
        return Health(
            provider_id=config.provider_id,
            cloth_count=len(catalog),
            weaver_url=config.weaver_url,
            weaver_registered=registrar.registered if registrar else False,
            last_heartbeat_ms=registrar.last_heartbeat_ms if registrar else None,
        )

    @app.get("/api/v1/cloths")
    async def cloths() -> list[Cloth]:
        return registration.cloths

    @app.get("/api/v1/slots")
    async def slots() -> list[MountedClothState | IdleSlot]:
        result = []
        for slot_id in dict.fromkeys([*config.slot_bindings, *mock.mounted]):
            backend = backend_for(slot_id)
            result.append(
                backend.mounted.get(slot_id) or IdleSlot(slot_id=slot_id, backend=backend.name)
            )
        return result

    @app.post("/api/v1/slots/{slot_id}/mount")
    async def mount(slot_id: str, request: MountRequest) -> MountedClothState:
        try:
            return await backend_for(slot_id).mount(slot_id, request)
        except LookupError as exc:
            raise HTTPException(404, str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc

    @app.post("/api/v1/slots/{slot_id}/unmount")
    async def unmount(slot_id: str) -> UnmountResponse:
        await backend_for(slot_id).unmount(slot_id)
        return UnmountResponse(slot_id=slot_id)

    @app.get("/api/v1/slots/{slot_id}/screen.jpg")
    async def screen(slot_id: str) -> Response:
        backend = backend_for(slot_id)
        if backend.name != "mock":
            raise HTTPException(
                422, f"Slot {slot_id} uses {backend.name} backend and has no virtual screen"
            )
        jpeg = mock.get_screen_jpeg(slot_id)
        if jpeg is None:
            raise HTTPException(404, f"No virtual screen for slot: {slot_id}")
        return Response(
            content=jpeg,
            media_type="image/jpeg",
            headers={"Cache-Control": "no-store"},
        )

    @app.post("/api/v1/slots/{slot_id}/touch")
    async def touch(slot_id: str, payload: TouchPayload) -> Response:
        backend = backend_for(slot_id)
        if backend.name != "mock":
            raise HTTPException(
                422, f"Slot {slot_id} uses {backend.name} backend and does not support virtual touch"
            )
        try:
            jpeg = await mock.inject_touch(
                slot_id, payload.action, payload.u, payload.v, payload.width, payload.height
            )
        except LookupError as exc:
            raise HTTPException(404, str(exc)) from exc
        if jpeg is None:
            return Response(status_code=204)
        return Response(
            content=jpeg,
            media_type="image/jpeg",
            headers={"Cache-Control": "no-store"},
        )

    return app

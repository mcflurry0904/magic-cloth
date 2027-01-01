"""Offline contract tests. ASGI, Weaver and adb all stay inside the test process."""

import asyncio
import json
import subprocess
from contextlib import asynccontextmanager
from unittest.mock import Mock

import httpx
import pytest
import yaml
from pydantic import ValidationError

from service import backends, cli, registrar
from service.app import create_app
from service.backends import AdbSlotBackend, MockSlotBackend, build_deep_link
from service.catalog import CATALOG_PATH, load_catalog
from service.config import ServiceConfig, load_config
from service.models import MountRequest

SLOTS = "/api/v1/slots"
PHONE = f"{SLOTS}/phone_01"
PROVIDERS = "/api/v1/cloths/providers"
ADB = ["adb", "-s", "emulator-5554", "shell", "am"]
PACKAGE = "com.magiccloth.host"


@pytest.fixture(autouse=True)
def clean_settings(monkeypatch):
    for field in ServiceConfig.model_fields:
        monkeypatch.delenv(f"MAGIC_CLOTH_{field.upper()}", raising=False)


@asynccontextmanager
async def provider(config=None, *, register=False, transport=None):
    app = create_app(config, register=register, transport=transport)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://provider.test"
        ) as client:
            yield client


def test_catalog_and_skill_schemas():
    catalog = load_catalog()
    assert {key: cloth.label for key, cloth in catalog.items()} == {
        "qq": "QQ 社交布",
        "playground": "掌上交互玩具箱",
        "demo_social": "通用社交信息流",
        "_template": "基础样板布",
    }
    assert catalog["_template"].internal
    assert catalog["qq"].routes == ["messages", "add_friend", "search", "chat", "contacts"]
    assert catalog["playground"].routes == [
        "hub",
        "canvas",
        "pads",
        "whack",
        "cards",
        "grid2048",
        "fidget",
        "bloom",
    ]
    assert catalog["demo_social"].routes == ["feed", "detail", "messages", "profile"]
    assert [c.default_route for c in catalog.values()] == ["messages", "hub", "feed", "feed"]
    schemas = {}
    for cloth in catalog.values():
        for skill in cloth.skills:
            properties = skill.parameters["properties"]
            assert set(skill.parameters["required"]) == set(properties)
            schemas[skill.skill] = {k: v["type"] for k, v in properties.items()}
    assert schemas == {
        "send_message": {"target": "string", "text": "string"},
        "like_latest_post": {"target": "string"},
        "play_whack": {"rounds": "integer"},
        "swipe_cards": {"count": "integer"},
        "draw_canvas": {"strokes": "integer"},
        "browse_feed": {"count": "integer"},
    }


def test_catalog_checks_source_and_rejects_invalid_metadata(tmp_path):
    with pytest.raises(ValueError, match="Missing cloth directory.*qq"):
        load_catalog(cloths_dir=tmp_path)
    item = yaml.safe_load(CATALOG_PATH.read_text(encoding="utf-8"))["cloths"][0]
    item["cloth_id"] = "keyboard_dojo"
    (tmp_path / item["cloth_id"]).mkdir()
    path = tmp_path / "catalog.yaml"
    path.write_text(yaml.safe_dump({"cloths": [item]}), encoding="utf-8")
    assert list(load_catalog(path, tmp_path)) == ["keyboard_dojo"]
    for items, reason in [
        ([item, item], "Duplicate cloth_id"),
        ([dict(item, default_route="unknown")], "default_route"),
        ([dict(item, params_schema={"type": "bad"})], "invalid JSON Schema"),
        ([dict(item, cloth_id="../outside")], "cloth_id"),
    ]:
        path.write_text(yaml.safe_dump({"cloths": items}), encoding="utf-8")
        with pytest.raises(ValueError, match=reason):
            load_catalog(path, tmp_path)


def test_config_precedence_and_no_register_cli(tmp_path, monkeypatch):
    path = tmp_path / "provider.yaml"
    path.write_text("port: 8181\nprovider_id: test-host\n", encoding="utf-8")
    monkeypatch.setenv("MAGIC_CLOTH_PORT", "8182")
    monkeypatch.setenv("MAGIC_CLOTH_DEFAULT_BACKEND", "null")
    monkeypatch.setenv("MAGIC_CLOTH_SLOT_BINDINGS", '{"one":{"backend":"mock"}}')
    monkeypatch.setenv("MAGIC_CLOTH_WEAVER_URL", "")
    config = load_config(path)
    assert config.advertised_url == "http://127.0.0.1:8182"
    assert config.default_backend is None and config.weaver_url is None
    assert list(config.slot_bindings) == ["one"]
    factory, run = Mock(), Mock()
    monkeypatch.setattr(cli, "create_app", factory)
    monkeypatch.setattr(cli.uvicorn, "run", run)
    cli.main(["serve", "--config", str(path), "--port", "8183", "--no-register"])
    actual = factory.call_args.args[0]
    assert actual.provider_id == "test-host"
    assert actual.advertised_url == "http://127.0.0.1:8183"
    assert factory.call_args.kwargs == {"register": False}
    run.assert_called_once_with(factory.return_value, host="127.0.0.1", port=8183, workers=1)


@pytest.mark.parametrize(
    "options",
    [
        {"heartbeat_interval_s": 15},
        {"heartbeat_interval_s": 0},
        {"provider_id": "../bad"},
        {"slot_bindings": {"one": {"backend": "adb"}}},
        {"slot_bindings": {"one": {"package": "com.app & echo"}}},
    ],
)
def test_invalid_configuration(options):
    with pytest.raises(ValidationError):
        ServiceConfig(**options)


@pytest.mark.asyncio
async def test_health_catalog_and_idle_slots():
    transport = httpx.MockTransport(lambda _: pytest.fail("Registration was disabled"))
    async with provider(transport=transport) as client:
        assert (await client.get("/health")).json() == {
            "status": "ok",
            "provider_id": "magic-cloth-local",
            "cloth_count": 4,
            "weaver_url": "http://127.0.0.1:8790",
            "weaver_registered": False,
            "last_heartbeat_ms": None,
        }
        assert (await client.get("/api/v1/cloths")).json() == [
            cloth.model_dump() for cloth in load_catalog().values()
        ]
        assert (await client.get(SLOTS)).json() == [
            {"slot_id": f"phone_{i:02}", "mounted": False, "backend": "mock"} for i in range(1, 9)
        ]


@pytest.mark.asyncio
async def test_mock_defaults_dynamic_slot_and_idempotent_unmount():
    async with provider() as client:
        response = await client.post(f"{PHONE}/mount", json={"cloth_id": "qq"})
        assert response.status_code == 200
        state = response.json()
        assert state["mounted_at_ms"] > 0
        assert state == {
            "slot_id": "phone_01",
            "cloth_id": "qq",
            "mounted": True,
            "backend": "mock",
            "route": "messages",
            "seed": 42,
            "params": {},
            "mounted_at_ms": state["mounted_at_ms"],
            "deep_link": "magiccloth://open/qq?seed=42&route=messages&chrome=0",
        }
        second = await client.post(
            f"{SLOTS}/extra/mount",
            json={
                "cloth_id": "playground",
                "params": {"theme": "plum", "chaos": "0"},
                "seed": 7,
            },
        )
        assert second.json()["deep_link"] == (
            "magiccloth://open/playground?seed=7&route=hub&chrome=0&chaos=0&theme=plum"
        )
        slots = (await client.get(SLOTS)).json()
        assert slots[0] == state and slots[-1] == second.json()
        for _ in range(2):
            assert (await client.post(f"{PHONE}/unmount")).json() == {
                "slot_id": "phone_01",
                "mounted": False,
            }
        slots = (await client.get(SLOTS)).json()
        assert not slots[0]["mounted"] and slots[-1] == second.json()


def test_link_encodes_for_decode_uri_component():
    assert build_deep_link("future", 0, "home", {"z": "a+b", "x y": "花&="}) == (
        "magiccloth://open/future?seed=0&route=home&chrome=0&x%20y=%E8%8A%B1%26%3D&z=a%2Bb"
    )


@pytest.mark.asyncio
async def test_rejects_invalid_mounts_and_strict_unknown_slots():
    async with provider(load_config(default_backend=None)) as client:
        for body, status in [
            ({"cloth_id": "unknown"}, 404),
            ({"cloth_id": "qq", "route": "feed"}, 422),
            ({"cloth_id": "qq", "route": ""}, 422),
            ({"cloth_id": "qq", "params": {"theme": "plum"}}, 422),
            ({"cloth_id": "qq", "seed": True}, 422),
            ({"cloth_id": "qq", "extra": 2}, 422),
            ({"cloth_id": "playground", "params": {"theme": "unknown"}}, 422),
            ({"cloth_id": "playground", "params": {"Chrome": "1"}}, 422),
            ({"cloth_id": "playground", "params": {"chaos": "true"}}, 422),
            ({"cloth_id": "playground", "params": {"chaos": 1}}, 422),
        ]:
            assert (await client.post(f"{PHONE}/mount", json=body)).status_code == status
        assert (await client.post(f"{SLOTS}/x/mount", json={"cloth_id": "qq"})).status_code == 404
        assert (await client.post(f"{SLOTS}/x/unmount")).status_code == 404
        assert not any(slot["mounted"] for slot in (await client.get(SLOTS)).json())


def mixed_config(**adb_options):
    return ServiceConfig(
        slot_bindings={
            "phone_01": {"backend": "adb", "serial": "emulator-5554", **adb_options},
            "phone_02": {"backend": "mock"},
        }
    )


@pytest.mark.asyncio
@pytest.mark.parametrize("stop", [True, False])
async def test_mixed_backends_and_adb_arguments(monkeypatch, stop):
    run = Mock(return_value=subprocess.CompletedProcess([], 0, "Status: ok\n", ""))
    monkeypatch.setattr(subprocess, "run", run)
    async with provider(mixed_config(force_stop_on_unmount=stop)) as client:
        body = {
            "cloth_id": "playground",
            "route": "whack",
            "seed": 9,
            "params": {"theme": "pool", "chaos": "1"},
        }
        mock = await client.post(f"{SLOTS}/phone_02/mount", json=body)
        assert mock.json()["backend"] == "mock"
        invalid = await client.post(f"{PHONE}/mount", json=dict(body, route="bad"))
        assert invalid.status_code == 422
        run.assert_not_called()
        response = await client.post(f"{PHONE}/mount", json=body)
        link = "magiccloth://open/playground?seed=9&route=whack&chrome=0&chaos=1&theme=pool"
        assert response.status_code == 200
        assert response.json()["backend"] == "adb"
        assert response.json()["deep_link"] == mock.json()["deep_link"] == link
        assert run.call_args.args[0] == [
            *ADB,
            "start",
            "-W",
            "-a",
            "android.intent.action.VIEW",
            "-d",
            f"'{link}'",
            PACKAGE,
        ]
        assert run.call_args.kwargs["timeout"] == 15
        assert (await client.post(f"{PHONE}/unmount")).status_code == 200
        if stop:
            assert run.call_args.args[0] == [*ADB, "force-stop", PACKAGE]
        assert run.call_count == (2 if stop else 1)
        first, second = (await client.get(SLOTS)).json()
        assert not first["mounted"] and second == mock.json()


@pytest.mark.asyncio
async def test_unmount_waits_for_pending_launch_even_without_force_stop(monkeypatch):
    started, release = asyncio.Event(), asyncio.Event()

    async def slow_adb(self, slot_id, *args):
        started.set()
        await release.wait()

    monkeypatch.setattr(AdbSlotBackend, "_am", slow_adb)
    async with provider(mixed_config(force_stop_on_unmount=False)) as client:
        launch = asyncio.create_task(client.post(f"{PHONE}/mount", json={"cloth_id": "qq"}))
        await asyncio.wait_for(started.wait(), timeout=5)
        unload = asyncio.create_task(client.post(f"{PHONE}/unmount"))
        await asyncio.sleep(0)
        try:
            assert not unload.done()
            other = await client.post(f"{SLOTS}/phone_02/mount", json={"cloth_id": "qq"})
            assert other.json()["mounted"]
        finally:
            release.set()
        assert (await launch).status_code == (await unload).status_code == 200
        assert not (await client.get(SLOTS)).json()[0]["mounted"]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("failure", "message"),
    [
        (subprocess.CompletedProcess([], 1, "", "device offline"), "device offline"),
        (
            subprocess.CompletedProcess([], 0, "Error: unable to resolve Intent", ""),
            "unable to resolve",
        ),
        (subprocess.CompletedProcess([], 0, "Status: timeout", ""), "timeout"),
        (subprocess.TimeoutExpired(["adb"], 15), "timed out"),
        (FileNotFoundError("adb not found"), "adb not found"),
    ],
)
async def test_adb_failure_preserves_previous_mount(monkeypatch, failure, message):
    success = subprocess.CompletedProcess([], 0, "Status: ok", "")
    run = Mock(side_effect=[success, failure, failure])
    monkeypatch.setattr(subprocess, "run", run)
    async with provider(mixed_config()) as client:
        initial = await client.post(f"{PHONE}/mount", json={"cloth_id": "qq"})
        assert initial.status_code == 200
        failed = await client.post(f"{PHONE}/mount", json={"cloth_id": "_template"})
        assert failed.status_code == 502 and message in failed.json()["detail"]
        assert (await client.post(f"{PHONE}/unmount")).status_code == 502
        assert (await client.get(SLOTS)).json()[0] == initial.json()


@pytest.mark.asyncio
async def test_weaver_lifecycle_offline_restarts_network_recovery_and_shutdown(monkeypatch):
    assert registrar.RETRY_DELAYS_S == (1, 2, 5)
    monkeypatch.setattr(registrar, "RETRY_DELAYS_S", (0.001, 0.002, 0.005))
    config = load_config(heartbeat_interval_s=0.01)
    offline = asyncio.Event()
    online = asyncio.Event()
    recovered = asyncio.Event()
    registrations = []
    events = []
    endpoint = f"{PROVIDERS}/{config.provider_id}"

    async def weaver(request):
        assert str(request.url).startswith(config.weaver_url + "/")
        path = request.url.path
        if request.method == "DELETE":
            assert path == endpoint
            assert request.extensions["timeout"]["read"] == 2
            events.append("delete")
            return httpx.Response(204)
        assert request.method == "POST"
        if path == f"{PROVIDERS}/register":
            events.append("register")
            registrations.append(json.loads(request.content))
            if len(registrations) == 1:
                offline.set()
                raise httpx.ConnectError("Weaver offline", request=request)
            await online.wait()
            if len(registrations) == 2:
                return httpx.Response(503)
            return httpx.Response(200)
        assert path == f"{endpoint}/heartbeat"
        events.append("heartbeat")
        match events.count("heartbeat"):
            case 2:
                return httpx.Response(404)
            case 3:
                raise httpx.ReadTimeout("Disconnected", request=request)
            case 4:
                recovered.set()
        return httpx.Response(204)

    async with provider(config, register=True, transport=httpx.MockTransport(weaver)) as client:
        await asyncio.wait_for(offline.wait(), timeout=5)
        assert not (await client.get("/health")).json()["weaver_registered"]
        cloths = (await client.get("/api/v1/cloths")).json()
        online.set()
        await asyncio.wait_for(recovered.wait(), timeout=5)
        health = (await client.get("/health")).json()
        assert health["weaver_registered"] and health["last_heartbeat_ms"] > 0

    assert events[:9] == [
        "register",
        "register",
        "register",
        "heartbeat",
        "heartbeat",
        "register",
        "heartbeat",
        "register",
        "heartbeat",
    ]
    assert events[-1] == "delete" and events.count("delete") == 1
    expected = {
        "provider_id": "magic-cloth-local",
        "name": "Magic Cloth Local",
        "base_url": "http://127.0.0.1:8795",
        "ttl_sec": 30,
        "slot_bindings": [f"phone_{i:02}" for i in range(1, 9)],
        "cloths": cloths,
    }
    assert registrations == [expected] * 5


@pytest.mark.asyncio
async def test_shutdown_cancels_pending_request_and_tolerates_unavailable_weaver():
    started = asyncio.Event()
    events = []

    async def weaver(request):
        events.append(request.method)
        if request.method == "DELETE":
            raise httpx.ConnectError("offline", request=request)
        started.set()
        try:
            await asyncio.Event().wait()
        finally:
            events.append("cancelled")

    async with provider(register=True, transport=httpx.MockTransport(weaver)):
        await asyncio.wait_for(started.wait(), timeout=5)
    assert events == ["POST", "cancelled", "DELETE"]


@pytest.mark.asyncio
async def test_virtual_renderer_screens_touch_and_stage_bridge():
    stage_calls = []
    pushed_frames = []

    def stage(request):
        stage_calls.append((request.method, request.url.path, request.headers.get("content-type")))
        if request.url.path.endswith("/screen-frame"):
            assert request.content.startswith(b"\xff\xd8")
            pushed_frames.append(request.content)
        else:
            body = json.loads(request.content)
            assert body["adapter_type"] in ("magic_cloth", "web_mock")
        return httpx.Response(200, json={"status": "ok"})

    cfg = load_config(virtual_stage_url="http://stage.test:8770")
    async with provider(cfg, register=False, transport=httpx.MockTransport(stage)) as client:
        assert (await client.get(f"{PHONE}/screen.jpg")).status_code == 404
        assert (
            await client.post(f"{PHONE}/mount", json={"cloth_id": "playground", "seed": 42})
        ).status_code == 200
        pg = await client.get(f"{PHONE}/screen.jpg")
        assert pg.status_code == 200 and pg.content.startswith(b"\xff\xd8")

        assert (
            await client.post(
                f"{PHONE}/mount", json={"cloth_id": "demo_social", "route": "messages", "seed": 42}
            )
        ).status_code == 200
        social = await client.get(f"{PHONE}/screen.jpg")
        assert social.status_code == 200 and social.content.startswith(b"\xff\xd8")
        assert social.content != pg.content

        # Swipe up scrolls demo_social, returns updated JPEG, and pushes to virtual stage
        await client.post(
            f"{PHONE}/touch",
            json={"action": "down", "u": 540, "v": 1600, "width": 1080, "height": 2400},
        )
        moved = await client.post(
            f"{PHONE}/touch",
            json={"action": "move", "u": 540, "v": 900, "width": 1080, "height": 2400},
        )
        assert moved.status_code == 200 and moved.content.startswith(b"\xff\xd8")
        assert moved.content != social.content
        await client.post(
            f"{PHONE}/touch",
            json={"action": "up", "u": 540, "v": 900, "width": 1080, "height": 2400},
        )

        # Tap toggles like highlight on card and pushes updated JPEG
        before_tap = (await client.get(f"{PHONE}/screen.jpg")).content
        await client.post(
            f"{PHONE}/touch",
            json={"action": "down", "u": 540, "v": 900, "width": 1080, "height": 2400},
        )
        tapped = await client.post(
            f"{PHONE}/touch",
            json={"action": "up", "u": 540, "v": 900, "width": 1080, "height": 2400},
        )
        assert tapped.status_code == 200 and tapped.content != before_tap

        assert (await client.post(f"{PHONE}/unmount")).status_code == 200
        assert (await client.get(f"{PHONE}/screen.jpg")).status_code == 404

    assert stage_calls == [
        ("PATCH", "/api/slots/phone_01", "application/json"),
        ("POST", "/api/slots/phone_01/screen-frame", "image/jpeg"),
        ("POST", "/api/slots/phone_01/screen-frame", "image/jpeg"),
        ("POST", "/api/slots/phone_01/screen-frame", "image/jpeg"),
        ("POST", "/api/slots/phone_01/screen-frame", "image/jpeg"),
        ("POST", "/api/slots/phone_01/screen-frame", "image/jpeg"),
        ("PATCH", "/api/slots/phone_01", "application/json"),
    ]
    assert pushed_frames[2] == moved.content
    assert pushed_frames[4] == tapped.content


@pytest.mark.asyncio
async def test_mock_slot_backend_serializes_concurrent_mount_unmount_and_touch(monkeypatch):
    render_started = asyncio.Event()
    release_render = asyncio.Event()
    stage_events = []
    real_render = backends.ClothSession.render_jpeg

    def gated_render(self):
        return real_render(self)

    async def slow_to_thread(fn, *args, **kwargs):
        if getattr(fn, "__self__", None) is not None and not render_started.is_set():
            render_started.set()
            await release_render.wait()
        return fn(*args, **kwargs)

    def stage(request):
        if request.url.path.endswith("/screen-frame"):
            stage_events.append("frame")
        else:
            stage_events.append(json.loads(request.content)["adapter_type"])
        return httpx.Response(200, json={"status": "ok"})

    monkeypatch.setattr(backends.ClothSession, "render_jpeg", gated_render)
    monkeypatch.setattr(backends.asyncio, "to_thread", slow_to_thread)

    cfg = load_config(virtual_stage_url="http://stage.test:8770")
    async with provider(cfg, register=False, transport=httpx.MockTransport(stage)) as client:
        mount_task = asyncio.create_task(
            client.post(f"{PHONE}/mount", json={"cloth_id": "demo_social"})
        )
        await asyncio.wait_for(render_started.wait(), timeout=5)

        # While render_jpeg is in flight, mounted state must not be torn
        assert not (await client.get(SLOTS)).json()[0]["mounted"]
        assert (await client.get(f"{PHONE}/screen.jpg")).status_code == 404

        unmount_task = asyncio.create_task(client.post(f"{PHONE}/unmount"))
        await asyncio.sleep(0)
        assert not unmount_task.done()

        release_render.set()
        assert (await mount_task).status_code == 200
        assert (await unmount_task).status_code == 200
        assert not (await client.get(SLOTS)).json()[0]["mounted"]
        assert (await client.get(f"{PHONE}/screen.jpg")).status_code == 404
        assert stage_events == ["magic_cloth", "frame", "web_mock"]

    # Concurrent inject_touch + unmount must not leave stale frames behind
    backend = MockSlotBackend(load_catalog())
    await backend.mount("phone_01", MountRequest(cloth_id="demo_social"))
    assert (await backend.inject_touch("phone_01", "down", 540, 1600)) is None

    touch_started = asyncio.Event()
    release_touch = asyncio.Event()

    async def slow_touch_to_thread(fn, *args, **kwargs):
        touch_started.set()
        await release_touch.wait()
        return fn(*args, **kwargs)

    monkeypatch.setattr(backends.asyncio, "to_thread", slow_touch_to_thread)
    touch_task = asyncio.create_task(backend.inject_touch("phone_01", "move", 540, 900))
    await asyncio.wait_for(touch_started.wait(), timeout=5)
    unmount_touch_task = asyncio.create_task(backend.unmount("phone_01"))
    await asyncio.sleep(0)
    assert not unmount_touch_task.done()
    release_touch.set()
    assert (await touch_task) is not None
    await unmount_touch_task
    assert backend.get_screen_jpeg("phone_01") is None
    assert "phone_01" not in backend.mounted


@pytest.mark.asyncio
async def test_screen_and_touch_validate_slot_backend_and_strict_payload():
    strict_cfg = load_config(default_backend=None)
    async with provider(strict_cfg) as client:
        assert (await client.get(f"{SLOTS}/unknown/screen.jpg")).status_code == 404
        unknown_touch = await client.post(
            f"{SLOTS}/unknown/touch",
            json={"action": "down", "u": 10, "v": 20},
        )
        assert unknown_touch.status_code == 404
        assert "Unknown slot" in unknown_touch.json()["detail"]

    async with provider(mixed_config()) as client:
        adb_screen = await client.get(f"{PHONE}/screen.jpg")
        assert adb_screen.status_code == 422
        assert "adb" in adb_screen.json()["detail"]

        adb_touch = await client.post(
            f"{PHONE}/touch",
            json={"action": "down", "u": 10, "v": 20},
        )
        assert adb_touch.status_code == 422
        assert "adb" in adb_touch.json()["detail"]

        assert (
            await client.post(f"{SLOTS}/phone_02/mount", json={"cloth_id": "demo_social"})
        ).status_code == 200
        for bad_payload in [
            {"action": "down", "u": 10, "v": 20, "extra": 1},
            {"action": "down", "u": True, "v": 20},
            {"action": "down", "u": 10.5, "v": 20},
            {"action": "tap", "u": 10, "v": 20},
        ]:
            resp = await client.post(f"{SLOTS}/phone_02/touch", json=bad_payload)
            assert resp.status_code == 422

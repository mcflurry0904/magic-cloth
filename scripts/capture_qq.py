"""Headless release smoke test. Run with the pipeline venv on Windows."""

import argparse
import json
import re
import subprocess
import time
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RUN = ROOT / "workspace/runs/qq"
APK = ROOT / "workspace/builds/magic-cloth-x86_64.apk"
PKG = "com.magiccloth.host"
SERIAL = "emulator-5556"
ROUTES = ("messages", "add_friend", "search", "chat", "contacts")


def execute(*args, timeout=60, check=True):
    for attempt in range(3):
        try:
            return subprocess.run(
                args,
                capture_output=True,
                check=check,
                timeout=timeout,
                creationflags=subprocess.CREATE_NO_WINDOW,
            ).stdout
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as exc:
            error = (exc.stderr or b"").decode("utf-8", "replace")
            print("Command failed", args[:4], error[:300], flush=True)
            if args[0] != "adb" or "input" in args or "emu" in args or attempt == 2:
                raise
            time.sleep(2)


def adb(*args, **kwargs):
    return (
        execute("adb", "-s", SERIAL, *args, **kwargs).decode("utf-8", "replace").strip()
    )


def emulators():
    tasks = execute("tasklist", "/FO", "CSV", "/NH").decode("utf-8", "replace")
    return re.findall(
        r'^"(?:qemu-system[^"]*|emulator)\.exe","(\d+)"',
        tasks,
        re.IGNORECASE | re.MULTILINE,
    )


def launch(route):
    adb("shell", "am", "force-stop", PKG)
    uri = f"magiccloth://open/qq?seed=42&route={route}&chrome=0"
    result = adb("shell", f"am start -W -a android.intent.action.VIEW -d '{uri}' {PKG}")
    if "Status: ok" not in result or "LaunchState: COLD" not in result:
        raise RuntimeError(result)
    time.sleep(2.2)
    if not adb("shell", "pidof", PKG):
        raise RuntimeError(f"App exited at {route}")
    return result


def capture(target):
    raw = execute("adb", "-s", SERIAL, "exec-out", "screencap", "-p")
    with Image.open(BytesIO(raw)) as im:
        if im.size != (1080, 2400) or im.format != "PNG":
            raise ValueError(f"Invalid screenshot {im.size}")
        im.verify()
    target.write_bytes(raw)
    print(target.name, len(raw), flush=True)
    return sha256(raw).hexdigest()


def smoke():
    def tap(x, y):
        adb("shell", "input", "tap", str(x), str(y))
        time.sleep(0.55)

    out = RUN / "interactions"
    out.mkdir(exist_ok=True)
    launch("messages")
    tap(1010, 214)
    capture(out / "menu.png")
    tap(830, 690)
    tap(500, 380)
    adb("shell", "input", "text", "cloud")
    time.sleep(0.6)
    capture(out / "query.png")
    adb("shell", "input", "keyevent", "66")
    time.sleep(1.1)
    adb("shell", "input", "tap", "377", "381")
    time.sleep(0.1)
    capture(out / "loading.png")
    time.sleep(0.7)
    tap(940, 760)
    capture(out / "groups.png")
    launch("chat")
    tap(400, 2090)
    adb("shell", "input", "text", "hello")
    time.sleep(0.6)
    adb("shell", "input", "keyevent", "66")
    time.sleep(0.7)
    tap(120, 450)  # Dismiss the IME by tapping the message list.
    time.sleep(0.8)
    capture(out / "sent.png")
    tap(780, 2240)
    tap(323, 2276)
    capture(out / "drawer.png")
    tap(120, 1780)
    capture(out / "sticker.png")
    tap(54, 201)
    capture(out / "preview.png")
    tap(680, 2220)
    tap(205, 1660)
    capture(out / "expanded.png")


def main():
    global RUN
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--recheck",
        action="store_true",
        help="Preserve the PNGs already reviewed by the VLM",
    )
    if parser.parse_args().recheck:
        RUN = RUN / "recheck"
    if emulators():
        raise RuntimeError("AVD already in use")
    RUN.mkdir(parents=True, exist_ok=True)
    shots = RUN / "screenshots"
    shots.mkdir(exist_ok=True)
    summary = {"apk": sha256(APK.read_bytes()).hexdigest(), "starts": {}, "hashes": {}}
    existing_adb = b'"adb.exe"' in execute("tasklist", "/FO", "CSV", "/NH").lower()
    emulator = None
    with (RUN / "emulator.log").open("wb") as log:
        try:
            execute("adb", "start-server")
            started = time.monotonic()
            emulator = subprocess.Popen(
                [
                    "emulator",
                    "-avd",
                    "magic_cloth_api35",
                    "-port",
                    "5556",
                    "-no-window",
                    "-no-audio",
                    "-no-boot-anim",
                    "-no-snapshot",
                    "-gpu",
                    "swiftshader_indirect",
                ],
                stdout=log,
                stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
            while adb("shell", "getprop", "sys.boot_completed", check=False) != "1":
                if emulator.poll() is not None or time.monotonic() - started > 180:
                    raise RuntimeError("AVD boot failure")
                time.sleep(1)
            summary["boot_seconds"] = round(time.monotonic() - started, 2)
            adb("shell", "input", "keyevent", "82")
            installed = adb("install", "-r", str(APK), timeout=120)
            print("boot", summary["boot_seconds"], installed, flush=True)
            if "Success" not in installed:
                raise RuntimeError(installed)
            adb("logcat", "-c")
            try:
                for route in ROUTES:
                    summary["starts"][route] = launch(route)
                    summary["hashes"][route] = capture(shots / f"{route}.png")
                smoke()
            finally:
                logs = adb("logcat", "-d")
                (RUN / "logcat.txt").write_text(logs, encoding="utf-8")
            summary["errors"] = {
                term: len(re.findall(term, logs, re.IGNORECASE))
                for term in (
                    "FATAL EXCEPTION",
                    "Fatal signal",
                    "RedBox",
                    "VoidNetworkBlockedError",
                    "ANR in com.magiccloth.host",
                    "E ReactNativeJS:",
                )
            }
            print(summary["errors"], flush=True)
            if any(summary["errors"].values()):
                raise RuntimeError("Inspect logcat")
        finally:
            if emulator is not None:
                try:
                    adb("emu", "kill", check=False, timeout=8)
                    emulator.wait(timeout=18)
                except subprocess.TimeoutExpired:
                    execute(
                        "taskkill", "/F", "/T", "/PID", str(emulator.pid), check=False
                    )
                    emulator.wait(timeout=10)
            if not existing_adb:
                execute("adb", "kill-server", check=False)
            # The Windows SDK spawns a separate emulator.exe -kill <pid>
            # -sleep 20 watchdog. It finishes after the main process exits.
            until = time.monotonic() + 35
            while emulators() and time.monotonic() < until:
                time.sleep(1)
            summary["remaining"] = emulators()
            (RUN / "capture.json").write_text(
                json.dumps(summary, indent=2), encoding="utf-8"
            )
            print("remaining emulator processes", summary["remaining"])
            if summary["remaining"]:
                raise RuntimeError("AVD did not shut down")


if __name__ == "__main__":
    main()

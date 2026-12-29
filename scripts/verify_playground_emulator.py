"""Offline, black-box API 35 acceptance for the Playground release.

Run with pipeline/.venv/Scripts/python.exe from the repository. The AVD must
be stopped. Each --round is an independent boot, install and capture session.
"""

import argparse
import ctypes as ct
import json
import re
import subprocess
import time
from contextlib import contextmanager
from ctypes import wintypes as win
from hashlib import sha256
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "workspace/runs/playground"
APK = ROOT / "workspace/builds/magic-cloth-x86_64.apk"
PKG = "com.magiccloth.host"
SERIAL = "emulator-5556"
AVD = "magic_cloth_api35"
ROUTES = ("hub", "canvas", "pads", "whack", "cards", "grid2048", "fidget", "bloom")
FLAGS = getattr(subprocess, "CREATE_NO_WINDOW", 0)
BODY = (38, 375, 1042, 2090)


def run(*args, timeout=120, check=True):
    result = subprocess.run(
        args, capture_output=True, check=False, timeout=timeout, creationflags=FLAGS
    )
    if check and result.returncode:
        reason = (result.stderr or result.stdout).decode("utf-8", "replace")
        raise RuntimeError(f"{args[:5]}: {reason[:750]}")
    return result.stdout


def adb(*args, **kwargs):
    try:
        data = run("adb", "-s", SERIAL, *args, **kwargs)
    except RuntimeError as exc:
        # Only retry a failure to reach the host daemon, never replay a delivered gesture.
        if "cannot connect to daemon" not in str(exc):
            raise
        run("adb", "start-server")
        run("adb", "-s", SERIAL, "wait-for-device", timeout=45)
        data = run("adb", "-s", SERIAL, *args, **kwargs)
    return data.decode("utf-8", "replace").strip()


class ProcessEntry(ct.Structure):
    """Windows PROCESSENTRY32W. No process handles or command lines required."""

    _fields_ = [
        ("size", win.DWORD),
        ("usage", win.DWORD),
        ("pid", win.DWORD),
        ("heap", ct.c_size_t),
        ("module", win.DWORD),
        ("threads", win.DWORD),
        ("parent", win.DWORD),
        ("priority", win.LONG),
        ("flags", win.DWORD),
        ("name", win.WCHAR * win.MAX_PATH),
    ]


def pids(pattern):
    # Starting a shell just to count processes can stall as the AVD shuts down.
    kernel = ct.WinDLL("kernel32", use_last_error=True)
    create = kernel.CreateToolhelp32Snapshot
    create.argtypes = (win.DWORD, win.DWORD)
    create.restype = win.HANDLE
    first, advance = kernel.Process32FirstW, kernel.Process32NextW
    for step in (first, advance):
        step.argtypes = (win.HANDLE, ct.POINTER(ProcessEntry))
        step.restype = win.BOOL
    kernel.CloseHandle.argtypes = (win.HANDLE,)
    snapshot = create(2, 0)  # TH32CS_SNAPPROCESS
    if snapshot == win.HANDLE(-1).value:
        raise ct.WinError(ct.get_last_error())
    try:
        result = []
        entry = ProcessEntry()
        entry.size = ct.sizeof(entry)
        if not first(snapshot, ct.byref(entry)):
            raise ct.WinError(ct.get_last_error())
        while True:
            if re.fullmatch(pattern, entry.name, re.IGNORECASE):
                result.append(entry.pid)
            if not advance(snapshot, ct.byref(entry)):
                if ct.get_last_error() != 18:  # ERROR_NO_MORE_FILES
                    raise ct.WinError(ct.get_last_error())
                return result
    finally:
        kernel.CloseHandle(snapshot)


def emulators():
    return pids(r"(?:qemu-system.*|emulator)\.exe")


def shutdown(process):
    if process is None:
        return
    try:
        adb("emu", "kill", check=False, timeout=8)
        process.wait(timeout=20)
    except (OSError, subprocess.SubprocessError):
        if process.poll() is None:
            run("taskkill", "/F", "/T", "/PID", str(process.pid), check=False)
            process.wait(timeout=15)
    # The SDK leaves a short-lived emulator.exe watchdog after a normal exit.
    until = time.monotonic() + 40
    while emulators() and time.monotonic() < until:
        time.sleep(1)


@contextmanager
def device(folder, summary):
    if emulators():
        raise RuntimeError("An emulator is already in use")
    had_server = bool(pids(r"adb\.exe"))
    process = None
    with (folder / "emulator.log").open("wb") as log:
        try:
            run("adb", "start-server")
            started = time.monotonic()
            process = subprocess.Popen(
                [
                    "emulator",
                    "-avd",
                    AVD,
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
                creationflags=FLAGS,
            )
            while adb("shell", "getprop", "sys.boot_completed", check=False) != "1":
                if process.poll() is not None or time.monotonic() - started > 240:
                    raise RuntimeError("Emulator failed to boot")
                time.sleep(1)
            summary["boot_seconds"] = round(time.monotonic() - started, 2)
            summary["device"] = {
                "avd": AVD,
                "api": adb("shell", "getprop", "ro.build.version.sdk"),
                "abi": adb("shell", "getprop", "ro.product.cpu.abi"),
                "display": adb("shell", "wm size"),
            }
            if summary["device"]["api"] != "35" or summary["device"]["abi"] != "x86_64":
                raise RuntimeError(f"Unexpected AVD configuration: {summary['device']}")
            adb("shell", "input keyevent 82")
            # sys.boot_completed can precede a responsive Pixel Launcher by seconds.
            time.sleep(10)
            installed = adb("install", "-r", str(APK), timeout=160)
            print("boot", summary["boot_seconds"], installed, flush=True)
            if "Success" not in installed:
                raise RuntimeError(installed)
            # Give the system status bar a moment to finish the cold boot.
            time.sleep(2)
            adb("logcat", "-c")
            chunks = []

            def collect():
                # Drain each route before its messages age out of the ring buffer.
                chunks.append(adb("logcat", "-d", timeout=90))
                adb("logcat", "-c")

            try:
                yield collect
            finally:
                chunks.append(adb("logcat", "-d", timeout=90))
                logs = "\n".join(chunks)
                (folder / "logcat.txt").write_text(logs, encoding="utf-8")
                summary["errors"] = {
                    pat: len(re.findall(pat, logs, re.IGNORECASE))
                    for pat in (
                        "FATAL EXCEPTION",
                        "Fatal signal",
                        "RedBox",
                        "VoidNetworkBlockedError",
                        "ANR in com.magiccloth.host",
                        "E ReactNativeJS:",
                    )
                }
                print("logcat", summary["errors"], flush=True)
                if not logs or any(summary["errors"].values()):
                    raise RuntimeError("Inspect logcat")
        finally:
            try:
                shutdown(process)
            finally:
                try:
                    if not had_server:
                        run("adb", "kill-server", check=False)
                finally:
                    summary["remaining"] = emulators()
                    (folder / "capture.json").write_text(
                        json.dumps(summary, indent=2), encoding="utf-8"
                    )
                print("remaining emulator processes", summary["remaining"], flush=True)
                if summary["remaining"]:
                    raise RuntimeError("Emulator cleanup failed")


def launch(route, extra=""):
    adb("shell", "am", "force-stop", PKG)
    uri = f"magiccloth://open/playground?seed=42&route={route}&chrome=0{extra}"
    result = adb("shell", f"am start -W -a android.intent.action.VIEW -d '{uri}' {PKG}")
    if (
        "Status: ok" not in result
        or "LaunchState: COLD" not in result
        or f"Activity: {PKG}/" not in result
    ):
        raise RuntimeError(result)
    time.sleep(2.5)
    for _ in range(5):
        windows = adb("shell", "dumpsys window displays")
        focus = next((s for s in windows.splitlines() if "mCurrentFocus=" in s), "")
        if f"{PKG}/" in focus:
            break
        if (
            "Application Not Responding: com.google.android.apps.nexuslauncher}"
            in focus
        ):
            # Wait for the stock launcher's startup, only on this fixed API 35 screen.
            print("Waiting for Pixel Launcher", flush=True)
            tap(310, 1365)
        time.sleep(1)
    else:
        raise RuntimeError(f"Cannot direct touches to {PKG}: {focus}")
    if not adb("shell", "pidof", PKG):
        raise RuntimeError(f"App exited on {route}")
    return result


def shot(folder, name):
    raw = run("adb", "-s", SERIAL, "exec-out", "screencap", "-p")
    with Image.open(BytesIO(raw)) as im:
        if im.size != (1080, 2400) or im.format != "PNG":
            raise ValueError(f"Invalid screenshot {im.size}")
        pixels = np.asarray(im.convert("RGB"), dtype=np.int16)
        (folder / "screens" / f"{name}.png").write_bytes(raw)
        im.resize((540, 1200), Image.Resampling.LANCZOS).save(
            folder / "preview" / f"{name}.png"
        )
    return pixels


def crop(frame, rect):
    x, y, right, bottom = rect
    return frame[y:bottom, x:right]


def delta(before, after, rect=BODY):
    diff = np.abs(crop(before, rect) - crop(after, rect)).max(axis=2)
    return round(float((diff >= 32).mean() * 100), 3)


def mask(frame, color, rect=BODY):
    rgb = np.array(list(bytes.fromhex(color)), dtype=np.int16)
    return (np.abs(crop(frame, rect) - rgb) <= 12).all(axis=2)


def count(frame, color, rect=BODY):
    return int(mask(frame, color, rect).sum())


def tap(x, y):
    adb("shell", f"input tap {x} {y}")


def swipe(x1, y1, x2, y2, ms=280):
    adb("shell", f"input swipe {x1} {y1} {x2} {y2} {ms}")


def interact(route, before, folder):
    if route == "hub":
        tap(710, 232)
    elif route == "canvas":
        swipe(304, 788, 304, 788, 930)
        # A single continuous arc. The OS supplies all movement and timing events.
        arc = [
            (135, 1340),
            (163, 1200),
            (230, 1100),
            (320, 1040),
            (420, 1030),
            (550, 1070),
            (650, 1160),
            (690, 1280),
            (680, 1400),
            (600, 1490),
            (480, 1540),
            (360, 1545),
        ]
        try:
            adb(
                "shell",
                " && ".join(
                    f"input motionevent {'MOVE' if i else 'DOWN'} {x} {y}"
                    for i, (x, y) in enumerate(arc)
                ),
            )
        finally:
            adb("shell", "input motionevent UP 270 1500")
        swipe(190, 1620, 860, 780, 290)
        tap(533, 492)
        swipe(400, 1710, 934, 1030, 510)
    elif route == "pads":
        for y in (760, 970, 1190):
            swipe(155, y, 925, y, 360)
        tap(545, 1600)
    elif route == "whack":
        # Aim at the actual gold token rather than a hidden board coordinate.
        y, x = np.where(mask(before, "FFD33F", (50, 810, 1030, 1900)))
        if len(x) < 1500:
            raise ValueError("Gold token missing")
        tap(int(x.mean() + 50), int(y.mean() + 810))
    elif route == "cards":
        swipe(505, 1030, 625, 1040, 400)
        time.sleep(0.8)
        rebound = shot(folder, "cards-rebound")
        if delta(before, rebound, (150, 560, 910, 1720)) > 1:
            raise ValueError("A short pull failed to return")
        try:
            adb(
                "shell",
                "input motionevent DOWN 320 1160 && input motionevent MOVE 450 1130"
                " && input motionevent MOVE 570 1100 && input motionevent MOVE 570 1100",
            )
            time.sleep(0.3)
            stamp = shot(folder, "cards-stamp")
            if count(stamp, "52DBAF", (240, 630, 1070, 1120)) < 40000:
                raise ValueError("Held card did not show the mint LIKE stamp")
        finally:
            adb("shell", "input motionevent UP 325 1160")
        time.sleep(0.7)
        swipe(300, 1160, 900, 1060, 180)
    elif route == "grid2048":
        for dx, dy in [(-320, 0), (0, -320), (320, 0), (0, 320), (-320, 0), (0, -320)]:
            swipe(540, 1140, 540 + dx, 1140 + dy, 190)
            time.sleep(0.19)
    elif route == "fidget":
        tap(540, 1270)
        tap(880, 1270)
        swipe(650, 1645, 955, 1645, 360)
        swipe(265, 1610, 466, 1770, 430)
        tap(790, 1970)
    elif route == "bloom":
        tap(535, 490)
        tap(661, 2025)
        swipe(200, 1020, 895, 1330, 620)
        tap(710, 902)
    time.sleep(1.25 if route == "bloom" else 0.94)


def proof(route, a, b):
    # Reject false positives from status, gesture telemetry, particles or a clock alone.
    pct = delta(a, b)
    if route == "hub":
        signal = count(b, "DBF95F") - count(a, "DBF95F")
        rule, threshold = "pool yellow acquired", 50000
    elif route == "canvas":
        area = (135, 620, 475, 960)
        signal = count(a, "22222F", area) - count(b, "22222F", area)
        rule, threshold = "ink at hold", 22000
    elif route == "pads":
        area = (70, 655, 1010, 1320)
        signal = delta(a, b, area)
        rule, threshold = "top keys changed %", 22
    elif route == "whack":
        area = (50, 810, 1030, 1900)
        signal = count(a, "FFD33F", area) - count(b, "FFD33F", area)
        rule, threshold = "gold removed + score change", 5000
        if delta(a, b, (65, 380, 710, 610)) < 0.6:
            signal = 0
    elif route == "cards":
        signal = count(b, "FFD33F") - count(a, "FFD33F")
        rule, threshold = "second poster yellow acquired", 100000
    elif route == "grid2048":
        signal = count(b, "C2A2FF", (295, 615, 550, 935))
        rule, threshold = "64 in row 1 column 2", 12000
    elif route == "fidget":
        area = (700, 1110, 1030, 1460)
        signal = count(b, "C2A2FF", area) - count(a, "C2A2FF", area)
        rule, threshold = "reverse, gravity, dial, power and launch", 10000
        if any(
            delta(a, b, area) < minimum
            for area, minimum in (
                ((370, 1135, 700, 1440), 22),
                ((85, 1530, 480, 1960), 1),
                ((565, 1540, 1020, 1750), 4),
                ((163, 436, 257, 520), 1),
            )
        ):
            signal = 0
    else:
        signal = delta(a, b, (155, 760, 925, 1550))
        rule, threshold = "rosette changed %", 16
    return {
        "delta_pct": pct,
        "signal": rule,
        "observed": signal,
        "threshold": threshold,
        "pass": pct >= 2 and signal >= threshold,
    }


def follow_up(route, after, folder):
    if route == "grid2048":
        board = (64, 710, 1016, 1670)
        tap(295, 2040)
        time.sleep(0.96)
        undone = shot(folder, "grid2048-undo")
        swipe(540, 1140, 540, 820, 190)
        time.sleep(1.15)
        replayed = shot(folder, "grid2048-repeat")
        return delta(after, undone, board) > 10 and delta(after, replayed, board) < 0.25
    if route == "whack":
        tap(980, 233)
        time.sleep(1.0)
        adb("shell", "input tap 852 1780 && input tap 852 1780")
        time.sleep(0.94)
        charged = shot(folder, "whack-double")
        # The score and record must both differ from the single +30 hit.
        return (
            delta(after, charged, (90, 530, 370, 630)) > 2
            and delta(after, charged, (480, 550, 675, 630)) > 1
            and count(charged, "C2A2FF", (730, 1660, 975, 1890)) < 1500
        )
    if route == "canvas":
        tap(215, 2060)
        time.sleep(1.1)
        undone = shot(folder, "canvas-undo")
        return (
            delta(after, undone, (390, 1030, 980, 1800)) > 1
            and delta(after, undone, (155, 640, 420, 930)) < 0.5
        )
    if route == "pads":
        tap(915, 2060)
        time.sleep(0.72)
        tap(155, 790)
        time.sleep(1.1)
        bubble = shot(folder, "pads-bubble")
        return count(bubble, "161622", (77, 700, 230, 875)) > 9500
    return True


def review_checks(route, before, after, folder):
    """Exercise the interruption paths that a single before/after pair misses."""
    if route == "cards":
        # One swipe already dealt the second poster. Five more votes must wrap
        # exactly once, with visible changes to all three counters.
        adb(
            "shell",
            " && ".join(f"input tap {x} 2040" for x in (195, 540, 880, 195, 540)),
        )
        time.sleep(1)
        wrap = shot(folder, "cards-wrap")
        counters = [(x - 40, 2040, x + 40, 2095) for x in (195, 540, 880)]
        return {
            "six_votes": delta(before, wrap, (150, 560, 910, 1720)) < 0.25
            and all(delta(after, wrap, rect) > 1 for rect in counters)
        }
    if route == "fidget":
        # The model caps a shot at 9 simulation seconds. Wait for a stationary
        # frame before reversing the launcher back to the original left port.
        time.sleep(9)
        rest = shot(folder, "fidget-rest")
        table = (65, 536, 1009, 1075)
        for _ in range(10):
            time.sleep(0.5)
            still = shot(folder, "fidget-still")
            if delta(rest, still, table) == 0:
                break
            rest = still
        else:
            return {"redock": False}
        tap(880, 1270)
        time.sleep(1)
        dock = shot(folder, "fidget-dock")
        port = (105, 999, 191, 1078)
        serial = (163, 436, 257, 520)
        return {
            "redock": count(dock, "FFD33F", port) > 2000
            and delta(rest, dock, table) > 0.5
            and delta(after, dock, serial) == 0
            and delta(before, dock, serial) > 1
        }
    if route == "whack":
        tap(980, 233)
        time.sleep(0.75)
        tap(847, 233)
        time.sleep(0.45)
        # Hold across the first wave change. Losing UP when the gold gem
        # disappears would leave READY on screen and delay the fourth-step card.
        swipe(853, 1225, 853, 1225, 500)
        time.sleep(0.75)
        held = shot(folder, "whack-hold")
        registered = count(held, "FFD33F", (154, 262, 445, 326)) > 1500
        for x in (530, 650, 480):
            tap(x, 2010)
            time.sleep(0.2)
        time.sleep(0.7)
        frozen = shot(folder, "whack-paused")
        card = (200, 860, 880, 1550)
        if count(frozen, "FFFFFF", card) < 90000:
            return {"hold": registered, "pause_resume": False, "rematch": False}
        time.sleep(2.4)
        covered = shot(folder, "whack-covered")
        tap(906, 910)
        time.sleep(0.7)
        closed = shot(folder, "whack-closed")
        time.sleep(2.2)
        resumed = shot(folder, "whack-resumed")
        clock = (810, 500, 965, 607)
        paused = (
            count(covered, "FFFFFF", card) - count(closed, "FFFFFF", card) > 90000
            and delta(frozen, covered, clock) == 0
            and delta(closed, resumed, clock) > 1
        )
        tap(847, 233)
        time.sleep(27)
        # Locate the actual rematch button by its mint fill.
        for _ in range(10):
            end = shot(folder, "whack-timeout")
            ys, xs = np.where(mask(end, "52DBAF", (250, 1350, 830, 1760)))
            if len(xs) > 40000:
                break
            time.sleep(1)
        else:
            return {"hold": registered, "pause_resume": paused, "rematch": False}
        tap(int(xs.mean()) + 250, int(ys.mean()) + 1350)
        time.sleep(1)
        new = shot(folder, "whack-rematch")
        field = (50, 810, 1030, 1900)
        return {
            "hold": registered,
            "pause_resume": paused,
            "rematch": delta(before, new, field) > 5
            and count(new, "FFD33F", field) > 5000
            and delta(before, new, clock) == 0,
        }
    return {}


def check_chaos(folder):
    launch("pads", "&theme=plum&chaos=1")
    for i in range(4):
        tap(150 + i * 190, 960)
        time.sleep(0.18)
    time.sleep(0.85)
    popup = shot(folder, "chaos")
    tap(906, 910)
    time.sleep(0.72)
    closed = shot(folder, "dismissed")
    white = (200, 860, 880, 1550)
    return (
        count(popup, "FFFFFF", white) - count(closed, "FFFFFF", white) > 90000
        and count(closed, "FBE2EE", (0, 200, 1080, 345)) > 10000
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--round",
        default="final",
        choices=["first", "second", "final", "replay", "review"],
    )
    folder = EVIDENCE / parser.parse_args().round
    for name in ("screens", "preview"):
        (folder / name).mkdir(parents=True, exist_ok=True)
    summary = {
        "sha256": sha256(APK.read_bytes()).hexdigest(),
        "starts": {},
        "routes": {},
        "resets": {},
        "additional": {},
        "failures": [],
    }
    failures = summary["failures"]
    with device(folder, summary) as collect:
        for route in ROUTES:
            print("opening", route, flush=True)
            summary["starts"][route] = launch(route)
            before = shot(folder, route)
            try:
                interact(route, before, folder)
            except ValueError as exc:
                print(route, exc, flush=True)
                failures.append(str(exc))
            after = shot(folder, route + "-after")
            result = proof(route, before, after)
            summary["routes"][route] = result
            print(route, result, flush=True)
            if not result["pass"]:
                failures.append(route)
            if not adb("shell", "pidof", PKG):
                raise RuntimeError("App exited during " + route)
            if route in ("grid2048", "whack", "pads", "canvas"):
                passed = follow_up(route, after, folder)
                summary["additional"][route] = passed
                print("follow-up", route, passed, flush=True)
                if not passed:
                    failures.append(route + " follow-up")
            if folder.name == "review":
                checks = review_checks(route, before, after, folder)
                for name, passed in checks.items():
                    summary["additional"][name] = passed
                    print("review", name, passed, flush=True)
                    if not passed:
                        failures.append(name)
            if route != "hub":
                tap(980, 233)
                time.sleep(1.05)
                reset = shot(folder, route + "-reset")
                diff = delta(before, reset)
                summary["resets"][route] = diff
                if diff > 0.25:
                    failures.append(route + " reset")
            else:
                tap(256, 1060)
                time.sleep(0.95)
                via_hub = shot(folder, "hub-entry")
                if count(via_hub, "102A49") < 200000:
                    failures.append("hub navigation")
            collect()
        summary["chaos"] = check_chaos(folder)
        if not summary["chaos"]:
            failures.append("chaos")
    if failures:
        raise RuntimeError(f"Failed checks: {failures}")
    print("Playground release verified", flush=True)


if __name__ == "__main__":
    main()

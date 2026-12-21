"""Stage 01: FFmpeg + NumPy frame-difference slicing, keyframe extraction, and red touch dot detection."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common.config import INBOX_DIR, RUNS_DIR  # noqa: E402
from common.models import KeyframeItem, SliceManifest, TouchPoint, TransitionClip  # noqa: E402

ANALYSIS_W = 270
ANALYSIS_H = 600


def probe_video_metadata(video_path: Path) -> tuple[int, int, float, float]:
    """Return (width, height, fps, duration_sec) using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,r_frame_rate,duration",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    info = json.loads(res.stdout)
    stream = info["streams"][0]
    width = int(stream["width"])
    height = int(stream["height"])
    num, den = stream["r_frame_rate"].split("/")
    fps = float(num) / float(den)
    duration = float(stream.get("duration") or info.get("format", {}).get("duration") or 0.0)
    return width, height, fps, duration


def decode_analysis_frames(
    video_path: Path, target_w: int = ANALYSIS_W, target_h: int = ANALYSIS_H, rate: float = 10
) -> list[np.ndarray]:
    """Decode video frames via ffmpeg into compact RGB numpy arrays."""
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(video_path),
        "-vf",
        f"fps={rate},scale={target_w}:{target_h}",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-",
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=None)
    assert proc.stdout is not None
    frame_bytes = target_w * target_h * 3
    frames: list[np.ndarray] = []
    try:
        while True:
            chunk = proc.stdout.read(frame_bytes)
            if len(chunk) < frame_bytes:
                break
            arr = np.frombuffer(chunk, dtype=np.uint8).reshape((target_h, target_w, 3))
            frames.append(arr)
        if proc.wait():
            raise RuntimeError("ffmpeg analysis failed")
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
    return frames


def detect_transient_red_touch(
    curr: np.ndarray,
    prev_baseline: np.ndarray,
    full_w: int,
    full_h: int,
) -> tuple[int, int, float] | None:
    """Detect a transient translucent red touch dot by redness + positive temporal red delta."""
    r = curr[:, :, 0].astype(np.int16)
    g = curr[:, :, 1].astype(np.int16)
    b = curr[:, :, 2].astype(np.int16)
    prev_r = prev_baseline[:, :, 0].astype(np.int16)
    prev_g = prev_baseline[:, :, 1].astype(np.int16)

    red_dominant = (r > 190) & ((r - g) > 75) & ((r - b) > 75)
    transient = ((r - prev_r) > 25) | ((prev_g - g) > 45)
    mask = red_dominant & transient

    mask[: round(len(mask) * 0.06)] = False  # pulsing recording indicator
    mask[round(len(mask) * 0.98) :] = False
    pixel_count = int(mask.sum())
    if pixel_count < 35 or pixel_count > 4500:
        return None

    ys, xs = np.nonzero(mask)
    # Reject scattered artifacts: touch dots are compact circular clusters
    w, h = int(np.ptp(xs)) + 1, int(np.ptp(ys)) + 1
    if not (0.8 <= w / h <= 1.25 and 0.65 < pixel_count / (w * h) < 0.9 and w <= 38):
        return None

    cx = int(round(float(xs.mean()) * full_w / curr.shape[1]))
    cy = int(round(float(ys.mean()) * full_h / curr.shape[0]))
    conf = min(0.99, 0.7 + min(pixel_count, 400) / 1400.0)
    return cx, cy, round(conf, 3)


def structure_distance(a: np.ndarray, b: np.ndarray) -> float:
    # Exclude OS chrome. Retain changes confined to app bars and side rails.
    diff = np.abs(a.astype(np.int16) - b).mean(axis=2)
    h, w = diff.shape
    body = diff[int(0.06 * h) : int(0.97 * h)]
    bars = [body[: h // 7], body[-h // 7 :], body[:, : w // 6], body[:, -w // 6 :]]
    return float(max(body.mean(), 0.72 * max(area.mean() for area in bars)))


def system_candidate(frame: np.ndarray) -> bool:
    # Dimmed / blurred system sheets can resemble dark app pages. Keep for VLM confirmation.
    light = frame[::3, ::3].mean(axis=2)
    return bool(light.mean() < 155 and (light > 215).mean() < 0.14)


def segment_stable_keyframes(
    frames: list[np.ndarray],
    fps: float,
    diff_threshold: float = 2.5,
    min_stable_sec: float = 0.48,
    dedup_threshold: float = 5,
    max_keyframes: int = 12,
) -> list[tuple[int, float, float]]:
    if max_keyframes < 1:
        raise ValueError("max_keyframes must be positive")
    if not frames:
        return []
    thumbs = [frame[::3, ::3] for frame in frames]
    changes = [0.0] + [structure_distance(a, b) for a, b in zip(thumbs, thumbs[1:])]
    bounds = [0] + [i for i, d in enumerate(changes) if d > diff_threshold] + [len(frames)]
    segments = [
        (a, b) for a, b in zip(bounds, bounds[1:]) if b - a >= max(2, round(fps * min_stable_sec))
    ]
    # Very short closing system pull-downs still need confirmation, even when
    # the same sheet appeared at the beginning.
    end_sheet = system_candidate(frames[-1]) and not system_candidate(
        frames[max(0, len(frames) - int(fps) - 1)]
    )
    if end_sheet and (not segments or segments[-1][1] != len(frames)):
        segments.append((len(frames) - 2, len(frames)))
    if not segments:
        # Continuous motion: sample the quietest frame in each time window.
        for window in np.array_split(np.arange(len(frames)), min(max_keyframes, len(frames))):
            i = int(min(window, key=changes.__getitem__))
            segments.append((i, i + 1))

    # Prefer sustained states, then maximize distance to retained frames across the whole recording.
    candidates = {a + int((b - a - 1) * 0.4): (a, b) for a, b in segments}
    selected = []
    distances = dict.fromkeys(candidates, float("inf"))
    # Reserve time coverage for long recordings and keep the earliest clear
    # view of an app before transient state (edits, focus or overlays).
    priority = [i for i, (a, b) in candidates.items() if b - a >= fps * 1.3]
    if system_candidate(frames[0]) and end_sheet and max_keyframes > 2:
        priority.append(min(candidates))
    if end_sheet and max_keyframes > 1:
        priority.append(max(candidates))
    while candidates and len(selected) < max_keyframes:
        force = False
        if priority:
            idx = priority.pop(0)
            if idx not in candidates:
                continue
            force = end_sheet and idx in (min(candidates), max(candidates))
        else:
            idx = max(
                candidates,
                key=lambda i: distances[i] * min(1.0, (candidates[i][1] - candidates[i][0]) / fps),
            )
        if distances[idx] < dedup_threshold and not force:
            candidates.pop(idx)
            continue
        start, end = candidates.pop(idx)
        selected.append((idx, round(start / fps, 3), round((end - 1) / fps, 3)))
        for other in candidates:
            distances[other] = min(distances[other], structure_distance(thumbs[other], thumbs[idx]))
    return sorted(selected)


def extract_full_frame_png(
    video_path: Path, timestamp_sec: float, output_png: Path
) -> tuple[int, int]:
    output_png.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-ss",
        f"{timestamp_sec:.3f}",
        "-i",
        str(video_path),
        "-frames:v",
        "1",
        str(output_png),
    ]
    subprocess.run(cmd, check=True)
    with Image.open(output_png) as img:
        return img.width, img.height


def extract_transition_clip(
    video_path: Path, start_sec: float, end_sec: float, output_mp4: Path
) -> None:
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    duration = max(0.3, end_sec - start_sec)
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-ss",
        f"{max(0.0, start_sec):.3f}",
        "-t",
        f"{duration:.3f}",
        "-i",
        str(video_path),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "veryfast",
        str(output_mp4),
    ]
    subprocess.run(cmd, check=True)


def run_slice(
    video_path: Path, run_id: str, output_dir: Path | None = None, max_keyframes: int = 12
) -> SliceManifest:
    run_dir = output_dir or (RUNS_DIR / run_id)
    kf_dir = run_dir / "keyframes"
    tr_dir = run_dir / "transitions"
    run_dir.mkdir(parents=True, exist_ok=True)

    width, height, fps, duration = probe_video_metadata(video_path)
    rate = min(fps, 10.0)
    frames = decode_analysis_frames(video_path, rate=rate)

    # Detect transient red touch clusters (debounced by 0.8s)
    lookback = max(2, int(round(0.45 * rate)))
    raw_touches: list[TouchPoint] = []
    last_touch_t = -10.0
    for idx in range(lookback, len(frames)):
        t_sec = round(idx / rate, 3)
        if t_sec - last_touch_t < 0.8:
            continue
        hit = detect_transient_red_touch(frames[idx], frames[idx - lookback], width, height)
        if hit is not None:
            cx, cy, conf = hit
            # A newly visible red avatar persists after the touch would have vanished.
            future = frames[min(idx + lookback, len(frames) - 1)]
            x, y = int(cx * future.shape[1] / width), int(cy * future.shape[0] / height)
            r, g, b = map(int, future[y, x])
            if r > 190 and r - max(g, b) > 75:
                continue
            raw_touches.append(
                TouchPoint(
                    timestamp_sec=t_sec,
                    frame_index=round(t_sec * fps),
                    x=cx,
                    y=cy,
                    norm_x=round(cx / float(width), 4),
                    norm_y=round(cy / float(height), 4),
                    confidence=conf,
                )
            )
            last_touch_t = t_sec

    seg_picks = segment_stable_keyframes(frames, fps=rate, max_keyframes=max_keyframes)
    keyframes: list[KeyframeItem] = []
    for n, (f_idx, seg_s, seg_e) in enumerate(seg_picks, start=1):
        kf_id = f"kf_{n:02d}"
        ts = round(f_idx / rate, 3)
        png_path = kf_dir / f"{kf_id}.png"
        kw, kh = extract_full_frame_png(video_path, ts, png_path)
        keyframes.append(
            KeyframeItem(
                keyframe_id=kf_id,
                frame_index=round(ts * fps),
                system_candidate=system_candidate(frames[f_idx]),
                timestamp_sec=ts,
                image_path=str(png_path),
                width=kw,
                height=kh,
                segment_start_sec=seg_s,
                segment_end_sec=seg_e,
            )
        )

    transitions: list[TransitionClip] = []
    for i in range(len(keyframes) - 1):
        kf_a = keyframes[i]
        kf_b = keyframes[i + 1]
        clip_start = max(0.0, kf_a.segment_end_sec - 0.35)
        clip_end = min(duration, kf_b.segment_start_sec + 0.35)
        clip_id = f"tr_{i + 1:02d}"
        clip_path = tr_dir / f"{clip_id}.mp4"
        extract_transition_clip(video_path, clip_start, clip_end, clip_path)

        matched_touch = next(
            (
                tp
                for tp in raw_touches
                if (kf_a.segment_start_sec <= tp.timestamp_sec <= kf_b.segment_start_sec + 0.4)
            ),
            None,
        )
        transitions.append(
            TransitionClip(
                clip_id=clip_id,
                from_keyframe_id=kf_a.keyframe_id,
                to_keyframe_id=kf_b.keyframe_id,
                start_sec=round(clip_start, 3),
                end_sec=round(clip_end, 3),
                clip_path=str(clip_path),
                trigger_touch=matched_touch,
            )
        )

    manifest = SliceManifest(
        run_id=run_id,
        source_video=str(video_path),
        width=width,
        height=height,
        fps=round(fps, 3),
        duration_sec=round(duration, 3),
        keyframes=keyframes,
        touch_points=raw_touches,
        transitions=transitions,
    )
    manifest_path = run_dir / "slices_manifest.json"
    manifest_path.write_text(manifest.model_dump_json(indent=2), encoding="utf-8")
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Slice screen recording into keyframes, touches, and transitions."
    )
    parser.add_argument("--video", type=Path, default=INBOX_DIR / "sample.mp4")
    parser.add_argument("--run-id", type=str, default="demo_social")
    parser.add_argument("--max-keyframes", type=int, default=12)
    args = parser.parse_args()

    manifest = run_slice(args.video, run_id=args.run_id, max_keyframes=args.max_keyframes)
    print(
        f"Sliced {args.video.name} -> {len(manifest.keyframes)} keyframes, "
        f"{len(manifest.touch_points)} touch points, {len(manifest.transitions)} transition clips."
    )


if __name__ == "__main__":
    main()

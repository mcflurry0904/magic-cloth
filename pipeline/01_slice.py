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


def decode_analysis_frames(video_path: Path, target_w: int = ANALYSIS_W, target_h: int = ANALYSIS_H) -> list[np.ndarray]:
    """Decode video frames via ffmpeg into compact RGB numpy arrays."""
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(video_path),
        "-vf",
        f"scale={target_w}:{target_h}",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-",
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdout is not None
    frame_bytes = target_w * target_h * 3
    frames: list[np.ndarray] = []
    try:
        while True:
            chunk = proc.stdout.read(frame_bytes)
            if len(chunk) < frame_bytes:
                break
            arr = np.frombuffer(chunk, dtype=np.uint8).reshape((target_h, target_w, 3))
            frames.append(arr.copy())
        proc.wait()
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

    pixel_count = int(mask.sum())
    if pixel_count < 35 or pixel_count > 4500:
        return None

    ys, xs = np.nonzero(mask)
    # Reject scattered artifacts: touch dots are compact circular clusters
    if float(xs.std()) > 35.0 or float(ys.std()) > 35.0:
        return None

    cx = int(round(float(xs.mean()) * full_w / curr.shape[1]))
    cy = int(round(float(ys.mean()) * full_h / curr.shape[0]))
    conf = min(0.99, 0.7 + min(pixel_count, 400) / 1400.0)
    return cx, cy, round(conf, 3)


def segment_stable_keyframes(
    frames: list[np.ndarray],
    fps: float,
    diff_threshold: float = 2.0,
    min_stable_sec: float = 0.5,
    dedup_threshold: float = 4.5,
    max_keyframes: int = 6,
) -> list[tuple[int, float, float]]:
    """Return list of (frame_index, seg_start_sec, seg_end_sec) for visually distinct stable UI states."""
    if not frames:
        return []

    diffs = [0.0]
    for i in range(1, len(frames)):
        mad = float(np.abs(frames[i].astype(np.int16) - frames[i - 1].astype(np.int16)).mean())
        diffs.append(mad)

    min_len = max(2, int(round(min_stable_sec * fps)))
    segments: list[tuple[int, int]] = []
    start = 0
    for i in range(1, len(frames)):
        if diffs[i] > diff_threshold:
            if i - start >= min_len:
                segments.append((start, i - 1))
            start = i
    if len(frames) - start >= min_len:
        segments.append((start, len(frames) - 1))

    if not segments:
        segments = [(0, len(frames) - 1)]

    selected: list[tuple[int, float, float]] = []
    selected_thumbs: list[np.ndarray] = []

    for seg_start, seg_end in segments:
        # Pick frame 40% into the stable segment to avoid trailing touch dots at the end
        pick_idx = seg_start + max(0, int((seg_end - seg_start) * 0.4))
        thumb = frames[pick_idx][::4, ::4, :].astype(np.int16)
        is_dup = any(float(np.abs(thumb - prev).mean()) < dedup_threshold for prev in selected_thumbs)
        if not is_dup:
            selected.append((pick_idx, round(seg_start / fps, 3), round(seg_end / fps, 3)))
            selected_thumbs.append(thumb)
        if len(selected) >= max_keyframes:
            break

    return selected


def extract_full_frame_png(video_path: Path, timestamp_sec: float, output_png: Path) -> tuple[int, int]:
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


def extract_transition_clip(video_path: Path, start_sec: float, end_sec: float, output_mp4: Path) -> None:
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


def run_slice(video_path: Path, run_id: str, output_dir: Path | None = None) -> SliceManifest:
    run_dir = output_dir or (RUNS_DIR / run_id)
    kf_dir = run_dir / "keyframes"
    tr_dir = run_dir / "transitions"
    run_dir.mkdir(parents=True, exist_ok=True)

    width, height, fps, duration = probe_video_metadata(video_path)
    frames = decode_analysis_frames(video_path)

    # Detect transient red touch clusters (debounced by 0.8s)
    lookback = max(2, int(round(0.45 * fps)))
    raw_touches: list[TouchPoint] = []
    last_touch_t = -10.0
    for idx in range(lookback, len(frames)):
        t_sec = round(idx / fps, 3)
        if t_sec - last_touch_t < 0.8:
            continue
        hit = detect_transient_red_touch(frames[idx], frames[idx - lookback], width, height)
        if hit is not None:
            cx, cy, conf = hit
            raw_touches.append(
                TouchPoint(
                    timestamp_sec=t_sec,
                    frame_index=idx,
                    x=cx,
                    y=cy,
                    norm_x=round(cx / float(width), 4),
                    norm_y=round(cy / float(height), 4),
                    confidence=conf,
                )
            )
            last_touch_t = t_sec

    seg_picks = segment_stable_keyframes(frames, fps=fps)
    keyframes: list[KeyframeItem] = []
    for n, (f_idx, seg_s, seg_e) in enumerate(seg_picks, start=1):
        kf_id = f"kf_{n:02d}"
        ts = round(f_idx / fps, 3)
        png_path = kf_dir / f"{kf_id}.png"
        kw, kh = extract_full_frame_png(video_path, ts, png_path)
        keyframes.append(
            KeyframeItem(
                keyframe_id=kf_id,
                frame_index=f_idx,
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
    parser = argparse.ArgumentParser(description="Slice screen recording into keyframes, touches, and transitions.")
    parser.add_argument("--video", type=Path, default=INBOX_DIR / "sample.mp4")
    parser.add_argument("--run-id", type=str, default="demo_social")
    args = parser.parse_args()

    manifest = run_slice(args.video, run_id=args.run_id)
    print(
        f"Sliced {args.video.name} -> {len(manifest.keyframes)} keyframes, "
        f"{len(manifest.touch_points)} touch points, {len(manifest.transitions)} transition clips."
    )


if __name__ == "__main__":
    main()

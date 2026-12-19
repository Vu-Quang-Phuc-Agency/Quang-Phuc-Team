"""
Motion step clip: renders a short 9:16 tutorial clip for one keyframe step entirely in code
(no screen recording). Layout: step chip + title, live preview of the photo with the keyframes
applied, a CapCut-like scrolling timeline (waveform, beat dots, keyframe diamonds), guide text.

    python tools/lesson-builder/motion_step.py <spec.json> <out.mp4>

Spec (paths relative to the spec file):
{
  "step_number": 9,
  "title": "Ảnh 2 nảy zoom theo nhịp",
  "image": "../../../Source Edit/ảnh/ảnh 2.jpg",
  "music": "../../../Source Edit/nhạc/nhạc mẫu 1.mp3",
  "music_start": 1.2,            # music time shown at clip t=0
  "duration": 15,
  "compare_from": 12,            # optional: side-by-side "không key / có key" from this clip time
  "keys": {"prop": "zoom", "label": "Thu phóng", "unit": "%", "values": [105, 110],
           "from": 3.6, "to": 16.3},          # music time range; one key per beat, values cycle
  "menu": "Biến đổi → Nâng cao → Thu phóng",
  "rule": "Nhịp lẻ 105% · nhịp chẵn 110%",
  "captions": [[0, 2.5, "Chọn ảnh 2 → ..."], ...]   # clip-time ranges
}
Beats are detected from the music (onset energy + autocorrelation, numpy only).
Requires ffmpeg on PATH, numpy and Pillow.
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from annotate import BRAND, INK, WHITE, FONT_BOLD, FONT_REGULAR

W, H, FPS = 1080, 1920, 30
SR, HOP = 22050, 512
PX_PER_SEC = 300
MUTED = (120, 120, 132)
LINE = (44, 44, 52)
PANEL = (24, 24, 30)


def font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)


def decode(music: Path) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(music), "-ac", "1", "-ar", str(SR),
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768


def detect_beats(x: np.ndarray) -> np.ndarray:
    """Beat times in seconds. Picks the faster tempo when half-beats are as strong as beats."""
    n = len(x) // HOP
    energy = np.array([np.sum(x[i * HOP:(i + 1) * HOP] ** 2) for i in range(n)])
    loud = np.log(energy + 1e-9)
    flux = np.maximum(0, np.diff(loud, prepend=loud[0]))
    centred = flux - flux.mean()
    ac = np.correlate(centred, centred, "full")[n - 1:]
    rate = SR / HOP
    lags = np.arange(len(ac)) / rate
    period = lags[np.argmax(ac * ((lags > 0.3) & (lags < 1.0)))]

    def strength(p: float, offset: float) -> float:
        idx = (np.arange(offset, n / rate, p) * rate).astype(int)
        return float(flux[idx[idx < n]].mean())

    def best_offset(p: float) -> float:
        return max(np.arange(0, p, 1 / rate), key=lambda o: strength(p, o))

    off = best_offset(period)
    if strength(period, off + period / 2) > 0.6 * strength(period, off):
        period /= 2
        off = best_offset(period)
    return np.arange(off, n / rate, period)


def waveform(x: np.ndarray) -> np.ndarray:
    """RMS per 1/100 s, normalised to 0..1."""
    step = SR // 100
    rms = np.array([math.sqrt(float(np.mean(x[i:i + step] ** 2))) for i in range(0, len(x) - step, step)])
    return rms / (rms.max() or 1)


def value_at(keys: list[tuple[float, float]], t: float) -> float:
    """Linear interpolation between keyframes, held before the first and after the last."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * (t - t0) / (t1 - t0)
    return keys[-1][1]


def cover(photo: Image.Image, w: int, h: int, zoom: float) -> Image.Image:
    """Photo filling a w×h canvas (100% = cover fit), zoomed around the centre."""
    scale = max(w / photo.width, h / photo.height) * zoom / 100
    cw, ch = w / scale, h / scale
    left, top = (photo.width - cw) / 2, (photo.height - ch) / 2
    return photo.resize((w, h), Image.BILINEAR, box=(left, top, left + cw, top + ch))


def diamond(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill: tuple, outline: tuple | None = None) -> None:
    draw.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], fill=fill, outline=outline)


def chip(draw: ImageDraw.ImageDraw, x: float, y: float, text: str, f: ImageFont.FreeTypeFont,
         fill: tuple, color: tuple, anchor_center: bool = False) -> None:
    tw = draw.textlength(text, font=f)
    pad = 16
    if anchor_center:
        x -= (tw + pad * 2) / 2
    draw.rounded_rectangle([x, y, x + tw + pad * 2, y + f.size + 20], radius=(f.size + 20) // 2, fill=fill)
    draw.text((x + pad, y + 6), text, font=f, fill=color)


def render(spec_path: Path, out: Path) -> None:
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    base = spec_path.parent
    photo = Image.open((base / spec["image"]).resolve()).convert("RGB")
    music = (base / spec["music"]).resolve()
    x = decode(music)
    beats = detect_beats(x)
    wave = waveform(x)
    m0, dur = spec["music_start"], spec["duration"]
    k = spec["keys"]
    beat_keys = [b for b in beats if k["from"] <= b <= k["to"]]
    keys = [(float(b), float(k["values"][i % len(k["values"])])) for i, b in enumerate(beat_keys)]
    compare_from = spec.get("compare_from")

    f_chip, f_title = font(34), font(58)
    f_val, f_small, f_cap = font(40), font(28, bold=False), font(40)
    f_lbl = font(26)

    # preview geometry
    pw = 560
    ph = round(pw * 16 / 9)
    px0, py0 = (W - pw) // 2, 250
    tl_y = py0 + ph + 120  # timeline top

    enc = subprocess.Popen(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
         "-r", str(FPS), "-i", "-", "-ss", f"{m0}", "-t", f"{dur}", "-i", str(music),
         "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
         "-c:a", "aac", "-b:a", "160k", "-shortest", str(out)],
        stdin=subprocess.PIPE)

    for fi in range(int(dur * FPS)):
        t = fi / FPS
        mt = m0 + t  # music time
        val = value_at(keys, mt)
        img = Image.new("RGB", (W, H), INK)
        d = ImageDraw.Draw(img)

        # header
        chip(d, 48, 48, f"BƯỚC {spec['step_number']}", f_chip, BRAND, INK)
        d.text((48, 120), spec["title"], font=f_title, fill=WHITE)

        # preview (or side-by-side comparison)
        if compare_from is not None and t >= compare_from:
            half = 470
            hh = round(half * 16 / 9)
            hx0 = (W - (half * 2 + 40)) // 2
            hy0 = py0 + (ph - hh) // 2
            for i, (label, z) in enumerate((("Không key", 100.0), ("Có key", val))):
                xx = hx0 + i * (half + 40)
                img.paste(cover(photo, half, hh, z), (xx, hy0))
                d.rectangle([xx - 3, hy0 - 3, xx + half + 2, hy0 + hh + 2], outline=BRAND if i else LINE, width=4)
                chip(d, xx + 16, hy0 + 16, label, f_lbl, BRAND if i else LINE, INK if i else WHITE)
        else:
            img.paste(cover(photo, pw, ph, val), (px0, py0))
            d.rectangle([px0 - 3, py0 - 3, px0 + pw + 2, py0 + ph + 2], outline=LINE, width=4)

        # live value chip
        chip(d, W / 2, py0 + ph + 34, f"{k['label']}  {val:.0f}{k['unit']}", f_val, PANEL, WHITE, anchor_center=True)

        # timeline: playhead fixed at centre, content scrolls
        def tx(time: float) -> float:
            return W / 2 + (time - mt) * PX_PER_SEC

        d.rectangle([0, tl_y, W, tl_y + 230], fill=PANEL)
        # time ruler
        for s in range(int(mt - 3), int(mt + 4)):
            if s < 0:
                continue
            xs = tx(s)
            d.text((xs - 30, tl_y + 8), f"00:{s:02d}", font=f_small, fill=MUTED)
        # waveform
        wy = tl_y + 175
        for xp in range(0, W, 4):
            tt = mt + (xp - W / 2) / PX_PER_SEC
            i = int(tt * 100)
            if 0 <= i < len(wave):
                a = 6 + wave[i] * 40
                d.line([(xp, wy - a), (xp, wy + a)], fill=(30, 110, 122), width=3)
        # beat dots
        for b in beats:
            xb = tx(b)
            if -10 < xb < W + 10:
                d.ellipse([xb - 5, wy + 52, xb + 5, wy + 62], fill=WHITE)
        # keyframes: appear once the playhead reaches them
        ky = tl_y + 95
        d.line([(0, ky), (W, ky)], fill=LINE, width=2)
        for kt, kv in keys:
            xk = tx(kt)
            if kt > mt or not (-30 < xk < W + 30):
                continue
            age = mt - kt
            pop = 1 + 0.6 * max(0.0, 1 - age / 0.25)
            active = age < 0.35
            diamond(d, xk, ky, 16 * pop, BRAND if active else WHITE)
            lbl = f"{kv:.0f}{k['unit']}"
            d.text((xk - d.textlength(lbl, font=f_lbl) / 2, ky - 58), lbl, font=f_lbl, fill=BRAND if active else MUTED)
        # playhead
        d.line([(W / 2, tl_y - 6), (W / 2, tl_y + 236)], fill=WHITE, width=4)

        # guide text
        gy = tl_y + 262
        d.text((48, gy), spec["menu"], font=f_small, fill=MUTED)
        d.text((48, gy + 44), spec["rule"], font=font(30), fill=BRAND)
        for start, end, text in spec.get("captions", []):
            if start <= t < end:
                d.text((48, gy + 100), text, font=f_cap, fill=WHITE)

        enc.stdin.write(img.tobytes())

    enc.stdin.close()
    enc.wait()
    if enc.returncode:
        raise SystemExit("ffmpeg failed")
    print("beats:", [round(float(b), 2) for b in beat_keys])
    print("ok ->", out)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    render(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())

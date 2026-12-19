"""
Motion lesson: renders every step of a "photos dancing to the beat" lesson as a 9:16 clip, entirely
in code (no screen recording, no emulator). One simulated CapCut project is built from the lesson
spec; each step plays a window of that project with the features learnt so far switched on, under a
CapCut-like timeline (clips, keyframes, effect bars, overlays, music with beat dots) and captions.

    python tools/lesson-builder/motion_lesson.py <motion.json> [step numbers…]

Writes content/lessons/<folder>/assets/step-NN.mp4 for every step that has a clip, plus result.mp4
(the full edit, used as the lesson video). Run build.py first: it wipes assets/.
Requires ffmpeg on PATH, numpy and Pillow.
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
import textwrap
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

from annotate import FONT_BOLD, FONT_REGULAR

ROOT = Path(__file__).resolve().parents[2]
W, H, FPS = 1080, 1920, 30
CW, CH = 540, 960            # preview canvas (the simulated phone video)
PX_PER_SEC = 130             # timeline zoom
Y_UNIT = 2                   # 1 CapCut "Trục Y" unit = 2 px on the preview canvas

# Dark-theme tokens from docs/02-design-system.md
BG = (11, 15, 22)
SURFACE = (21, 28, 39)
SURFACE_2 = (29, 38, 52)
INK = (242, 245, 250)
BODY = (183, 192, 208)
MUTED = (139, 149, 167)
BRAND = (27, 200, 220)
VIOLET = (181, 123, 255)
PINK = (245, 156, 216)
WARNING = (247, 144, 9)
BLACK = (0, 0, 0)

FEATURES = ["clips", "beats", "split", "anim1", "fadein", "fadeout1", "transition", "zoom2", "bounce",
            "ending", "graph", "blur", "blurpulse", "shake", "black", "blackfade", "dust", "flash", "all"]


def font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)


# ---------------------------------------------------------------- audio

def decode_audio(path: Path, sr: int = 22050) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-ac", "1", "-ar", str(sr),
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768


def detect_beats(x: np.ndarray, sr: int = 22050, hop: int = 512) -> np.ndarray:
    n = len(x) // hop
    energy = np.array([np.sum(x[i * hop:(i + 1) * hop] ** 2) for i in range(n)])
    loud = np.log(energy + 1e-9)
    flux = np.maximum(0, np.diff(loud, prepend=loud[0]))
    c = flux - flux.mean()
    ac = np.correlate(c, c, "full")[n - 1:]
    rate = sr / hop
    lags = np.arange(len(ac)) / rate
    period = lags[np.argmax(ac * ((lags > 0.3) & (lags < 1.0)))]
    p = int(round(period * rate))
    off = max(range(p), key=lambda o: flux[o::p].sum()) / rate
    return np.arange(off, n / rate, period)


def waveform(x: np.ndarray, sr: int = 22050) -> np.ndarray:
    step = sr // 100
    rms = np.array([math.sqrt(float(np.mean(x[i:i + step] ** 2))) for i in range(0, len(x) - step, step)])
    return rms / (rms.max() or 1)


def load_frames(path: Path, w: int, h: int, seconds: float) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-t", f"{seconds}", "-r", str(FPS),
                          "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.uint8).reshape(-1, h, w, 3)


# ---------------------------------------------------------------- keyframes

@dataclass
class Key:
    t: float
    v: float
    ease: bool = False  # ease-out from this key to the next ("Ra chậm dần")


def value_at(keys: list[Key], t: float, default: float) -> float:
    if not keys:
        return default
    if t <= keys[0].t:
        return keys[0].v
    for a, b in zip(keys, keys[1:]):
        if t <= b.t:
            u = (t - a.t) / (b.t - a.t)
            if a.ease:
                u = 1 - (1 - u) ** 3
            return a.v + (b.v - a.v) * u
    return keys[-1].v


@dataclass
class Bar:
    row: str
    start: float
    end: float
    label: str
    color: tuple
    feature: str


@dataclass
class Project:
    beats: np.ndarray
    end: float
    split: float
    wave: np.ndarray
    photo1: Image.Image
    photo2: Image.Image
    dust: np.ndarray
    flash: np.ndarray
    zoom: list[Key] = field(default_factory=list)
    y: list[Key] = field(default_factory=list)
    rot: list[Key] = field(default_factory=list)
    key_feature: dict[float, str] = field(default_factory=dict)
    bars: list[Bar] = field(default_factory=list)
    flash_ranges: list[tuple[float, float]] = field(default_factory=list)
    ending_from: float = 0.0


def build_project(spec: dict, base: Path) -> Project:
    music = decode_audio((base / spec["music"]).resolve())
    beats = [float(b) for b in detect_beats(music)]
    end = len(music) / 22050
    split = float(min(beats, key=lambda b: abs(b - spec["split_near"])))
    photo1 = Image.open((base / spec["image1"]).resolve()).convert("RGB")
    photo2 = Image.open((base / spec["image2"]).resolve()).convert("RGB")
    dust = load_frames((base / spec["dust"]).resolve(), CW // 2, CH // 2, end + 1)
    flash = load_frames((base / spec["flash"]).resolve(), CW // 2, CH // 2, 4)
    p = Project(beats, end, split, waveform(music), photo1, photo2, dust, flash)

    after = [float(b) for b in beats if split + 0.05 < b < end - 0.05]
    p.ending_from = after[-4]
    body = [b for b in after if b < p.ending_from]
    # zoom 105/110 alternating on every beat of photo 2
    for i, b in enumerate(body):
        p.zoom.append(Key(b, 105 if i % 2 == 0 else 110))
        p.key_feature[round(b, 3)] = "zoom2"
    # bounce (as in the tutorial): between every 2 beat keys put a peak in the middle (Y −30), add 2 keys
    # right beside it, delete the peak -> a smooth dip whose plateau holds the side keys' auto values.
    # Every 4th gap is an accent: Xoay ±3° and Y −10, smoothed the same way.
    for i, (a, b) in enumerate(zip(body, body[1:])):
        half = (b - a) / 2
        m = a + half
        side = min(0.15, half * 0.35)
        keep = 1 - side / half
        accent = i % 4 == 3
        peak_y = -10 if accent else -30
        if not p.y:
            p.y.append(Key(a, 0))
        p.y += [Key(m - side, peak_y * keep), Key(m + side, peak_y * keep), Key(b, 0)]
        if accent:
            sign = 1 if (i // 4) % 2 == 0 else -1
            p.rot += [Key(a, 0), Key(m - side, 3 * sign * keep), Key(m + side, 3 * sign * keep), Key(b, 0)]
        for t in (m - side, m + side):
            p.key_feature.setdefault(round(t, 3), "bounce")
    # effect / overlay bars (rows are drawn in the order they first appear)
    b4 = float(beats[4])
    p.bars += [
        Bar("hieu-ung-1", 0, b4, "Rõ dần", VIOLET, "fadein"),
        Bar("hieu-ung-1", float(max(b for b in beats if b < split - 0.1)), split, "Mờ dần", VIOLET, "fadeout1"),
        Bar("hieu-ung-2", split, end, "Tất cả video · Làm mờ nghiêng", VIOLET, "blur"),
    ]
    for b in after:
        p.bars.append(Bar("hieu-ung-2", b, b + 0.4, "Mờ", VIOLET, "blurpulse"))
        p.bars.append(Bar("hieu-ung-3", b, b + 0.4, "Lắc", VIOLET, "shake"))
    p.bars.append(Bar("lop-phu-1", split, end, "Ảnh đen · Nối 25", MUTED, "black"))
    for a, b in zip([split] + after, after + [end]):
        p.bars.append(Bar("lop-phu-1", a, b, "Rõ dần", MUTED, "blackfade"))
    p.bars.append(Bar("lop-phu-2", split, end, "Bụi · Bộ lọc", PINK, "dust"))
    p.flash_ranges = [(after[3], after[5]), (after[7], after[9])] if len(after) > 9 else []
    for a, b in p.flash_ranges:
        p.bars.append(Bar("lop-phu-3", a, b, "Nháy · Làm tối 10", PINK, "flash"))
    return p


# ---------------------------------------------------------------- composition

TRANS = 1.0  # "Chia cắt 2" transition length, as in the tutorial ("kéo xuống 1 giây")


def split_slide(canvas: Image.Image, u: float) -> Image.Image:
    """Top half slides left, bottom half slides right by u (0..1) of half the width."""
    shift = round(max(0.0, min(1.0, u)) * CW * 0.5)
    top, bottom = canvas.crop((0, 0, CW, CH // 2)), canvas.crop((0, CH // 2, CW, CH))
    out = Image.new("RGB", (CW, CH), BLACK)
    out.paste(top, (-shift, 0))
    out.paste(bottom, (shift, CH // 2))
    return out


def cover(photo: Image.Image, w: int, h: int, zoom: float) -> Image.Image:
    scale = max(w / photo.width, h / photo.height) * zoom / 100
    cw, ch = w / scale, h / scale
    left, top = max(0.0, (photo.width - cw) / 2), max(0.0, (photo.height - ch) / 2)
    return photo.resize((w, h), Image.BILINEAR,
                        box=(left, top, min(photo.width, left + cw), min(photo.height, top + ch)))


class Composer:
    def __init__(self, p: Project, on: set[str]):
        self.p, self.on = p, on
        self.ending = [Key(p.ending_from, 20 * Y_UNIT), Key(float(self._after(1)), -CH),
                       Key(float(self._after(2)), CH), Key(float(self._after(3)), 0)]
        if "graph" in on:
            self.ending[-3].ease = self.ending[-2].ease = True

    def _after(self, k: int) -> float:
        beats = [b for b in self.p.beats if b >= self.p.ending_from - 0.01]
        return beats[k] if k < len(beats) else self.p.end - 0.05

    def clip_bounds(self) -> tuple[float, float]:
        """(photo-1 end, project end) as the timeline currently shows them."""
        if "split" in self.on:
            return self.p.split, self.p.end
        return 3.0, 6.0  # CapCut's default 3 s per photo before trimming

    def frame(self, t: float) -> Image.Image:
        p, on = self.p, self.on
        split, last = self.clip_bounds()
        canvas = Image.new("RGB", (CW, CH), BLACK)
        if t >= last:
            return canvas
        if t < split:
            zoom = 100 + (15 * t / split if "anim1" in on else 0)
            img = cover(p.photo1, CW, CH, zoom)
            if "fadeout1" in on and t > split - (split - max(b for b in p.beats if b < split - 0.1)):
                start = max(b for b in p.beats if b < split - 0.1)
                u = (t - start) / (split - start)
                img = img.filter(ImageFilter.GaussianBlur(float(10 * u)))
                img = Image.blend(img, Image.new("RGB", img.size, BLACK), 0.35 * u)
            canvas.paste(img)
            if "transition" in on and t > split - TRANS / 2:
                canvas = split_slide(canvas, (t - (split - TRANS / 2)) / (TRANS / 2))
            if "fadein" in on and t < p.beats[4]:
                canvas = Image.blend(Image.new("RGB", canvas.size, BLACK), canvas, max(0.0, t / p.beats[4]))
            return self._overlays(canvas, t, split)

        zoom = value_at(p.zoom, t, 100) if "zoom2" in on else 100
        y = value_at(p.y, t, 0) * Y_UNIT if "bounce" in on else 0
        rot = value_at(p.rot, t, 0) if "bounce" in on else 0
        if "ending" in on and t >= p.ending_from:
            y = value_at(self.ending, t, 0)
            zoom = 105 + (100 - 105) * min(1, (t - p.ending_from) / max(0.01, self.ending[-1].t - p.ending_from))
            rot = 0
        dx = 0.0
        if "shake" in on:
            phase = self._beat_phase(t)
            if phase is not None and phase < 0.4:
                amp = 1 - phase / 0.4
                dx = 9 * amp * math.sin(t * 95)
                y += 7 * amp * math.cos(t * 83)
                rot += 0.8 * amp * math.sin(t * 71)
        img = cover(p.photo2, CW, CH, zoom)
        canvas.paste(img, (round(dx), round(y)))
        if rot:
            canvas = canvas.rotate(-rot, resample=Image.BILINEAR, fillcolor=BLACK)
        if "transition" in on and t < split + TRANS / 2:
            canvas = split_slide(canvas, 1 - (t - split) / (TRANS / 2))
        blur_on = "blur" in on and "blurpulse" not in on
        if "blurpulse" in on:
            phase = self._beat_phase(t)
            blur_on = phase is not None and phase < 0.4
        if blur_on:
            soft = canvas.filter(ImageFilter.GaussianBlur(9))
            mask = Image.new("L", (1, CH))
            for yy in range(CH):
                d = abs(yy - CH / 2) / (CH / 2)
                mask.putpixel((0, yy), int(255 * min(1, max(0, (d - 0.15) / 0.45))))
            canvas = Image.composite(soft, canvas, mask.resize((CW, CH)))
        return self._overlays(canvas, t, split)

    def _beat_phase(self, t: float) -> float | None:
        prev = [b for b in self.p.beats if self.p.split <= b <= t]
        return t - prev[-1] if prev else None

    def _overlays(self, canvas: Image.Image, t: float, split: float) -> Image.Image:
        p, on = self.p, self.on
        if t < split:
            return canvas
        if "black" in on:
            alpha = 0.25
            if "blackfade" in on:
                prev = [b for b in p.beats if split <= b <= t] or [split]
                nxt = [b for b in p.beats if b > t] or [p.end]
                alpha = 0.25 * (t - prev[-1]) / (nxt[0] - prev[-1])
            canvas = Image.blend(canvas, Image.new("RGB", canvas.size, BLACK), alpha)
        if "dust" in on:
            i = min(len(p.dust) - 1, int((t - split) * FPS))
            dust = Image.fromarray(p.dust[i]).resize((CW, CH), Image.BILINEAR)
            canvas = ImageChops.screen(canvas, dust)
        if "flash" in on:
            for a, b in p.flash_ranges:
                if a <= t < b:
                    i = min(len(p.flash) - 1, int((t - a) * FPS))
                    fl = Image.fromarray(p.flash[i]).resize((CW, CH), Image.BILINEAR)
                    canvas = Image.blend(canvas, ImageChops.darker(canvas, fl), 0.10)
        return canvas


# ---------------------------------------------------------------- UI

def chip(d: ImageDraw.ImageDraw, x: float, y: float, text: str, f: ImageFont.FreeTypeFont, fill: tuple,
         color: tuple, center: bool = False) -> None:
    tw = d.textlength(text, font=f)
    if center:
        x -= tw / 2 + 16
    d.rounded_rectangle([x, y, x + tw + 32, y + f.size + 18], radius=(f.size + 18) // 2, fill=fill)
    d.text((x + 16, y + 5), text, font=f, fill=color)


def diamond(d: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill: tuple) -> None:
    d.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], fill=fill)


@dataclass
class StepSpec:
    number: int
    title: str
    feature: str
    window: tuple[float, float]
    captions: list[str]
    menu: str
    readout: list[str]
    export_panel: bool = False


def draw_step_frame(p: Project, comp: Composer, s: StepSpec, t_clip: float, t: float,
                    thumbs: dict[str, Image.Image]) -> Image.Image:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    on = comp.on
    new = s.feature

    # header
    chip(d, 40, 36, f"BƯỚC {s.number}", font(32), BRAND, BG)
    title_lines = textwrap.wrap(s.title, 32)[:2]
    for i, line in enumerate(title_lines):
        d.text((40, 96 + i * 62), line, font=font(52), fill=INK)
    top = 96 + len(title_lines) * 62 + 14

    # preview
    px0, py0 = (W - CW) // 2, top
    img.paste(comp.frame(t), (px0, py0))
    d.rectangle([px0 - 3, py0 - 3, px0 + CW + 2, py0 + CH + 2], outline=SURFACE_2, width=4)
    d.text((px0 - 150, py0 + 8), f"00:{int(t):02d}", font=font(30), fill=MUTED)

    # live readout next to the preview
    ry = py0 + 60
    for item in s.readout:
        text = readout_text(item, p, comp, t)
        if text:
            chip(d, px0 + CW + 18, ry, text, font(26), SURFACE, INK)
            ry += 64

    tl_top = py0 + CH + 26
    if s.export_panel:
        draw_export_panel(d, tl_top)
    else:
        draw_timeline(img, d, p, comp, t, tl_top, new, thumbs)

    # guide: menu path + caption
    gy = H - 230
    d.text((40, gy), s.menu, font=font(28, bold=False), fill=MUTED)
    if s.captions:
        span = (s.window[1] - s.window[0]) / len(s.captions)
        caption = s.captions[min(len(s.captions) - 1, int(t_clip / span))]
        for i, line in enumerate(textwrap.wrap(caption, 38)[:3]):
            d.text((40, gy + 48 + i * 52), line, font=font(40), fill=INK)
    return img


def readout_text(item: str, p: Project, comp: Composer, t: float) -> str:
    if item == "zoom":
        if t < comp.clip_bounds()[0]:
            return ""
        v = value_at(p.zoom, t, 100)
        return f"Thu phóng {v:.0f}%"
    if item == "y":
        if t < p.split:
            return ""
        v = value_at(p.y, t, 0)
        if "ending" in comp.on and t >= p.ending_from:
            v = value_at(comp.ending, t, 0) / Y_UNIT
        return f"Trục Y {round(v) + 0:+d}".replace("+0", "0")
    if item == "rot":
        if t < p.split or ("ending" in comp.on and t >= p.ending_from):
            return ""
        return f"Xoay {round(value_at(p.rot, t, 0)) + 0:+d}°".replace("+0°", "0°")
    return item


def draw_export_panel(d: ImageDraw.ImageDraw, y: float) -> None:
    d.rounded_rectangle([40, y, W - 40, y + 300], radius=24, fill=SURFACE)
    d.text((80, y + 30), "Chất lượng", font=font(36), fill=INK)
    d.text((W - 260, y + 30), "1080P  ›", font=font(36), fill=INK)
    d.text((80, y + 92), "Tốc độ khung hình", font=font(32, bold=False), fill=BODY)
    d.text((W - 220, y + 92), "30 fps", font=font(32, bold=False), fill=BODY)
    d.rounded_rectangle([80, y + 180, W - 80, y + 260], radius=20, fill=BRAND)
    label = "Lưu về thiết bị"
    f = font(38)
    d.text(((W - d.textlength(label, font=f)) / 2, y + 196), label, font=f, fill=BG)


def draw_timeline(img: Image.Image, d: ImageDraw.ImageDraw, p: Project, comp: Composer, t: float,
                  y0: float, new: str, thumbs: dict[str, Image.Image]) -> None:
    on = comp.on
    split, last = comp.clip_bounds()

    def tx(time: float) -> float:
        return W / 2 + (time - t) * PX_PER_SEC

    d.rectangle([0, y0, W, H - 250], fill=SURFACE)
    # ruler
    for sec in range(max(0, int(t - 5)), int(t + 6)):
        d.text((tx(sec) - 26, y0 + 8), f"00:{sec:02d}", font=font(22, bold=False), fill=MUTED)
    y = y0 + 48

    # video track
    vh = 84
    for name, a, b in (("a1", 0, split), ("a2", split, last)):
        xa, xb = tx(a), tx(b)
        if xb < 0 or xa > W:
            continue
        tile = thumbs[name]
        xx = xa
        while xx < xb:
            w = int(min(tile.width, xb - xx))
            img.paste(tile.crop((0, 0, w, vh)), (int(xx), int(y)))
            xx += tile.width
        outline = BRAND if new in ("split", "clips", "anim1") else SURFACE_2
        d.rectangle([xa, y, xb, y + vh], outline=outline, width=3)
    if "anim1" in on:
        d.text((tx(0.15), y + 4), "Thu phóng 1", font=font(20), fill=INK)
    if "transition" in on:
        cx = tx(split)
        d.rounded_rectangle([cx - 20, y + 22, cx + 20, y + 62], radius=8, fill=BRAND if new == "transition" else INK)
        d.polygon([(cx - 10, y + 32), (cx, y + 42), (cx - 10, y + 52)], fill=BG)
        d.polygon([(cx + 10, y + 32), (cx, y + 42), (cx + 10, y + 52)], fill=BG)
    if new == "split":
        chip(d, tx(split), y - 4, f"Ảnh 1: {split:.1f} s".replace(".", ","), font(22), BRAND, BG, center=True)
    # keyframes on the video track
    key_times: list[tuple[float, str]] = []
    if "zoom2" in on:
        key_times += [(k.t, "zoom2") for k in p.zoom]
    if "bounce" in on:
        key_times += [(k.t, "bounce") for k in p.y
                      if p.key_feature.get(round(k.t, 3)) == "bounce" and not ("ending" in on and k.t >= p.ending_from)]
    if "ending" in on:
        key_times += [(k.t, "ending") for k in comp.ending]
    for kt, feat in key_times:
        if "ending" in on and feat != "ending" and kt >= p.ending_from:
            continue
        xk = tx(kt)
        if not -20 < xk < W + 20:
            continue
        fresh = feat == new or (new == "graph" and feat == "ending")
        if fresh and kt > t:
            continue  # new keys appear as the playhead reaches them
        age = t - kt
        r = 13 * (1 + 0.6 * max(0.0, 1 - age / 0.25)) if fresh else 11
        diamond(d, xk, y + vh + 2, r, BRAND if fresh else INK)
        if new == "graph" and feat == "ending" and kt in (comp.ending[-3].t, comp.ending[-2].t):
            d.text((xk + 6, y + vh - 40), "Ra chậm dần", font=font(20), fill=BRAND)
    y += vh + 24

    # effect + overlay rows
    rows: list[str] = []
    for bar in p.bars:
        if bar.feature in on and bar.row not in rows and visible_bar(bar, on):
            rows.append(bar.row)
    for row in rows:
        for bar in p.bars:
            if bar.row != row or bar.feature not in on or not visible_bar(bar, on):
                continue
            xa, xb = tx(bar.start), tx(bar.end)
            if xb < 0 or xa > W:
                continue
            fresh = bar.feature == new
            d.rounded_rectangle([xa + 1, y, xb - 1, y + 40], radius=8, fill=bar.color,
                                outline=BRAND if fresh else None, width=3)
            if xb - xa > 60:
                d.text((max(xa, 0) + 8, y + 6), bar.label, font=font(20), fill=BG)
        y += 50

    # music
    wy = y + 34
    d.text((12, wy - 40), "Nhạc", font=font(20), fill=MUTED)
    for xp in range(0, W, 4):
        tt = t + (xp - W / 2) / PX_PER_SEC
        i = int(tt * 100)
        if 0 <= i < len(p.wave):
            a = 4 + p.wave[i] * 24
            d.line([(xp, wy - a), (xp, wy + a)], fill=(22, 110, 124), width=3)
    if "beats" in on:
        for b in p.beats:
            if new == "beats" and b > t:
                continue
            xb = tx(b)
            if -10 < xb < W + 10:
                d.ellipse([xb - 6, wy + 30, xb + 6, wy + 42], fill=WARNING)
    # playhead
    d.line([(W / 2, y0), (W / 2, wy + 46)], fill=INK, width=4)


def visible_bar(bar: Bar, on: set[str]) -> bool:
    if bar.feature == "blur" and "blurpulse" in on:
        return False
    if bar.feature == "black" and "blackfade" in on:
        return False
    return True


def make_thumb(photo: Image.Image, h: int = 84) -> Image.Image:
    return cover(photo, round(h * 9 / 16), h, 100)


# ---------------------------------------------------------------- render

def features_until(feature: str) -> set[str]:
    if feature == "all":
        return set(FEATURES)
    return set(FEATURES[:FEATURES.index(feature) + 1])


def render_step(p: Project, s: StepSpec, out: Path, music: Path, thumbs: dict[str, Image.Image]) -> None:
    comp = Composer(p, features_until(s.feature))
    a, b = s.window
    dur = b - a
    enc = subprocess.Popen(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
         "-r", str(FPS), "-i", "-", "-ss", f"{a}", "-t", f"{dur}", "-i", str(music),
         "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22",
         "-preset", "veryfast", "-c:a", "aac", "-b:a", "128k", "-shortest", str(out)],
        stdin=subprocess.PIPE)
    for fi in range(int(dur * FPS)):
        tc = fi / FPS
        enc.stdin.write(draw_step_frame(p, comp, s, tc, a + tc, thumbs).tobytes())
    enc.stdin.close()
    if enc.wait():
        raise SystemExit(f"ffmpeg failed on {out.name}")


def render_result(p: Project, out: Path, music: Path) -> None:
    comp = Composer(p, features_until("all"))
    enc = subprocess.Popen(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{CW}x{CH}",
         "-r", str(FPS), "-i", "-", "-i", str(music), "-map", "0:v", "-map", "1:a",
         "-vf", "scale=1080:1920:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
         "-c:a", "aac", "-b:a", "160k", "-shortest", str(out)],
        stdin=subprocess.PIPE)
    for fi in range(int(p.end * FPS)):
        enc.stdin.write(comp.frame(fi / FPS).tobytes())
    enc.stdin.close()
    if enc.wait():
        raise SystemExit("ffmpeg failed on result")


def main() -> None:
    spec_path = Path(sys.argv[1]).resolve()
    only = {int(a) for a in sys.argv[2:]}
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    base = spec_path.parent
    music = (base / spec["music"]).resolve()
    p = build_project(spec, base)
    assets = ROOT / "content" / "lessons" / spec["folder"] / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    thumbs = {"a1": make_thumb(p.photo1), "a2": make_thumb(p.photo2)}
    print(f"beats: {len(p.beats)} · photo 1 ends {p.split:.2f}s · project {p.end:.2f}s", flush=True)
    for raw in spec["steps"]:
        s = StepSpec(raw["number"], raw["title"], raw["feature"],
                     (raw["window"][0], min(raw["window"][1], p.end)), raw["captions"], raw["menu"],
                     raw.get("readout", []), raw.get("export_panel", False))
        if only and s.number not in only:
            continue
        render_step(p, s, assets / f"step-{s.number:02d}.mp4", music, thumbs)
        print(f"step {s.number:02d} ok", flush=True)
    if not only or 0 in only:
        render_result(p, assets / "result.mp4", music)
        print("result ok", flush=True)


if __name__ == "__main__":
    main()

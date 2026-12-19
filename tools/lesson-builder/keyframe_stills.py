"""
Keyframe stills: one image per keyframe ACTION for the "photo 2 bounces to the beat" steps, following
the original tutorial: zoom keys sit on the beats (105 / 110 alternating, none deleted); Y dips sit between
the beat keys (peak −30 in the middle, 2 keys right beside it, delete the peak -> a smooth rounded dip).

    python tools/lesson-builder/keyframe_stills.py <motion.json> <out folder>

Each image: step chip "BƯỚC N · i/n", title, preview(s) of photo 2 with the keyed values, CapCut-like
timeline(s) (before/after), a small value graph and the caption. Keys are simulated like CapCut: one
key stores every transform value; a new key takes the current interpolated values unless overridden.
"""
from __future__ import annotations

import json
import sys
import textwrap
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image, ImageDraw

from motion_lesson import (BG, BRAND, INK, MUTED, SURFACE, SURFACE_2, WARNING, Y_UNIT, chip, cover,
                           decode_audio, detect_beats, diamond, font, waveform)

W, H = 1080, 1920
DANGER = (240, 68, 56)
PROPS = ("zoom", "y", "rot")
DEFAULTS = {"zoom": 100.0, "y": 0.0, "rot": 0.0}
LABELS = {"zoom": "Thu phóng", "y": "Trục Y", "rot": "Xoay"}


def fmt(prop: str, v: float) -> str:
    if prop == "zoom":
        return f"{v:.0f}%"
    v = round(v)
    sign = "−" if v < 0 else ("+" if v > 0 else "")
    return f"{sign}{abs(v)}{'°' if prop == 'rot' else ''}"


class KeySet:
    def __init__(self, keys: dict[float, dict[str, float]] | None = None):
        self.keys = {t: dict(v) for t, v in (keys or {}).items()}

    def copy(self) -> "KeySet":
        return KeySet(self.keys)

    def value(self, prop: str, t: float) -> float:
        ks = sorted(self.keys.items())
        if not ks:
            return DEFAULTS[prop]
        if t <= ks[0][0]:
            return ks[0][1][prop]
        for (t0, a), (t1, b) in zip(ks, ks[1:]):
            if t <= t1:
                return a[prop] + (b[prop] - a[prop]) * (t - t0) / (t1 - t0)
        return ks[-1][1][prop]

    def add(self, t: float, **vals: float) -> float:
        t = round(t, 4)
        cur = {p: self.value(p, t) for p in PROPS}
        cur.update(vals)
        self.keys[t] = cur
        return t

    def delete(self, t: float) -> None:
        del self.keys[round(t, 4)]


@dataclass
class Shot:
    number: int
    title: str
    caption: str
    menu: str
    prop: str
    center: float
    after: KeySet
    before: KeySet | None = None
    new: set[float] = field(default_factory=set)
    delete: set[float] = field(default_factory=set)
    ghost: set[float] = field(default_factory=set)
    warn: set[float] = field(default_factory=set)
    auto: set[float] = field(default_factory=set)
    preview_t: float | None = None
    pxs_before: float = 480
    pxs_after: float = 480
    readout: tuple[str, ...] = ()


def photo_frame(photo: Image.Image, ks: KeySet, t: float, pw: int) -> Image.Image:
    ph = round(pw * 16 / 9)
    scale = pw / 540
    canvas = Image.new("RGB", (pw, ph), (0, 0, 0))
    canvas.paste(cover(photo, pw, ph, ks.value("zoom", t)), (0, round(ks.value("y", t) * Y_UNIT * scale)))
    rot = ks.value("rot", t)
    return canvas.rotate(-rot, resample=Image.BILINEAR) if rot else canvas


def draw_timeline(img: Image.Image, d: ImageDraw.ImageDraw, y: int, ks: KeySet, s: Shot, pxs: float,
                  label: str | None, beats: list[float], wave, thumb: Image.Image, is_after: bool) -> None:
    playhead = s.preview_t if s.preview_t is not None else s.center

    def tx(t: float) -> float:
        return W / 2 + (t - s.center) * pxs

    d.rectangle([0, y, W, y + 270], fill=SURFACE)
    if label:
        chip(d, 16, y + 6, label, font(22), BRAND if is_after else SURFACE_2, BG if is_after else INK)
    t0 = s.center - W / 2 / pxs
    step = 1 if pxs < 300 else 0.5
    tick = int(t0 / step) * step
    while tx(tick) < W:
        if tx(tick) > 120:
            d.text((tx(tick) - 26, y + 10), f"00:{int(tick):02d}" + ("" if tick == int(tick) else ",5"),
                   font=font(20, bold=False), fill=MUTED)
        tick += step
    # clip strip
    sy = y + 44
    xx = 0
    while xx < W:
        img.paste(thumb, (xx, sy))
        xx += thumb.width
    d.rectangle([0, sy, W, sy + thumb.height], outline=SURFACE_2, width=2)
    ky = sy + thumb.height
    # keys
    times = sorted(ks.keys)
    ghosts = s.ghost if is_after else set()
    for i, t in enumerate(sorted(set(times) | ghosts)):
        x = tx(t)
        if not -30 < x < W + 30:
            continue
        if t in ghosts:
            d.polygon([(x, ky - 14), (x + 14, ky), (x, ky + 14), (x - 14, ky)], outline=MUTED, width=2)
            d.line([(x - 8, ky + 26), (x + 8, ky + 42)], fill=MUTED, width=3)
            d.line([(x + 8, ky + 26), (x - 8, ky + 42)], fill=MUTED, width=3)
            continue
        fresh = t in s.new
        fill = BRAND if fresh else INK
        diamond(d, x, ky, 15 if fresh else 12, fill)
        val = fmt(s.prop, ks.keys[t][s.prop])
        auto = t in s.auto and is_after
        ly = ky + 20 + (34 if i % 2 else 0)
        f = font(22)
        d.text((x - d.textlength(val, font=f) / 2, ly), val, font=f, fill=BRAND if fresh else INK)
        if auto:
            fa = font(17, bold=False)
            d.text((x - d.textlength("tự động", font=fa) / 2, ly + 24), "tự động", font=fa, fill=MUTED)
        if fresh:
            d.polygon([(x - 12, sy - 22), (x + 12, sy - 22), (x, sy - 4)], fill=BRAND)
        if t in s.delete and not is_after:
            d.ellipse([x - 26, ky - 26, x + 26, ky + 26], outline=DANGER, width=4)
            chip(d, x + 30, ky - 54, "Xoá", font(22), DANGER, INK)
        if t in s.warn:
            d.ellipse([x - 26, ky - 26, x + 26, ky + 26], outline=WARNING, width=4)
    if s.warn:
        xs = [tx(t) for t in s.warn]
        mid = sum(xs) / len(xs)
        chip(d, mid, sy - 40, "Không xoá key ở nhịp", font(22), WARNING, BG, center=True)
    # music + beats
    wy = y + 228
    for xp in range(0, W, 4):
        i = int((s.center + (xp - W / 2) / pxs) * 100)
        if 0 <= i < len(wave):
            a = 3 + wave[i] * 16
            d.line([(xp, wy - a), (xp, wy + a)], fill=(22, 110, 124), width=3)
    for b in beats:
        x = tx(b)
        if -10 < x < W + 10:
            d.ellipse([x - 7, wy + 20, x + 7, wy + 34], fill=WARNING)
    px = tx(playhead)
    d.line([(px, y + 36), (px, wy + 36)], fill=INK, width=3)


def draw_graph(d: ImageDraw.ImageDraw, y: int, s: Shot) -> None:
    d.rounded_rectangle([40, y, W - 40, y + 200], radius=18, fill=SURFACE)
    d.text((64, y + 12), f"Đường {LABELS[s.prop]} theo thời gian", font=font(24), fill=MUTED)
    span = 1.2
    a, b = s.center - span, s.center + span
    sets = [(s.before, MUTED, "Trước"), (s.after, BRAND, "Sau")] if s.before else [(s.after, BRAND, "")]
    vals = [ks.value(s.prop, a + (b - a) * i / 200) for ks, _, _ in sets for i in range(201)]
    lo, hi = min(vals), max(vals)
    if hi - lo < 1:
        lo, hi = lo - 1, hi + 1
    gx0, gx1, gy0, gy1 = 70, W - 70, y + 52, y + 180
    for ks, color, name in sets:
        pts = []
        for i in range(201):
            t = a + (b - a) * i / 200
            v = ks.value(s.prop, t)
            pts.append((gx0 + (gx1 - gx0) * i / 200, gy1 - (gy1 - gy0) * (v - lo) / (hi - lo)))
        d.line(pts, fill=color, width=5 if color == BRAND else 3)
        for t, kv in ks.keys.items():
            if a <= t <= b:
                v = kv[s.prop]
                d.ellipse([gx0 + (gx1 - gx0) * (t - a) / (b - a) - 6, gy1 - (gy1 - gy0) * (v - lo) / (hi - lo) - 6,
                           gx0 + (gx1 - gx0) * (t - a) / (b - a) + 6, gy1 - (gy1 - gy0) * (v - lo) / (hi - lo) + 6],
                          fill=color)
    if s.before:
        d.text((W - 290, y + 12), "— Trước", font=font(22), fill=MUTED)
        d.text((W - 170, y + 12), "— Sau", font=font(22), fill=BRAND)


def render(s: Shot, idx: int, total: int, photo: Image.Image, beats, wave, thumb, out: Path) -> None:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    chip(d, 40, 30, f"BƯỚC {s.number} · {idx}/{total}", font(30), BRAND, BG)
    lines = textwrap.wrap(s.title, 32)[:2]
    for i, line in enumerate(lines):
        d.text((40, 88 + i * 58), line, font=font(48), fill=INK)
    top = 88 + len(lines) * 58 + 12

    pw = 400
    ph = round(pw * 16 / 9)
    t = s.preview_t if s.preview_t is not None else s.center
    previews = [(s.before, "TRƯỚC"), (s.after, "SAU")] if s.before else [(s.after, None)]
    gap = 60
    x0 = (W - (pw * len(previews) + gap * (len(previews) - 1))) // 2
    for i, (ks, label) in enumerate(previews):
        x = x0 + i * (pw + gap)
        img.paste(photo_frame(photo, ks, t, pw), (x, top))
        d.rectangle([x - 3, top - 3, x + pw + 2, top + ph + 2], outline=BRAND if label == "SAU" else SURFACE_2, width=4)
        if label:
            chip(d, x + 12, top + 12, label, font(24), BRAND if label == "SAU" else SURFACE_2, BG if label == "SAU" else INK)
        props = s.readout or (s.prop,)
        text = "  ·  ".join(f"{LABELS[p]} {fmt(p, ks.value(p, t))}" for p in props)
        chip(d, x + pw / 2, top + ph + 14, text, font(24), SURFACE, INK, center=True)
    y = top + ph + 74

    if s.before:
        draw_timeline(img, d, y, s.before, s, s.pxs_before, "TRƯỚC", beats, wave, thumb, False)
        y += 280
    draw_timeline(img, d, y, s.after, s, s.pxs_after, "SAU" if s.before else None, beats, wave, thumb, True)
    y += 286
    draw_graph(d, y, s)
    gy = y + 216
    d.text((40, gy), s.menu, font=font(26, bold=False), fill=MUTED)
    for i, line in enumerate(textwrap.wrap(s.caption, 40)[:2]):
        d.text((40, gy + 40 + i * 50), line, font=font(38), fill=INK)
    img.save(out, quality=92)


def shots(beats: list[float], split: float) -> list[Shot]:
    b = [x for x in beats if x >= split - 0.01]
    menu_z = "Chọn ảnh 2 → Biến đổi → Nâng cao → Thu phóng"
    menu_y = "Biến đổi → Nâng cao → Vị trí"
    menu_r = "Biến đổi → Nâng cao → Xoay / Vị trí"
    side = 0.15
    out: list[Shot] = []

    # ---- Bước 9: zoom keys on the beats, alternating 105 / 110. Nothing is deleted.
    k0 = KeySet()
    k1 = k0.copy(); t = k1.add(b[0], zoom=105)
    out.append(Shot(9, "Key đầu ảnh 2: Thu phóng 105%", "Ảnh 2 thêm 1 key ở đầu ảnh, thu phóng lên 105%",
                    menu_z, "zoom", b[0] + 0.5, k1, k0, new={t}, preview_t=b[0]))
    k2 = k1.copy(); t = k2.add(b[2], zoom=105)
    out.append(Shot(9, "Cách một nhịp thêm 1 key 105%", "Cách một nhịp (sang nhịp thứ 2) thêm 1 key, giữ 105%",
                    menu_z, "zoom", b[1], k2, k1, new={t}, preview_t=b[2], pxs_before=420, pxs_after=420))
    k3 = k2.copy(); t = k3.add(b[1], zoom=110)
    out.append(Shot(9, "Nhịp ở giữa: key 110%", "Nhịp ở giữa 2 key thêm 1 key phóng lên 110%",
                    menu_z, "zoom", b[1], k3, k2, new={t}, preview_t=b[1], pxs_before=420, pxs_after=420))
    k4 = k3.copy(); t = k4.add(b[3], zoom=110)
    out.append(Shot(9, "Nhịp bên cạnh: thêm key 110%", "Nhịp bên cạnh cũng thêm 1 key 110% · mỗi nhịp 1 key, xen kẽ 105 / 110",
                    menu_z, "zoom", b[2], k4, k3, new={t}, preview_t=b[3], pxs_before=300, pxs_after=300))
    out.append(Shot(9, "Giữ nguyên các key nhịp", "Đoạn thu phóng chỉ đặt key: không thêm key hai bên, không xoá key nào",
                    menu_z, "zoom", (b[0] + b[3]) / 2, k4, warn={round(b[i], 4) for i in range(4)}, preview_t=b[1],
                    pxs_after=300))

    # ---- Bước 10: Y dips BETWEEN the beat keys: peak −30 in the middle, 2 keys beside it, delete the peak
    z = k4
    out.append(Shot(10, "Dùng 2 ngón kéo giãn timeline", "Dùng tay kéo rộng khung hình (timeline) cho dễ đặt key sát nhau",
                    menu_y, "y", (b[0] + b[1]) / 2, z, z.copy(), preview_t=b[0], pxs_before=300, pxs_after=700))
    m = (b[0] + b[1]) / 2
    y1 = z.copy(); t = y1.add(m, y=-30)
    out.append(Shot(10, "Giữa 2 key nhịp: Trục Y −30", "Đặt vạch vào giữa 2 key nhịp, kéo trục Y lên −30 (key mới, khác key 110%)",
                    menu_y, "y", m, y1, z, new={t}, preview_t=m, pxs_before=700, pxs_after=700,
                    readout=("zoom", "y")))
    y2 = y1.copy(); l = y2.add(m - side); r = y2.add(m + side)
    out.append(Shot(10, "Thêm 2 key sát hai bên key −30", "Thêm 2 key bên cạnh, CapCut tự điền giá trị",
                    menu_y, "y", m, y2, y1, new={l, r}, auto={l, r}, preview_t=m - side,
                    pxs_before=700, pxs_after=700))
    y3 = y2.copy(); y3.delete(m)
    out.append(Shot(10, "Xoá key −30 ở giữa", "Thêm 2 key bên cạnh và xoá key giữa đi",
                    menu_y, "y", m, y3, y2, delete={round(m, 4)}, ghost={round(m, 4)}, auto={l, r},
                    preview_t=m, pxs_before=700, pxs_after=700))
    y4 = y3.copy(); news: set[float] = set()
    for i in (1, 2):
        mi = (b[i] + b[i + 1]) / 2
        y4.add(mi, y=-30)
        news |= {y4.add(mi - side), y4.add(mi + side)}
        y4.delete(mi)
    out.append(Shot(10, "Mấy khoảng sau làm tương tự", "Mỗi khoảng giữa 2 key nhịp: −30 ở giữa · 2 key hai bên · xoá key giữa",
                    menu_y, "y", b[2], y4, y3, new=news, auto=news, preview_t=(b[1] + b[2]) / 2,
                    pxs_before=300, pxs_after=300))
    out.append(Shot(10, "Cẩn thận: giữ key ở nhịp", "Nhớ không xoá phải mấy key ở nhịp này nha",
                    menu_y, "y", b[1] + 0.2, y4, warn={round(b[1], 4), round(b[2], 4)}, preview_t=b[1],
                    pxs_after=560))

    # ---- Accent: 2 keys at the next 2 beats, middle Xoay 3° + Y −10, then the same smoothing
    y5 = y4.copy(); l = y5.add(b[4]); r = y5.add(b[5])
    m = (b[4] + b[5]) / 2
    out.append(Shot(10, "Thêm 2 key ở 2 nhịp nữa", "Thêm 2 key ở 2 nhịp nữa",
                    menu_r, "y", m, y5, y4, new={l, r}, preview_t=m, pxs_before=420, pxs_after=420))
    y6 = y5.copy(); t = y6.add(m, rot=3, y=-10)
    out.append(Shot(10, "Giữa 2 key: Xoay 3°, Trục Y −10", "Ở giữa 2 key này xoay 3 độ và kéo trục Y lên −10",
                    menu_r, "rot", m, y6, y5, new={t}, preview_t=m, pxs_before=560, pxs_after=560,
                    readout=("rot", "y")))
    y7 = y6.copy(); l = y7.add(m - side); r = y7.add(m + side)
    y8 = y7.copy(); y8.delete(m)
    out.append(Shot(10, "Thêm 2 key hai bên, xoá key giữa", "Tiếp tục thêm 2 key 2 bên, xoá key giữa đi",
                    menu_r, "rot", m, y8, y7, new={l, r}, delete={round(m, 4)}, ghost={round(m, 4)},
                    auto={l, r}, preview_t=m, pxs_before=560, pxs_after=560, readout=("rot", "y")))
    return out


def main() -> None:
    spec_path = Path(sys.argv[1]).resolve()
    out_dir = Path(sys.argv[2]).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    base = spec_path.parent
    music = decode_audio((base / spec["music"]).resolve())
    beats = [float(x) for x in detect_beats(music)]
    split = float(min(beats, key=lambda x: abs(x - spec["split_near"])))
    photo = Image.open((base / spec["image2"]).resolve()).convert("RGB")
    thumb = cover(photo, 40, 70, 100)
    wave = waveform(music)
    all_shots = shots(beats, split)
    counts: dict[int, int] = {}
    for s in all_shots:
        counts[s.number] = counts.get(s.number, 0) + 1
    seen: dict[int, int] = {}
    for s in all_shots:
        seen[s.number] = seen.get(s.number, 0) + 1
        name = f"buoc-{s.number:02d}-{seen[s.number]}.jpg"
        render(s, seen[s.number], counts[s.number], photo, beats, wave, thumb, out_dir / name)
        print("ok", name, flush=True)


if __name__ == "__main__":
    main()

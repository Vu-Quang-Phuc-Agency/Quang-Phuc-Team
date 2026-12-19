"""
Replace the 2 photos inside a CapCut screen-recorded tutorial with our own photos.

    python tools/lesson-builder/replace_photos.py <tutorial.mp4> <photo1> <photo2> <result.mp4> <out.mp4>

How it works, per frame (576x1024 recording):
  * intro (before the CapCut screen): the sample result video is replaced by our result.mp4;
  * CapCut screen: the original photo in the preview is found by SIFT matching against clean reference
    crops (similarity transform: zoom, move, rotate). Our photo is warped the same way over the whole
    9:16 canvas, clipped to the canvas, with the frame's darkening/flash and blur re-applied, and the
    caption / dust pixels drawn on top of the photo are kept;
  * timeline thumbnails of the original photos are replaced tile by tile.
"""
from __future__ import annotations

import subprocess
import sys
from dataclasses import dataclass

import cv2
import numpy as np

W, H = 576, 1024
UI = 19                                 # CapCut dark UI background level
CANVAS_REF = (149, 108, 427, 602)       # x0 y0 x1 y1 of the 9:16 canvas in the reference frames
PHOTO_REF = (149, 170, 427, 542)        # the original 3:4 photo inside it
REF_TIMES = (18.5, 21.0)                # clean frames: photo 1, photo 2
SEARCH = (0, 40, W, 720)                # where the preview can be
CANVAS_COLS = (148, 428)                # the canvas never moves sideways in this recording


def read_frame_at(path: str, t: float) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(t), "-i", path, "-frames:v", "1",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3).copy()


def load_photo(path: str) -> np.ndarray:
    img = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR)[:, :, ::-1]
    cw, ch = (CANVAS_REF[2] - CANVAS_REF[0]) * 2, (CANVAS_REF[3] - CANVAS_REF[1]) * 2
    h, w = img.shape[:2]
    s = max(cw / w, ch / h)
    img = cv2.resize(img, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    y0, x0 = (img.shape[0] - ch) // 2, (img.shape[1] - cw) // 2
    return np.ascontiguousarray(img[y0:y0 + ch, x0:x0 + cw])


@dataclass
class Ref:
    img: np.ndarray            # full reference frame
    kp: list
    des: np.ndarray
    repl: np.ndarray           # our photo, canvas sized at 2x


class Replacer:
    def __init__(self, tutorial: str, photos: tuple[str, str]):
        self.sift = cv2.SIFT_create(nfeatures=1500)
        self.matcher = cv2.BFMatcher(cv2.NORM_L2)
        self.refs: list[Ref] = []
        x0, y0, x1, y1 = PHOTO_REF
        for t, p in zip(REF_TIMES, photos):
            frame = read_frame_at(tutorial, t)
            mask = np.zeros((H, W), np.uint8)
            mask[y0:y1, x0:x1] = 255
            kp, des = self.sift.detectAndCompute(cv2.cvtColor(frame, cv2.COLOR_RGB2GRAY), mask)
            self.refs.append(Ref(frame, kp, des, load_photo(p)))
        self.last: tuple[int, np.ndarray, int] | None = None   # ref index, transform, frame number
        self.forced_cache: dict = {}
        self.hold = 8                           # frames a found position may be reused for
        self.dust_on = False                    # set by the caller once the dust overlay is on screen
        self.n = 0

    # -------------------------------------------------------------- registration
    def register(self, frame: np.ndarray) -> tuple[int, np.ndarray, int] | None:
        gray = cv2.cvtColor(frame, cv2.COLOR_RGB2GRAY)
        mask = np.zeros((H, W), np.uint8)
        sx0, sy0, sx1, sy1 = SEARCH
        mask[sy0:sy1, sx0:sx1] = 255
        kp, des = self.sift.detectAndCompute(gray, mask)
        if des is None or len(kp) < 8:
            return None
        best = None
        for i, r in enumerate(self.refs):
            pairs = self.matcher.knnMatch(r.des, des, k=2)
            good = [m for m, n2 in (p for p in pairs if len(p) == 2) if m.distance < 0.75 * n2.distance]
            if len(good) < 8:
                continue
            src = np.float32([r.kp[m.queryIdx].pt for m in good])
            dst = np.float32([kp[m.trainIdx].pt for m in good])
            M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=3.0,
                                                 maxIters=3000, confidence=0.995)
            if M is None:
                continue
            k = int(inl.sum())
            scale = float(np.hypot(M[0, 0], M[1, 0]))
            if k >= 10 and 0.25 < scale < 2.5 and (best is None or k > best[2]):
                best = (i, M, k)
        return best

    # -------------------------------------------------------------- compositing
    @staticmethod
    def _run(flags: np.ndarray, center: int) -> tuple[int, int] | None:
        """Contiguous True run in flags that contains (or is nearest to) center."""
        idx = np.flatnonzero(flags)
        if len(idx) == 0:
            return None
        c = int(idx[np.argmin(np.abs(idx - center))])
        a = c
        while a > 0 and flags[a - 1]:
            a -= 1
        b = c
        while b + 1 < len(flags) and flags[b + 1]:
            b += 1
        return a, b + 1

    def composite(self, frame: np.ndarray, ref_i: int, M: np.ndarray, force: bool = False) -> np.ndarray:
        r = self.refs[ref_i]
        cx0, cy0 = CANVAS_REF[0], CANVAS_REF[1]
        S = np.array([[0.5, 0, cx0], [0, 0.5, cy0], [0, 0, 1]], np.float64)
        T = np.vstack([M, [0, 0, 1]]) @ S
        ours = cv2.warpAffine(r.repl, T[:2], (W, H), flags=cv2.INTER_AREA)
        qmask = cv2.warpAffine(np.full(r.repl.shape[:2], 255, np.uint8), T[:2], (W, H),
                               flags=cv2.INTER_NEAREST) > 0
        orig_pred = cv2.warpAffine(r.img, M, (W, H), flags=cv2.INTER_LINEAR)
        pm = np.zeros((H, W), np.uint8)
        px0, py0, px1, py1 = PHOTO_REF
        pm[py0:py1, px0:px1] = 255
        pmask = cv2.warpAffine(pm, M, (W, H), flags=cv2.INTER_NEAREST) > 0
        if pmask.sum() < 2000:
            return frame
        f = frame.astype(np.float32)

        # photometric model frame ~ a * blur(original) + c, robust (refit on inliers)
        idx_all = np.flatnonzero(pmask.ravel())
        idx = idx_all[:: max(1, len(idx_all) // 6000)]
        fv = f.reshape(-1, 3)[idx]
        best = None
        scale = float(np.hypot(M[0, 0], M[1, 0]))
        for sigma in (0.0, 1.5, 3.0, 5.0, 8.0, 12.0, 18.0):
            pred = cv2.GaussianBlur(orig_pred, (0, 0), sigma) if sigma else orig_pred
            pv = pred.reshape(-1, 3)[idx].astype(np.float32)
            use = np.ones(len(pv), bool)
            a = np.ones(3, np.float32)
            c = np.zeros(3, np.float32)
            for _ in range(2):
                for ch in range(3):
                    A = np.stack([pv[use, ch], np.ones(int(use.sum()))], 1)
                    sol, *_ = np.linalg.lstsq(A, fv[use, ch], rcond=None)
                    a[ch], c[ch] = sol
                res = np.abs(pv * a + c - fv).max(axis=1)
                use = res < max(12.0, 2.0 * float(np.median(res)))
                if use.sum() < 200:
                    use[:] = True
                    break
            err = float(np.median(res))
            if best is None or err < best[0]:
                best = (err, sigma, np.clip(a, 0.0, 1.6), c)
        err, sigma, a, c = best

        pred_full = (cv2.GaussianBlur(orig_pred, (0, 0), sigma) if sigma else orig_pred).astype(np.float32)
        pred_full = pred_full * a + c
        pred_full[~pmask] = 0.0
        resid = np.abs(f - pred_full).max(axis=2)
        match = cv2.blur(resid, (7, 7)) < min(70.0, max(28.0, 3.0 * err))
        black = frame.max(axis=2) < 9
        ui = (np.abs(frame.astype(np.int16) - UI).max(axis=2) <= 4) & ~black
        match &= ~ui

        # visible canvas: the columns are fixed in this recording; rows = the run of non-grey rows
        # (canvas black or photo) that holds the photo; a bottom sheet / grey header ends the run
        c0, c1 = CANVAS_COLS
        ui_frac = ui[:, c0:c1].mean(axis=1)
        prow = pmask[:, c0:c1].sum(axis=1)
        mrow = (match & pmask)[:, c0:c1].sum(axis=1) / np.maximum(prow, 1)
        brow = black[:, c0:c1].mean(axis=1)
        row_ok = (ui_frac < 0.5) & np.where(prow > 20, (mrow > 0.25) | (brow > 0.6), brow > 0.6)
        # tolerate short gaps (a caption line across the photo)
        row_ok = cv2.morphologyEx(row_ok.astype(np.uint8)[:, None], cv2.MORPH_CLOSE,
                                  np.ones((9, 1), np.uint8))[:, 0] > 0
        runs, y = [], 0
        while y < H:
            if row_ok[y]:
                a0 = y
                while y < H and row_ok[y]:
                    y += 1
                runs.append((a0, y))
            y += 1
        best_run, best_score = None, 0
        for a0, b0 in runs:
            score = int((match & pmask)[a0:b0, c0:c1].sum())
            if score > best_score:
                best_run, best_score = (a0, b0), score
        if best_run is None:
            return frame
        # sheets only ever cover the preview from below, so above the matched run the canvas goes on
        # until the grey header (helps heavily blurred frames)
        top = best_run[0]
        while top > 0 and ui_frac[top - 1] < 0.5 and (prow[top - 1] > 20 or brow[top - 1] > 0.6):
            top -= 1
        rr = (top, best_run[1])
        seen = pmask[rr[0]:rr[1], c0:c1]
        if not force and (seen.sum() < 1500 or (match[rr[0]:rr[1], c0:c1] & seen).sum() < 0.35 * seen.sum()):
            return frame                       # the original photo is not really there
        region = np.zeros((H, W), bool)
        region[rr[0]:rr[1], c0:c1] = True
        region &= qmask

        mine = (cv2.GaussianBlur(ours, (0, 0), sigma) if sigma else ours).astype(np.float32) * a + c

        # keep what is drawn over the photo: captions / dust (small bright marks), red marks.
        # Big bright blobs are the original photo showing through a poor fit, so they are dropped.
        mx, mn = f.max(axis=2), f.min(axis=2)
        bright = ((mn > 170) & (mx - mn < 80) & (resid > 60) & region).astype(np.uint8)
        n_cc, lab, stats, _ = cv2.connectedComponentsWithStats(bright, connectivity=8)
        # captions have a dark outline: most of their pixels sit next to dark pixels
        near_dark = cv2.dilate((mx < 70).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        cnt = np.bincount(lab.ravel(), minlength=n_cc)
        dark_cnt = np.bincount(lab.ravel(), weights=near_dark.ravel().astype(np.float64), minlength=n_cc)
        area = stats[:, cv2.CC_STAT_AREA]
        small = (area < 500) & (stats[:, cv2.CC_STAT_HEIGHT] < 34)
        caption = small & (dark_cnt > 0.3 * np.maximum(cnt, 1))
        dust = (area < 40) & self.dust_on
        ok = caption | dust
        ok[0] = False
        bright_keep = ok[lab]
        red = (f[:, :, 0] > 170) & (f[:, :, 1] < 90) & (f[:, :, 2] < 90) & (resid > 60)
        keep = bright_keep | red
        keep = cv2.dilate(keep.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        near = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        keep |= near & (mx < 70) & (resid > 30)

        out = frame.copy()
        put = region & ~keep
        out[put] = np.clip(mine[put], 0, 255).astype(np.uint8)
        return out

    def register_blurred(self, frame: np.ndarray) -> tuple[int, np.ndarray, int] | None:
        """Fallback for heavily blurred frames: multi-scale template match of a blurred, downscaled
        reference photo (zoom + move only)."""
        k = 4
        g = cv2.GaussianBlur(cv2.cvtColor(frame, cv2.COLOR_RGB2GRAY), (0, 0), 8)
        small = cv2.resize(g, (W // k, H // k), interpolation=cv2.INTER_AREA)
        px0, py0, px1, py1 = PHOTO_REF
        best = None
        for i, r in enumerate(self.refs):
            rg = cv2.GaussianBlur(cv2.cvtColor(r.img, cv2.COLOR_RGB2GRAY), (0, 0), 8)
            crop = rg[py0:py1, px0:px1]
            for s in np.arange(0.8, 1.65, 0.05):
                tw, th = round((px1 - px0) * s / k), round((py1 - py0) * s / k)
                if tw >= small.shape[1] or th >= small.shape[0]:
                    continue
                tpl = cv2.resize(crop, (tw, th), interpolation=cv2.INTER_AREA)
                res = cv2.matchTemplate(small, tpl, cv2.TM_CCOEFF_NORMED)
                _, mv, _, (x, y) = cv2.minMaxLoc(res)
                if best is None or mv > best[0]:
                    best = (mv, i, s, x * k, y * k)
        if best is None or best[0] < 0.7:
            return None
        _, i, s, x, y = best
        M = np.array([[s, 0, x - s * px0], [0, s, y - s * py0]], np.float64)
        return i, M, 0

    def process(self, frame: np.ndarray, blur_fallback: bool = False) -> np.ndarray:
        self.n += 1
        found = self.register(frame)
        if found is None and blur_fallback:
            found = self.register_blurred(frame)
        if found is not None:
            self.last = (found[0], found[1], self.n)
            return self.composite(frame, found[0], found[1])
        if self.last is not None and self.n - self.last[2] <= self.hold:
            return self.composite(frame, self.last[0], self.last[1])
        return frame

    # -------------------------------------------------------------- timeline thumbnails
    TILE = 57

    def setup_tiles(self) -> None:
        self.tile_tpl, self.tile_tpl_rgb, self.tile_ours = [], [], []
        x0, y0, x1, y1 = CANVAS_REF
        side = x1 - x0
        top = y0 + ((y1 - y0) - side) // 2
        for r in self.refs:
            sq = r.img[top:top + side, x0:x1]
            rgb = cv2.resize(sq, (self.TILE, self.TILE), interpolation=cv2.INTER_AREA)
            self.tile_tpl_rgb.append(rgb.astype(np.float32))
            self.tile_tpl.append(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY))
            h, w = r.repl.shape[:2]
            s = min(h, w)
            mine = r.repl[(h - s) // 2:(h - s) // 2 + s, (w - s) // 2:(w - s) // 2 + s]
            self.tile_ours.append(cv2.resize(mine, (self.TILE, self.TILE), interpolation=cv2.INTER_AREA))

    def _paste_tile(self, out: np.ndarray, frame: np.ndarray, i: int, x: int, y: int,
                    cols: np.ndarray | None = None) -> None:
        t = self.TILE
        xa, xb = max(0, x), min(W, x + t)
        if xb <= xa or y < 0 or y + t > H:
            return
        sl = slice(xa - x, xb - x)
        f = frame[y:y + t, xa:xb].astype(np.float32)
        tpl = self.tile_tpl_rgb[i][:, sl]
        resid = np.abs(f - tpl).max(axis=2)
        mx, mn = f.max(axis=2), f.min(axis=2)
        overlay = (resid > 60) & (((mn > 180) & (mx - mn < 60)) | ((f[:, :, 0] > 170) & (f[:, :, 1] < 90)))
        overlay = cv2.dilate(overlay.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        put = ~overlay
        if cols is not None:
            put &= cols[None, sl.start:sl.stop]
        region = out[y:y + t, xa:xb]
        region[put] = self.tile_ours[i][:, sl][put]

    def replace_tiles(self, frame: np.ndarray, out: np.ndarray) -> None:
        t = self.TILE
        gray = cv2.cvtColor(frame, cv2.COLOR_RGB2GRAY)
        y_from = 560
        for i, tpl in enumerate(self.tile_tpl):
            res = cv2.matchTemplate(gray[y_from:], tpl, cv2.TM_CCOEFF_NORMED)
            peaks: list[tuple[int, int]] = []
            while True:
                _, mv, _, (px, py) = cv2.minMaxLoc(res)
                if mv < 0.8:
                    break
                peaks.append((px, py + y_from))
                res[max(0, py - 20):py + 21, max(0, px - 40):px + 41] = -1
            taken = {(px, py) for px, py in peaks}
            for px, py in peaks:
                self._paste_tile(out, frame, i, px, py)
                for nx in (px - t, px + t):          # partial tiles at the ends of a clip
                    if any(abs(nx - qx) < 10 and abs(py - qy) < 5 for qx, qy in taken):
                        continue
                    xa, xb = max(0, nx), min(W, nx + t)
                    if xb - xa < 3:
                        continue
                    f = frame[py:py + t, xa:xb].astype(np.float32)
                    tpl_c = self.tile_tpl_rgb[i][:, xa - nx:xb - nx]
                    col_ok = np.zeros(t, bool)
                    col_ok[xa - nx:xb - nx] = np.abs(f - tpl_c).mean(axis=(0, 2)) < 22
                    if col_ok.sum() >= 3:
                        self._paste_tile(out, frame, i, nx, py, col_ok)


INTRO_RECT = (68, 94, 508, 877)   # sample result video in the intro
WATERMARK = (420, 680, 520, 790)  # keep the creator's watermark pixels here
DUST_FROM = 253.0                 # the dust overlay is on screen from here


def patch() -> None:
    """--patch <tutorial> <photo1> <photo2> <current.mp4> <out.mp4> t0-t1 [t0-t1 ...]
    Re-process only the given time ranges (with the blurred-frame fallback) and keep the rest."""
    tutorial, photo1, photo2, current, out_path = sys.argv[2:7]
    ranges, forced = [], []
    for arg in sys.argv[7:]:
        span, _, at = arg.partition("@")
        a0, b0 = (float(v) for v in span.split("-"))
        (forced if at else ranges).append((a0, b0, float(at)) if at else (a0, b0))
    rep = Replacer(tutorial, (photo1, photo2))
    rep.setup_tiles()
    rep.hold = 60
    fps = 30
    dec_o = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", tutorial, "-f", "rawvideo",
                              "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    dec_c = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", current, "-f", "rawvideo",
                              "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                            "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-i", tutorial,
                            "-map", "0:v", "-map", "1:a?", "-c:v", "libx264", "-preset", "medium",
                            "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", "-shortest", out_path],
                           stdin=subprocess.PIPE)
    n, changed = 0, 0
    while True:
        ro, rc = dec_o.stdout.read(W * H * 3), dec_c.stdout.read(W * H * 3)
        if len(ro) < W * H * 3 or len(rc) < W * H * 3:
            break
        t = n / fps
        out_raw = rc
        force = next((x for x in forced if x[0] <= t <= x[1]), None)
        if force is not None:
            frame = np.frombuffer(ro, np.uint8).reshape(H, W, 3).copy()
            if force not in rep.forced_cache:
                rep.forced_cache[force] = rep.register(read_frame_at(tutorial, force[2]))
            found = rep.forced_cache[force]
            if found is not None:
                out = rep.composite(frame, found[0], found[1], force=True)
                if out is not frame:
                    out = out.copy()
                    rep.replace_tiles(frame, out)
                    out_raw = out.tobytes()
                    changed += 1
        elif any(a <= t <= b for a, b in ranges):
            frame = np.frombuffer(ro, np.uint8).reshape(H, W, 3).copy()
            rep.dust_on = t >= DUST_FROM
            out = rep.process(frame, blur_fallback=True)
            if out is not frame:
                out = out.copy()
                rep.replace_tiles(frame, out)
                out_raw = out.tobytes()
                changed += 1
        enc.stdin.write(out_raw)
        n += 1
    enc.stdin.close()
    enc.wait()
    print("patched", changed, "of", n, flush=True)


def main() -> None:
    if sys.argv[1] == "--patch":
        patch()
        return
    tutorial, photo1, photo2, result, out_path = sys.argv[1:6]
    rep = Replacer(tutorial, (photo1, photo2))
    rep.setup_tiles()
    fps = 30
    dec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", tutorial, "-f", "rawvideo",
                            "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    res = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", result, "-vf",
                            f"scale={INTRO_RECT[2] - INTRO_RECT[0]}:{INTRO_RECT[3] - INTRO_RECT[1]}",
                            "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                            "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-i", tutorial,
                            "-map", "0:v", "-map", "1:a?", "-c:v", "libx264", "-preset", "medium",
                            "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", "-shortest", out_path],
                           stdin=subprocess.PIPE)
    iw, ih = INTRO_RECT[2] - INTRO_RECT[0], INTRO_RECT[3] - INTRO_RECT[1]
    last_res = None
    stats = {"intro": 0, "photo": 0, "kept": 0}
    n = 0
    in_intro = True
    while True:
        raw = dec.stdout.read(W * H * 3)
        if len(raw) < W * H * 3:
            break
        frame = np.frombuffer(raw, np.uint8).reshape(H, W, 3).copy()
        t = n / fps
        if in_intro and frame[60:80, 250:350].mean() < 150:
            in_intro = False
        if in_intro:
            rb = res.stdout.read(iw * ih * 3)
            if len(rb) == iw * ih * 3:
                last_res = np.frombuffer(rb, np.uint8).reshape(ih, iw, 3)
            out = frame.copy()
            if last_res is not None:
                x0, y0, x1, y1 = INTRO_RECT
                orig = frame[y0:y1, x0:x1].copy()
                out[y0:y1, x0:x1] = last_res
                wx0, wy0, wx1, wy1 = WATERMARK
                o = orig[wy0 - y0:wy1 - y0, max(wx0, x0) - x0:min(wx1, x1) - x0].astype(np.int16)
                mark = (o.min(axis=2) > 200) | ((o.max(axis=2) - o.min(axis=2)) > 110)
                mark = cv2.dilate(mark.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                tgt = out[wy0:wy1, max(wx0, x0):min(wx1, x1)]
                tgt[mark] = frame[wy0:wy1, max(wx0, x0):min(wx1, x1)][mark]
            stats["intro"] += 1
        else:
            rep.dust_on = t >= DUST_FROM
            out = rep.process(frame)
            if out is frame:
                out = frame.copy()
                stats["kept"] += 1
            else:
                stats["photo"] += 1
            rep.replace_tiles(frame, out)
        enc.stdin.write(out.tobytes())
        n += 1
        if n % 300 == 0:
            print(f"{t:6.1f}s  {stats}", flush=True)
    enc.stdin.close()
    enc.wait()
    res.stdout.close()
    print("done", n, stats, flush=True)


if __name__ == "__main__":
    main()

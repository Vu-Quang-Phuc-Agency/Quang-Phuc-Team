"""
Cut one still per tutorial step: the frame in the middle of each subtitle cue (the on-screen caption
is visible there), plus one frame of the intro result.

    python tools/lesson-builder/cut_steps.py <video.mp4> <subtitles.srt> <out folder>

Writes 00-ket-qua.jpg, buoc-01.jpg ... and danh-sach.md (step, time, caption).
"""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path


def parse_srt(text: str) -> list[tuple[float, float, str]]:
    def sec(s: str) -> float:
        h, m, rest = s.split(":")
        return int(h) * 3600 + int(m) * 60 + float(rest.replace(",", "."))

    cues = []
    for block in re.split(r"\n\s*\n", text.strip()):
        lines = [x.strip() for x in block.strip().splitlines()]
        if len(lines) < 3 or "-->" not in lines[1]:
            continue
        a, b = (x.strip() for x in lines[1].split("-->"))
        cues.append((sec(a), sec(b), " ".join(lines[2:])))
    return cues


def grab(video: str, t: float, out: Path) -> None:
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1",
                    "-q:v", "2", str(out)], check=True)


def main() -> None:
    video, srt, out_dir = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)
    cues = parse_srt(srt.read_text(encoding="utf-8-sig"))
    grab(video, 8.0, out_dir / "00-ket-qua.jpg")
    rows = ["| Ảnh | Thời điểm | Hướng dẫn |", "|---|---|---|", "| 00-ket-qua.jpg | 0:08 | Kết quả video |"]
    for i, (a, b, text) in enumerate(cues, 1):
        t = a + (b - a) * 0.6
        name = f"buoc-{i:02d}.jpg"
        grab(video, t, out_dir / name)
        rows.append(f"| {name} | {int(t // 60)}:{t % 60:04.1f} | {text} |")
    (out_dir / "danh-sach.md").write_text("# Khung hình từng bước\n\n" + "\n".join(rows) + "\n",
                                          encoding="utf-8")
    print("ok", len(cues) + 1, "frames")


if __name__ == "__main__":
    main()

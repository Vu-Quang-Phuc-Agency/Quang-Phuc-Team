/**
 * Pure helpers for turning a trend video into a browser-safe MP4 (docs/04-architecture.md §3.1.1).
 * About half of CapCut previews are HEVC, which many browsers play as sound over a frozen frame.
 */

/** Video codec name from `ffmpeg -i <file>` output, e.g. "h264" or "hevc". Null when no video stream. */
export function videoCodecFromProbe(stderr: string): string | null {
  const match = stderr.match(/Stream #\d+:\d+[^\n]*?: Video: ([a-z0-9_]+)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

/** H.264 only needs repackaging (moov atom first, so playback starts at once); anything else is re-encoded. */
export function ffmpegArgs(codec: string, input: string, output: string): string[] {
  const head = ["-hide_banner", "-loglevel", "error", "-y", "-i", input, "-map", "0:v:0", "-map", "0:a:0?"];
  const tail = ["-movflags", "+faststart", "-f", "mp4", output];
  if (codec === "h264") return [...head, "-c", "copy", ...tail];
  return [
    ...head,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "26",
    // Cap the bitrate so busy clips stay light on mobile data (~2 Mbps, like CapCut's own H.264 previews).
    "-maxrate",
    "2000k",
    "-bufsize",
    "4000k",
    "-pix_fmt",
    "yuv420p",
    // One thread keeps the shared 2-core VPS responsive while a video converts.
    "-threads",
    "1",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    ...tail,
  ];
}

/** One still frame, the most typical of the first two seconds. */
export function frameArgs(input: string, output: string): string[] {
  const head = ["-hide_banner", "-loglevel", "error", "-y"];
  // `thumbnail` skips odd frames, so a fade-in does not give a black cover.
  return [...head, "-i", input, "-vf", "thumbnail=60", "-frames:v", "1", "-q:v", "3", "-threads", "1", output];
}

/** Download tries per trend before the card stops waiting for a video. */
export const MAX_VIDEO_ATTEMPTS = 3;

/** Storage key of a trend's saved video. */
export function trendVideoKey(trendId: string): string {
  return `trend/${trendId}.mp4`;
}

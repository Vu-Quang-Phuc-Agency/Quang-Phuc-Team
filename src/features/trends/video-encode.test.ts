import { describe, expect, it } from "vitest";
import { ffmpegArgs, trendVideoKey, videoCodecFromProbe } from "./video-encode";

const HEVC = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'a.mp4':
  Duration: 00:00:25.15, start: 0.000000, bitrate: 125 kb/s
  Stream #0:0[0x1](und): Video: hevc (Main) (hvc1 / 0x31637668), yuv420p(tv), 720x1280, 51 kb/s, 30 fps
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, stereo, fltp, 64 kb/s`;

describe("trend video encoding", () => {
  it("reads the video codec from ffmpeg output", () => {
    expect(videoCodecFromProbe(HEVC)).toBe("hevc");
    expect(videoCodecFromProbe(HEVC.replace("hevc (Main)", "h264 (High)"))).toBe("h264");
    expect(videoCodecFromProbe("Stream #0:0: Audio: aac")).toBeNull();
  });

  it("copies H.264 and re-encodes everything else, always with faststart", () => {
    const copy = ffmpegArgs("h264", "in", "out");
    expect(copy).toContain("copy");
    expect(copy).not.toContain("libx264");
    const encode = ffmpegArgs("hevc", "in", "out");
    expect(encode).toEqual(expect.arrayContaining(["libx264", "yuv420p", "aac", "+faststart"]));
    expect(encode.at(-1)).toBe("out");
  });

  it("keeps saved videos under the trend folder", () => {
    expect(trendVideoKey("abc")).toBe("trend/abc.mp4");
  });
});

import { describe, expect, it } from "vitest";
import { describeUserAgent } from "./user-agent";

const WINDOWS_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const SAMSUNG_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36";
const MAC_FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0";
const WINDOWS_EDGE =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const IPAD =
  "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const ANDROID_ZALO =
  "Mozilla/5.0 (Linux; Android 13; SM-A536E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Mobile Safari/537.36 Zalo/23.12.01";

describe("describeUserAgent", () => {
  it("labels desktop browsers", () => {
    expect(describeUserAgent(WINDOWS_CHROME)).toEqual({ kind: "desktop", label: "Chrome trên Windows" });
    expect(describeUserAgent(MAC_FIREFOX)).toEqual({ kind: "desktop", label: "Firefox trên macOS" });
    expect(describeUserAgent(WINDOWS_EDGE)).toEqual({ kind: "desktop", label: "Edge trên Windows" });
  });

  it("labels mobile and tablet devices", () => {
    expect(describeUserAgent(IPHONE_SAFARI)).toEqual({ kind: "mobile", label: "Safari trên iOS" });
    expect(describeUserAgent(SAMSUNG_ANDROID)).toEqual({ kind: "mobile", label: "Samsung Internet trên Android" });
    expect(describeUserAgent(ANDROID_ZALO)).toEqual({ kind: "mobile", label: "Zalo trên Android" });
    expect(describeUserAgent(IPAD)).toEqual({ kind: "tablet", label: "Safari trên iOS" });
  });

  it("falls back for missing or unknown agents", () => {
    expect(describeUserAgent(null)).toEqual({ kind: "desktop", label: "Thiết bị không xác định" });
    expect(describeUserAgent("curl/8.7.1")).toEqual({ kind: "desktop", label: "Thiết bị không xác định" });
  });
});

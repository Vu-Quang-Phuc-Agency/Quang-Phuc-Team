export type DeviceKind = "mobile" | "tablet" | "desktop";

export type DeviceInfo = { kind: DeviceKind; label: string };

const UNKNOWN = "Thiết bị không xác định";

/** Turns a raw User-Agent into a short Vietnamese label, e.g. "Chrome trên Windows". */
export function describeUserAgent(userAgent: string | null | undefined): DeviceInfo {
  if (!userAgent) return { kind: "desktop", label: UNKNOWN };

  const kind: DeviceKind = /iPad|Tablet|PlayBook|Silk/i.test(userAgent)
    ? "tablet"
    : /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(userAgent)
      ? "mobile"
      : "desktop";

  const os = /iPhone|iPad|iPod/i.test(userAgent)
    ? "iOS"
    : /Android/i.test(userAgent)
      ? "Android"
      : /Windows/i.test(userAgent)
        ? "Windows"
        : /Mac OS X|Macintosh/i.test(userAgent)
          ? "macOS"
          : /Linux/i.test(userAgent)
            ? "Linux"
            : "";

  const browser = /Edg\//i.test(userAgent)
    ? "Edge"
    : /SamsungBrowser/i.test(userAgent)
      ? "Samsung Internet"
      : /Zalo/i.test(userAgent)
        ? "Zalo"
        : /FBAN|FBAV/i.test(userAgent)
          ? "Facebook"
          : /Instagram/i.test(userAgent)
            ? "Instagram"
            : /OPR\//i.test(userAgent)
              ? "Opera"
              : /CriOS|Chrome\//i.test(userAgent)
                ? "Chrome"
                : /FxiOS|Firefox\//i.test(userAgent)
                  ? "Firefox"
                  : /Safari\//i.test(userAgent)
                    ? "Safari"
                    : "";

  return {
    kind,
    label: browser && os ? `${browser} trên ${os}` : browser || os || UNKNOWN,
  };
}

import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/copy";

/** Web app manifest: lets members add the team app to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "QP Team",
    description: "Cổng nội bộ của team edit CapCut Quang Phúc",
    start_url: "/overview",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F7F2",
    theme_color: "#1BC8DC",
    lang: "vi",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hướng dẫn Edit", short_name: "Hướng dẫn", url: "/guides" },
      { name: "Xem trend", short_name: "Trend", url: "/trends" },
      { name: "Tải TikTok", short_name: "Tải", url: "/download" },
    ],
  };
}

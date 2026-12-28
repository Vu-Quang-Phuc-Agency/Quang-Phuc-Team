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
    background_color: "#0B0B0F",
    theme_color: "#0B0B0F",
    lang: "vi",
    icons: [
      { src: "/icons/qp-192-v2.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/qp-512-v2.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/qp-maskable-512-v2.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hướng dẫn Edit", short_name: "Hướng dẫn", url: "/guides" },
      { name: "Xem trend", short_name: "Trend", url: "/trends" },
      { name: "Tải TikTok & Instagram", short_name: "Tải", url: "/download" },
    ],
  };
}

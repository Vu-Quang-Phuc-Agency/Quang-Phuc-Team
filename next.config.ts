import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" });
}

const staticAssetHeaders = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];

const nextConfig: NextConfig = {
  // Internal app: every page is per-user and dynamic, so Cache Components is off for now.
  poweredByHeader: false,
  // Docker/VPS builds use the self-contained server; Vercel keeps its own output.
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  typedRoutes: true,
  // Uploads and local working folders are never part of the server build.
  outputFileTracingExcludes: {
    "/*": [
      "./storage/**/*",
      "./content/**/*",
      "./docs/**/*",
      "./e2e/**/*",
      "./tools/**/*",
      "./deploy/**/*",
      "./.git/**/*",
    ],
  },
  // sharp loads these libraries by itself at run time, so the build cannot see that they are needed.
  outputFileTracingIncludes: {
    "/*": ["./node_modules/.pnpm/@img+sharp-*/node_modules/@img/sharp-*/lib/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 604800,
  },
  experimental: {
    optimizePackageImports: ["radix-ui"],
    // Going back to a page opened moments ago shows it at once; TanStack Query refreshes the lists.
    staleTimes: { dynamic: 30, static: 300 },
    // The AI chat sends up to 6 shrunk sample pictures in one message (about 3.5 MB at most).
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      { source: "/brand/:path*", headers: staticAssetHeaders },
      { source: "/icons/:path*", headers: staticAssetHeaders },
      { source: "/splash/:path*", headers: staticAssetHeaders },
    ];
  },
  async redirects() {
    return [
      { source: "/dang-nhap", destination: "/login", permanent: true },
      { source: "/doi-mat-khau", destination: "/change-password", permanent: true },
      // Old Vietnamese URLs → English routes (keep bookmarks and shared links working).
      { source: "/tong-quan", destination: "/overview", permanent: false },
      { source: "/hoan-thien-ho-so", destination: "/onboarding", permanent: false },
      { source: "/tim-kiem", destination: "/search", permanent: false },
      { source: "/toi/bao-mat", destination: "/profile/security", permanent: false },
      { source: "/toi", destination: "/profile", permanent: false },
      { source: "/viec", destination: "/tasks", permanent: false },
      { source: "/hoc", destination: "/learn", permanent: false },
      { source: "/hoc/:slug", destination: "/learn/:slug", permanent: false },
      { source: "/huong-dan", destination: "/guides", permanent: false },
      { source: "/huong-dan/:id", destination: "/guides/:id", permanent: false },
      { source: "/tu-lieu", destination: "/materials", permanent: false },
      { source: "/tu-lieu/:id", destination: "/materials/:id", permanent: false },
      { source: "/kien-thuc", destination: "/articles", permanent: false },
      { source: "/kien-thuc/:slug", destination: "/articles/:slug", permanent: false },
      { source: "/trend", destination: "/trends", permanent: false },
      { source: "/tai", destination: "/download", permanent: false },
      { source: "/quan-tri", destination: "/admin", permanent: false },
      { source: "/quan-tri/bai-hoc/moi", destination: "/admin/lessons/new", permanent: false },
      { source: "/quan-tri/bai-hoc/:id", destination: "/admin/lessons/:id", permanent: false },
      { source: "/quan-tri/bai-hoc", destination: "/admin/lessons", permanent: false },
      { source: "/quan-tri/lo-trinh", destination: "/admin/levels", permanent: false },
      { source: "/quan-tri/huong-dan/moi", destination: "/admin/guides/new", permanent: false },
      { source: "/quan-tri/huong-dan/:id", destination: "/admin/guides/:id", permanent: false },
      { source: "/quan-tri/huong-dan", destination: "/admin/guides", permanent: false },
      { source: "/quan-tri/tu-lieu/moi", destination: "/admin/materials/new", permanent: false },
      { source: "/quan-tri/tu-lieu/:id", destination: "/admin/materials/:id", permanent: false },
      { source: "/quan-tri/tu-lieu", destination: "/admin/materials", permanent: false },
      { source: "/quan-tri/kien-thuc/moi", destination: "/admin/articles/new", permanent: false },
      { source: "/quan-tri/kien-thuc/:id", destination: "/admin/articles/:id", permanent: false },
      { source: "/quan-tri/kien-thuc", destination: "/admin/articles", permanent: false },
      { source: "/quan-tri/trend", destination: "/admin/trends", permanent: false },
      { source: "/quan-tri/thanh-vien/:id", destination: "/admin/members/:id", permanent: false },
      { source: "/quan-tri/thanh-vien", destination: "/admin/members", permanent: false },
      { source: "/quan-tri/tien-do", destination: "/admin/progress", permanent: false },
      { source: "/quan-tri/giao-viec", destination: "/admin/tasks", permanent: false },
      { source: "/quan-tri/bao-loi", destination: "/admin/reports", permanent: false },
      { source: "/quan-tri/tai-xuong", destination: "/admin/downloads", permanent: false },
      { source: "/quan-tri/cai-dat", destination: "/admin/settings", permanent: false },
    ];
  },
};

export default nextConfig;

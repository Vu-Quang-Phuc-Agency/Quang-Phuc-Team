import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { env } from "@/lib/env";
import { DEFAULT_SEO_SETTINGS, getSeoSettings } from "@/lib/settings";
import { Providers } from "./providers";
import "@/styles/tokens.css";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const startupImages = [
  {
    url: "/splash/qp-splash-v2-1320x2868.png",
    media: "(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-1290x2796.png",
    media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-1206x2622.png",
    media: "(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-1179x2556.png",
    media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-1170x2532.png",
    media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-1284x2778.png",
    media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-1125x2436.png",
    media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)",
  },
  {
    url: "/splash/qp-splash-v2-828x1792.png",
    media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)",
  },
];

function toBaseUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : undefined;
  } catch {
    return undefined;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings().catch(() => DEFAULT_SEO_SETTINGS);

  return {
    metadataBase: toBaseUrl(seo.siteUrl || env.BETTER_AUTH_URL),
    applicationName: seo.siteName,
    title: { default: seo.siteName, template: `%s · ${seo.siteName}` },
    description: "Cổng nội bộ của team edit CapCut Quang Phúc",
    robots: { index: false, follow: false },
    verification: seo.googleVerification ? { google: seo.googleVerification } : undefined,
    icons: {
      icon: [
        { url: "/icons/qp-192-v2.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/qp-512-v2.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/qp-apple-touch-v2.png", sizes: "180x180", type: "image/png" }],
    },
    appleWebApp: {
      capable: true,
      title: "QP Team",
      statusBarStyle: "black-translucent",
      startupImage: startupImages,
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#0B0B0F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" className={beVietnam.variable}>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}

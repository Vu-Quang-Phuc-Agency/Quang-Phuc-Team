import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Backdrop, Grain } from "@/features/landing/components/backdrop";
import { Hero } from "@/features/landing/components/hero";
import { LandingMotionRoot, ScrollProgress } from "@/features/landing/components/motion";
import { QuickContact } from "@/features/landing/components/quick-contact";
import { SiteFooter } from "@/features/landing/components/site-footer";
import { SiteHeader } from "@/features/landing/components/site-header";
import { StepOne } from "@/features/landing/components/step-one";
import { StepTwo } from "@/features/landing/components/step-two";
import { Support } from "@/features/landing/components/support";
import { getSession } from "@/lib/session";
import {
  DEFAULT_SEO_SETTINGS,
  DEFAULT_TEAM_SETTINGS,
  getContactUrl,
  getSeoSettings,
  getTeamSettings,
} from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Home page only (design system §11); the app keeps Be Vietnam Pro. */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings().catch(() => DEFAULT_SEO_SETTINGS);
  const keywords = seo.keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  const image = seo.image || "/brand/og-image-v2.png";

  return {
    title: { absolute: seo.title },
    description: seo.description,
    keywords,
    alternates: { canonical: "/" },
    robots: { index: true, follow: true },
    openGraph: {
      title: seo.title,
      description: seo.description,
      siteName: seo.siteName,
      type: "website",
      locale: "vi_VN",
      images: [{ url: image, alt: seo.siteName }],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [image],
    },
  };
}

export default async function LandingPage() {
  const [session, contactUrl, team] = await Promise.all([
    getSession().catch(() => null),
    getContactUrl().catch(() => ""),
    getTeamSettings().catch(() => DEFAULT_TEAM_SETTINGS),
  ]);

  return (
    <LandingMotionRoot>
      <main className={`${jakarta.className} relative isolate min-h-dvh overflow-x-clip bg-bg`}>
        <Backdrop />
        <ScrollProgress />
        <SiteHeader signedIn={Boolean(session)} />
        <Hero referralCode={team.referralCode} zaloUrl={team.zaloUrl} zaloGroupUrl={team.zaloGroupUrl} />
        <StepOne />
        <StepTwo referralCode={team.referralCode} />
        <Support zaloUrl={team.zaloUrl} zaloGroupUrl={team.zaloGroupUrl} />
        <SiteFooter />
        <QuickContact
          contactUrl={contactUrl}
          facebookUrl={team.facebookUrl}
          zaloUrl={team.zaloUrl}
          threadsUrl={team.threadsUrl}
        />
        <Grain />
      </main>
    </LandingMotionRoot>
  );
}

import type { Metadata } from "next";
import { QuickContact } from "@/features/landing/components/quick-contact";
import { SignupGuide } from "@/features/landing/components/signup-guide";
import { SiteFooter } from "@/features/landing/components/site-footer";
import { SiteHeader } from "@/features/landing/components/site-header";
import { getSession } from "@/lib/session";
import {
  DEFAULT_SEO_SETTINGS,
  DEFAULT_TEAM_SETTINGS,
  getContactUrl,
  getSeoSettings,
  getTeamSettings,
} from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings().catch(() => DEFAULT_SEO_SETTINGS);
  const keywords = seo.keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  const image = seo.image || "/brand/logo-full.png";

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
    <main className="min-h-dvh bg-bg">
      <SiteHeader signedIn={Boolean(session)} />
      <SignupGuide referralCode={team.referralCode} zaloUrl={team.zaloUrl} zaloGroupUrl={team.zaloGroupUrl} />
      <SiteFooter />
      <QuickContact
        contactUrl={contactUrl}
        facebookUrl={team.facebookUrl}
        zaloUrl={team.zaloUrl}
        threadsUrl={team.threadsUrl}
      />
    </main>
  );
}

import type { Metadata } from "next";
import { Hero } from "@/features/landing/components/hero";
import { LandingEffects } from "@/features/landing/components/landing-effects";
import { QuickContact } from "@/features/landing/components/quick-contact";
import { Reveal } from "@/features/landing/components/reveal";
import {
  CapCutIntroSection,
  ComparisonSection,
  CtaSection,
  FaqSection,
  FeaturesSection,
  TeamJoinSection,
  WorkflowSection,
} from "@/features/landing/components/sections";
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
  const signedIn = Boolean(session);
  const heroContactUrl = contactUrl || team.zaloUrl || team.facebookUrl || "/thongtin";

  return (
    <main className="relative isolate min-h-dvh overflow-x-clip bg-bg">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[860px] overflow-hidden">
        <div className="absolute -top-40 -left-32 size-[36rem] rounded-full bg-brand/15 blur-3xl" />
        <div className="absolute top-1/4 -right-40 size-[30rem] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] [background-size:24px_24px] opacity-40" />
      </div>

      <SiteHeader signedIn={signedIn} />
      <Hero signedIn={signedIn} contactUrl={heroContactUrl} />
      <Reveal>
        <TeamJoinSection
          agcCode={team.agcCode}
          referralCode={team.referralCode}
          threadsUrl={team.threadsUrl}
          contactUrl={contactUrl}
          facebookUrl={team.facebookUrl}
          zaloUrl={team.zaloUrl}
        />
      </Reveal>
      <Reveal>
        <CapCutIntroSection />
      </Reveal>
      <Reveal>
        <FeaturesSection />
      </Reveal>
      <Reveal>
        <WorkflowSection />
      </Reveal>
      <Reveal>
        <ComparisonSection />
      </Reveal>
      <Reveal>
        <FaqSection />
      </Reveal>
      <Reveal>
        <CtaSection signedIn={signedIn} contactUrl={contactUrl} />
      </Reveal>
      <Reveal>
        <SiteFooter signedIn={signedIn} contactUrl={contactUrl} />
      </Reveal>
      <LandingEffects />
      <QuickContact
        contactUrl={contactUrl}
        facebookUrl={team.facebookUrl}
        zaloUrl={team.zaloUrl}
        threadsUrl={team.threadsUrl}
      />
    </main>
  );
}

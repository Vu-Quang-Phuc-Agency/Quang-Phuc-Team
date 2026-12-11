import type { Metadata } from "next";
import { Hero } from "@/features/landing/components/hero";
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
import { DEFAULT_TEAM_SETTINGS, getContactUrl, getTeamSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "CapCut là gì? Cẩm nang dựng video ngắn & gia nhập team AGC · Quang Phúc" },
  description:
    "Phân tích CapCut từ A–Z và hướng dẫn gia nhập team AGC Quang Phúc: mã AGC, mã giới thiệu, quy trình đăng ký Creator, cùng những lưu ý khi dùng CapCut.",
  robots: { index: true, follow: true },
  openGraph: {
    title: "CapCut là gì? Cẩm nang dựng video ngắn & team AGC",
    description:
      "Hiểu CapCut để dựng video nhanh và đúng chuẩn, đồng thời xem cách gia nhập team AGC Quang Phúc. Nội dung bởi Agency Quang Phúc.",
    type: "website",
    locale: "vi_VN",
    images: [{ url: "/brand/logo-full.png", width: 512, height: 512, alt: "Agency Quang Phúc" }],
  },
};

export default async function LandingPage() {
  const [session, contactUrl, team] = await Promise.all([
    getSession().catch(() => null),
    getContactUrl().catch(() => ""),
    getTeamSettings().catch(() => DEFAULT_TEAM_SETTINGS),
  ]);
  const signedIn = Boolean(session);

  return (
    <main className="relative isolate min-h-dvh overflow-x-clip bg-bg">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[860px] overflow-hidden">
        <div className="absolute -top-40 -left-32 size-[36rem] rounded-full bg-brand/15 blur-3xl" />
        <div className="absolute top-1/4 -right-40 size-[30rem] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] [background-size:24px_24px] opacity-40" />
      </div>

      <SiteHeader signedIn={signedIn} />
      <Hero signedIn={signedIn} />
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
      <QuickContact
        contactUrl={contactUrl}
        facebookUrl={team.facebookUrl}
        zaloUrl={team.zaloUrl}
        threadsUrl={team.threadsUrl}
      />
    </main>
  );
}

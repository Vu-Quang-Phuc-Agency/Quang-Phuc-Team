import { ArrowRight, Clapperboard, Layers, LogIn, MessageCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HeroShowcase } from "./hero-showcase";

const QUICK_FACTS = [
  { icon: Layers, label: "Mobile · Desktop · Web" },
  { icon: Sparkles, label: "Phụ đề & hiệu ứng AI" },
  { icon: Clapperboard, label: "Tối ưu cho video dọc" },
];

function heroDelay(delay: number) {
  return { "--hero-delay": `${delay}ms` } as CSSProperties;
}

export function Hero({ signedIn, contactUrl }: { signedIn: boolean; contactUrl: string }) {
  const contactIsExternal = /^https?:/i.test(contactUrl);

  return (
    <section className="relative pb-16 sm:pb-20">
      <div className="mx-auto w-full max-w-[1240px] px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <div className="min-w-0">
            <Badge
              variant="brand"
              className="hero-text-in text-xs max-w-full px-3 py-1.5 leading-5 whitespace-normal"
              style={heroDelay(0)}
            >
              <Clapperboard aria-hidden />
              Cẩm nang CapCut · Team AGC Quang Phúc
            </Badge>

            <h1
              className="hero-text-in mt-6 text-[38px] leading-[1.06] font-bold tracking-[-0.035em] text-balance text-ink sm:text-[50px] lg:text-[58px]"
              style={heroDelay(80)}
            >
              Hiểu CapCut để <span className="text-brand-ink">dựng video nhanh và đúng chuẩn</span>
            </h1>

            <p
              className="hero-text-in sm:text-lg mt-6 max-w-xl text-base leading-7 text-body sm:leading-8"
              style={heroDelay(160)}
            >
              CapCut là gì, mạnh ở đâu và nên dùng thế nào cho video ngắn? Cùng phân tích từ giao diện, tính năng đến
              quy trình dựng hoàn chỉnh — để bạn chọn đúng công cụ và ra video hiệu quả hơn.
            </p>

            <div
              className="mt-8 flex auth-fade-in flex-col gap-3 sm:flex-row sm:items-center"
              style={{ animationDelay: "240ms" }}
            >
              <Button asChild size="lg">
                <a href="#capcut-la-gi">
                  Khám phá CapCut
                  <ArrowRight aria-hidden />
                </a>
              </Button>
              {signedIn ? (
                <Button asChild size="lg" variant="secondary">
                  <Link href="/overview">
                    <LogIn aria-hidden />
                    Vào ứng dụng
                  </Link>
                </Button>
              ) : (
                <Button asChild size="lg" variant="secondary">
                  <a
                    href={contactUrl}
                    target={contactIsExternal ? "_blank" : undefined}
                    rel={contactIsExternal ? "noreferrer" : undefined}
                  >
                    <MessageCircle aria-hidden />
                    Liên hệ ngay
                  </a>
                </Button>
              )}
            </div>

            <ul
              className="mt-9 flex auth-fade-in flex-wrap items-center gap-x-5 gap-y-3"
              style={{ animationDelay: "320ms" }}
            >
              {QUICK_FACTS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-1.5 text-caption text-muted">
                  <Icon className="size-4 text-brand-ink" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex w-full min-w-0 justify-center lg:justify-end">
            <HeroShowcase />
          </div>
        </div>
      </div>
    </section>
  );
}

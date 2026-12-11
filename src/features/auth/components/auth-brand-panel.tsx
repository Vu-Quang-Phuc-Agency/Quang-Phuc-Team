"use client";
import { Clapperboard, Gauge, TrendingUp, Users } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";
import { useLanguage } from "./language-provider";

const COPY = {
  vi: {
    badge: "CapCut Agency",
    title: ["Cùng Agency Quang Phúc", "kiến tạo nội dung đỉnh cao"],
    description: "Quản lý agency dễ dàng hơn, phát triển mạnh mẽ hơn.",
    benefits: [
      { title: "Quản lý hiệu quả", description: "Theo dõi tiến độ dễ dàng." },
      { title: "Phát triển đội ngũ", description: "Cùng nhau lớn mạnh." },
      { title: "Tăng trưởng vượt bậc", description: "Đạt mục tiêu nhanh hơn." },
    ],
  },
  en: {
    badge: "CapCut Agency",
    title: ["Together with Quang Phúc Agency", "create top-tier content"],
    description: "Manage your agency more easily and grow stronger.",
    benefits: [
      { title: "Efficient management", description: "Track progress effortlessly." },
      { title: "Team development", description: "Grow stronger together." },
      { title: "Breakout growth", description: "Reach your goals faster." },
    ],
  },
} as const;

const BENEFIT_ICONS = [
  { icon: Gauge, tone: "brand" as const },
  { icon: Users, tone: "deep" as const },
  { icon: TrendingUp, tone: "soft" as const },
];

export function AuthBrandPanel({ className }: { className?: string }) {
  const { lang } = useLanguage();
  const copy = COPY[lang];

  return (
    <section className={className} aria-label={copy.badge}>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-tint px-3 py-1 text-caption font-semibold text-brand-ink 2xl:px-4 2xl:py-1.5 2xl:text-sm">
        <Clapperboard className="size-3.5 2xl:size-4" strokeWidth={2} aria-hidden />
        {copy.badge}
      </span>

      <h2 className="mt-5 text-display font-bold tracking-[-0.02em] text-ink min-[1920px]:text-[42px] min-[1920px]:leading-[52px] 2xl:mt-7 2xl:text-[38px] 2xl:leading-[46px]">
        {copy.title[0]}
        <br />
        <span className="text-brand-ink">{copy.title[1]}</span>
      </h2>
      <p className="2xl:text-lg mt-4 max-w-sm text-base text-body 2xl:mt-5 2xl:max-w-md">{copy.description}</p>

      <ul className="mt-8 flex flex-col gap-5 2xl:mt-10 2xl:gap-6">
        {copy.benefits.map((benefit, index) => {
          const { icon, tone } = BENEFIT_ICONS[index];
          return (
            <li key={benefit.title} className="flex items-start gap-3.5 2xl:gap-4">
              <IconTile icon={icon} tone={tone} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink 2xl:text-base">{benefit.title}</p>
                <p className="mt-0.5 text-sm text-body 2xl:text-[15px]">{benefit.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

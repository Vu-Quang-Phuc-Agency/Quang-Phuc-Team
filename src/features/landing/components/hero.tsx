"use client";
import {
  ArrowDown,
  ArrowRight,
  Clapperboard,
  LifeBuoy,
  MessageCircle,
  MousePointerClick,
  PlayCircle,
  Search,
  Send,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { CopyChip } from "./copy-chip";
import { CtaLink } from "./cta-link";
import { LANDING_CONTAINER } from "./landing-layout";
import { EASE_OUT, Lift, SPRING_SOFT, Stagger, StaggerItem } from "./motion";

export type ContactLinks = { zaloUrl: string; zaloGroupUrl: string };

const TITLE_LEAD = ["Đăng", "ký", "làm"];
const TITLE_HIGHLIGHT = ["nhà", "sáng", "tạo", "mẫu", "CapCut"];
const TITLE_TAIL = ["cùng", "Agency", "Quang", "Phúc"];

const HIGHLIGHTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Clapperboard, title: "Đăng ký trong CapCut", text: "Làm ngay trên điện thoại, không cần phần mềm khác." },
  { icon: PlayCircle, title: "Có video hướng dẫn", text: "Xem lại từng thao tác tìm đại lý, bấm là tua tới." },
  { icon: LifeBuoy, title: "Team hỗ trợ", text: "Bước nào chưa hiểu, nhắn Zalo là có người chỉ." },
];

const ROADMAP: { href: string; title: string; text: string; icon: LucideIcon }[] = [
  { href: "#buoc-1", title: "Tìm đại lý", text: "Tìm tài khoản qphucs, mở mục Đại lý", icon: Search },
  {
    href: "#buoc-2",
    title: "Kiểm tra form",
    text: "Form mở thì điền, chưa mở thì làm nhiệm vụ",
    icon: MousePointerClick,
  },
  { href: "#ho-tro", title: "Chờ team phản hồi", text: "Team liên hệ lại qua Zalo của bạn", icon: Send },
];

function Word({ children, index, className }: { children: string; index: number; className?: string }) {
  return (
    <span className="-mt-[0.22em] inline-block overflow-hidden pt-[0.22em] pb-[0.12em] align-bottom">
      <motion.span
        className={`inline-block ${className ?? ""}`}
        initial={{ y: "105%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.15 + index * 0.045 }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function AnimatedTitle() {
  const words = [
    ...TITLE_LEAD.map((word) => ({ word, highlight: false })),
    ...TITLE_HIGHLIGHT.map((word) => ({ word, highlight: true })),
    ...TITLE_TAIL.map((word) => ({ word, highlight: false })),
  ];
  return (
    <h1 className="text-[38px] leading-[50px] font-extrabold tracking-[-0.03em] text-ink sm:text-[52px] sm:leading-[66px] lg:text-[64px] lg:leading-[80px]">
      {words.map((item, index) => (
        <span key={`${item.word}-${index}`}>
          <Word index={index} className={item.highlight ? "text-brand" : undefined}>
            {item.word}
          </Word>{" "}
        </span>
      ))}
    </h1>
  );
}

function ReferralCard({ code }: { code: string }) {
  return (
    <motion.div
      id="ma-gioi-thieu"
      className="landing-ring scroll-mt-24 rounded-2xl shadow-overlay"
      initial={{ opacity: 0, y: 30, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...SPRING_SOFT, delay: 0.35 }}
    >
      <div className="landing-ring-inner p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-ink">Mã giới thiệu team</p>
          <span className="rounded-full bg-brand-tint px-2.5 py-1 text-caption font-semibold text-brand-ink">
            Bắt buộc khi điền form
          </span>
        </div>
        <div className="relative mt-5 overflow-hidden rounded-xl border border-dashed border-brand/50 bg-brand-tint/60 px-4 py-5">
          <p
            aria-label={code}
            className="flex justify-center gap-[0.12em] font-mono text-[34px] leading-10 font-bold text-ink select-all sm:text-[42px] sm:leading-[48px]"
          >
            {code.split("").map((char, index) => (
              <motion.span
                key={`${char}-${index}`}
                aria-hidden
                initial={{ opacity: 0, y: 16, rotateX: -80 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ ...SPRING_SOFT, delay: 0.6 + index * 0.05 }}
                className="inline-block"
              >
                {char}
              </motion.span>
            ))}
          </p>
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/10"
            initial={{ x: "0%" }}
            animate={{ x: "450%" }}
            transition={{ duration: 1.4, ease: EASE_OUT, delay: 1.2 }}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-caption text-muted">Nhập đúng từng ký tự khi điền form.</p>
          <CopyChip text={code} label="Chép mã" size="lg" />
        </div>
      </div>
    </motion.div>
  );
}

function Roadmap() {
  return (
    <motion.div
      className="rounded-2xl border border-line bg-card p-5 shadow-card sm:p-7"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_SOFT, delay: 0.5 }}
    >
      <p className="text-sm font-bold text-ink">Lộ trình đăng ký</p>
      <div className="relative mt-5">
        <motion.span
          aria-hidden
          className="absolute top-2 bottom-2 left-[19px] w-px origin-top bg-linear-to-b from-brand via-line to-line"
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 1, ease: EASE_OUT, delay: 0.8 }}
        />
        <Stagger as="ol" onView={false} delay={0.8} gap={0.15} className="relative flex flex-col gap-5">
          {ROADMAP.map((item, index) => (
            <StaggerItem as="li" key={item.href}>
              <a href={item.href} className="group flex gap-3.5">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full border text-brand-ink transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-night [&_svg]:size-4 ${
                    index === 0 ? "border-brand/60 bg-brand-tint" : "border-line bg-surface"
                  }`}
                >
                  <item.icon strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                    {item.title}
                    <ArrowRight
                      className="size-3.5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                      aria-hidden
                    />
                  </span>
                  <span className="block text-caption text-muted">{item.text}</span>
                </span>
              </a>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </motion.div>
  );
}

export function ContactButtons({ zaloUrl, zaloGroupUrl, withGuide = false }: ContactLinks & { withGuide?: boolean }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      {zaloUrl ? (
        <CtaLink href={zaloUrl} external icon={<MessageCircle aria-hidden />}>
          Liên hệ Zalo
        </CtaLink>
      ) : null}
      {zaloGroupUrl ? (
        <CtaLink href={zaloGroupUrl} external variant="secondary" icon={<UsersRound aria-hidden />}>
          Tham gia nhóm Zalo
        </CtaLink>
      ) : null}
      {withGuide ? (
        <CtaLink
          href="#buoc-1"
          variant={zaloUrl || zaloGroupUrl ? "ghost" : "primary"}
          trailing={<ArrowDown aria-hidden />}
        >
          Xem cách đăng ký
        </CtaLink>
      ) : null}
    </div>
  );
}

export function Hero({ referralCode, zaloUrl, zaloGroupUrl }: ContactLinks & { referralCode: string }) {
  return (
    <section className="relative">
      <div
        className={`${LANDING_CONTAINER} grid gap-12 pt-10 pb-16 sm:pt-16 lg:grid-cols-12 lg:gap-14 lg:pt-20 lg:pb-24`}
      >
        <div className="flex flex-col justify-center gap-7 lg:col-span-7">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="inline-flex items-center gap-2 self-start rounded-full border border-brand/30 bg-brand-tint/70 py-1.5 pr-3.5 pl-2 text-caption font-semibold text-brand-ink"
          >
            <span className="relative flex size-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-brand opacity-60" />
              <span className="relative size-2.5 rounded-full bg-brand" />
            </span>
            Agency Quang Phúc · Đang tuyển thành viên
          </motion.span>

          <AnimatedTitle />

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.55 }}
            className="sm:text-lg max-w-xl text-base leading-7 text-body sm:leading-8"
          >
            Team mình là agency Quang Phúc, đang tìm thêm thành viên. Bạn làm theo các bước dưới đây nhé. Bước nào chưa
            hiểu thì nhắn mình, mình hỗ trợ.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.7 }}
          >
            <ContactButtons zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} withGuide />
          </motion.div>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          {referralCode ? <ReferralCard code={referralCode} /> : null}
          <Roadmap />
        </div>

        <Stagger as="ul" onView={false} delay={0.9} gap={0.1} className="grid gap-3 sm:grid-cols-3 lg:col-span-12">
          {HIGHLIGHTS.map((item) => (
            <StaggerItem as="li" key={item.title}>
              <Lift className="flex h-full gap-4 rounded-2xl border border-line bg-card-soft p-5 transition-colors hover:border-brand/40">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-brand/30 bg-brand-tint text-brand-ink [&_svg]:size-5">
                  <item.icon strokeWidth={1.75} aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">{item.title}</p>
                  <p className="mt-1 text-sm text-muted">{item.text}</p>
                </div>
              </Lift>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

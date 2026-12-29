"use client";
import { LogIn } from "lucide-react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { cn } from "@/lib/utils";
import { LANDING_CONTAINER, LANDING_NAV } from "./landing-layout";
import { EASE_OUT, SPRING_SNAPPY } from "./motion";

function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    // Watch the whole <section> around each anchor so the pill stays on while reading that section.
    const pairs = ids
      .map((id) => {
        const anchor = document.getElementById(id);
        return anchor ? { id, el: anchor.closest<HTMLElement>("section") ?? anchor } : null;
      })
      .filter((pair): pair is { id: string; el: HTMLElement } => pair !== null);
    if (pairs.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        const match = visible ? pairs.find((pair) => pair.el === visible.target) : undefined;
        if (match) setActive(match.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    pairs.forEach((pair) => observer.observe(pair.el));
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

const SECTION_IDS = LANDING_NAV.map((item) => item.href.slice(1));

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (value) => setScrolled(value > 12));
  const active = useActiveSection(SECTION_IDS);

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
      className={cn(
        "sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled ? "border-line glass-strong shadow-float" : "border-transparent bg-transparent",
      )}
    >
      <div
        className={cn(
          LANDING_CONTAINER,
          "flex items-center gap-6 transition-[height] duration-300",
          scrolled ? "h-14" : "h-[72px]",
        )}
      >
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <motion.span whileHover={{ rotate: -6, scale: 1.06 }} transition={SPRING_SNAPPY}>
            <BrandMark size="sm" />
          </motion.span>
          <span className="min-w-0">
            <span className="block truncate text-sm leading-tight font-extrabold tracking-[-0.01em] text-ink sm:text-base">
              <span className="sm:hidden">Quang Phúc</span>
              <span className="hidden sm:inline">Agency Quang Phúc</span>
            </span>
            <span className="hidden text-caption font-medium text-muted sm:block">Cấp quyền đăng mẫu CapCut</span>
          </span>
        </Link>

        <nav
          aria-label="Mục trên trang"
          className="ml-auto hidden items-center gap-0.5 rounded-full border border-line bg-card-soft/70 p-1 lg:flex"
        >
          {LANDING_NAV.map((item) => {
            const isActive = active === item.href.slice(1);
            return (
              <a
                key={item.href}
                href={item.href}
                className={cn(
                  "relative rounded-full px-4 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none",
                  isActive ? "text-night" : "text-body hover:text-ink",
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="landing-nav-pill"
                    className="absolute inset-0 rounded-full bg-brand"
                    transition={SPRING_SNAPPY}
                  />
                ) : null}
                <span className="relative">{item.label}</span>
              </a>
            );
          })}
        </nav>

        <motion.div
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          className="ml-auto lg:ml-0"
        >
          <Link
            href={signedIn ? "/overview" : "/login"}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink transition-colors hover:border-brand/50 hover:bg-card-hover focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
          >
            {signedIn ? "Khu vực nội bộ" : "Đăng nhập"}
            <LogIn className="size-4" aria-hidden />
          </Link>
        </motion.div>
      </div>
    </motion.header>
  );
}

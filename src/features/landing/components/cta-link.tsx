"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SPRING_SNAPPY } from "./motion";

const VARIANTS = {
  primary: "bg-brand text-night hover:bg-brand-strong hover:text-white shadow-float",
  secondary: "border border-line bg-card text-ink hover:border-brand/50 hover:bg-card-hover",
  ghost: "text-ink hover:bg-surface",
} as const;

/** Landing call-to-action link with a springy hover/press and a trailing icon that nudges forward. */
export function CtaLink({
  href,
  children,
  icon,
  trailing,
  variant = "primary",
  external = false,
  className,
}: {
  href: string;
  children: ReactNode;
  icon?: ReactNode;
  trailing?: ReactNode;
  variant?: keyof typeof VARIANTS;
  external?: boolean;
  className?: string;
}) {
  return (
    <motion.a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      initial="rest"
      whileHover="hover"
      whileTap={{ scale: 0.97 }}
      animate="rest"
      variants={{ rest: { y: 0 }, hover: { y: -2 } }}
      transition={SPRING_SNAPPY}
      className={cn(
        "group inline-flex h-[52px] items-center justify-center gap-2.5 rounded-full px-6 text-button font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none [&_svg]:size-5 [&_svg]:shrink-0",
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
      {trailing ? (
        <motion.span variants={{ rest: { x: 0 }, hover: { x: 3 } }} transition={SPRING_SNAPPY} className="inline-flex">
          {trailing}
        </motion.span>
      ) : null}
    </motion.a>
  );
}

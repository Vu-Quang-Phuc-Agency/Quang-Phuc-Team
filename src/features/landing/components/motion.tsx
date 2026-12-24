"use client";
import { MotionConfig, motion, useScroll, useSpring, type HTMLMotionProps, type Variants } from "motion/react";
import type { ReactNode } from "react";

/** Shared easing/springs so every landing animation feels like one system (design system §11). */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const SPRING_SOFT = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;
export const SPRING_SNAPPY = { type: "spring", stiffness: 420, damping: 32 } as const;

/** Wraps the page: honours the OS "reduce motion" setting (Motion then keeps only opacity). */
export function LandingMotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24, filter: "blur(6px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.6, ease: EASE_OUT } },
};

/** Fades a block up once when it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  className,
  ...rest
}: { children: ReactNode; delay?: number } & Omit<HTMLMotionProps<"div">, "children">) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      variants={{
        hidden: fadeUp.hidden,
        show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.6, ease: EASE_OUT, delay } },
      }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Parent that staggers its <StaggerItem> children, on mount or when scrolled into view. */
export function Stagger({
  children,
  className,
  gap = 0.08,
  delay = 0,
  onView = true,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  gap?: number;
  delay?: number;
  onView?: boolean;
  as?: "div" | "ul" | "ol";
}) {
  const Tag = motion[as];
  const variants: Variants = { hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } };
  return (
    <Tag
      className={className}
      initial="hidden"
      variants={variants}
      {...(onView
        ? { whileInView: "show", viewport: { once: true, margin: "0px 0px -10% 0px" } }
        : { animate: "show" })}
    >
      {children}
    </Tag>
  );
}

export function StaggerItem({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li" | "span";
}) {
  const Tag = motion[as];
  return (
    <Tag className={className} variants={fadeUp}>
      {children}
    </Tag>
  );
}

/** Card that lifts slightly on hover and presses on tap. */
export function Lift({ children, className, ...rest }: { children: ReactNode } & HTMLMotionProps<"div">) {
  return (
    <motion.div
      className={className}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.985 }}
      transition={SPRING_SNAPPY}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Thin reading-progress line pinned to the top edge. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 });
  return (
    <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-brand" style={{ scaleX }} />
  );
}

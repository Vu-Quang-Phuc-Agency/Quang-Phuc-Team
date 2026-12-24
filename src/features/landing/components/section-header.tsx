"use client";
import { motion } from "motion/react";
import { EASE_OUT } from "./motion";

/** Big numbered section heading shared by the landing steps. */
export function SectionHeader({
  id,
  index,
  eyebrow,
  title,
  description,
}: {
  id: string;
  index: string;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <motion.div
      id={id}
      className="flex scroll-mt-28 flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
    >
      <div className="flex items-start gap-5">
        <motion.span
          variants={{ hidden: { opacity: 0, scale: 0.6, rotate: -8 }, show: { opacity: 1, scale: 1, rotate: 0 } }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="landing-ring flex shrink-0 rounded-2xl shadow-float"
        >
          <span className="landing-ring-inner flex size-14 items-center justify-center font-mono text-h2 font-bold text-brand-ink sm:size-16 sm:text-[26px]">
            {index}
          </span>
        </motion.span>
        <div className="min-w-0">
          <motion.p
            variants={{ hidden: { opacity: 0, x: -12 }, show: { opacity: 1, x: 0 } }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="text-caption font-bold tracking-[0.2em] text-brand-ink uppercase"
          >
            {eyebrow}
          </motion.p>
          <motion.h2
            variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="mt-1.5 text-[30px] leading-[36px] font-extrabold tracking-[-0.025em] text-ink sm:text-[40px] sm:leading-[46px]"
          >
            {title}
          </motion.h2>
        </div>
      </div>
      <motion.p
        variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
        transition={{ duration: 0.6, ease: EASE_OUT }}
        className="max-w-md text-base leading-7 text-body sm:text-right"
      >
        {description}
      </motion.p>
    </motion.div>
  );
}

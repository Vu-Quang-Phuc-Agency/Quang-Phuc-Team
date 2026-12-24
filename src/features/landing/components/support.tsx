"use client";
import { LifeBuoy } from "lucide-react";
import { motion } from "motion/react";
import { ContactButtons, type ContactLinks } from "./hero";
import { LANDING_CONTAINER } from "./landing-layout";
import { SPRING_SOFT } from "./motion";

export function Support({ zaloUrl, zaloGroupUrl }: ContactLinks) {
  const hasLinks = Boolean(zaloUrl || zaloGroupUrl);
  return (
    <section className="relative pb-20 sm:pb-28">
      <div className={LANDING_CONTAINER}>
        <motion.div
          id="ho-tro"
          className="landing-ring scroll-mt-28 rounded-2xl shadow-overlay"
          initial={{ opacity: 0, y: 40, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: "0px 0px -15% 0px" }}
          transition={SPRING_SOFT}
        >
          <div className="landing-ring-inner relative overflow-hidden px-6 py-10 sm:px-10 sm:py-12">
            <div aria-hidden className="landing-grid absolute inset-0 opacity-60" />
            <div aria-hidden className="landing-aura absolute -top-24 -right-24 size-80 rounded-full" />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-5">
                <motion.span
                  className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-night shadow-float [&_svg]:size-7"
                  initial={{ rotate: -20, scale: 0.6 }}
                  whileInView={{ rotate: 0, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.2 }}
                >
                  <LifeBuoy strokeWidth={1.75} aria-hidden />
                </motion.span>
                <div>
                  <h2 className="text-[28px] leading-9 font-extrabold tracking-[-0.02em] text-ink sm:text-[34px] sm:leading-10">
                    Cần hỗ trợ?
                  </h2>
                  <p className="sm:text-lg mt-2 max-w-xl text-base leading-7 text-body">
                    Nhắn team hoặc nhắn mình, mình hướng dẫn thêm từng bước.
                  </p>
                </div>
              </div>
              {hasLinks ? <ContactButtons zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} /> : null}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

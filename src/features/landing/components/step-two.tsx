"use client";
import { CalendarCheck, CircleAlert, CircleCheck, LockOpen, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CopyChip } from "./copy-chip";
import { LANDING_CONTAINER } from "./landing-layout";
import { EASE_OUT, Reveal, SPRING_SOFT, Stagger, StaggerItem } from "./motion";
import { SectionHeader } from "./section-header";

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-sm font-bold text-ink">{children}</code>;
}

function NumberedList({ items, tone }: { items: ReactNode[]; tone: "success" | "warning" }) {
  return (
    <Stagger as="ol" gap={0.06} className="flex flex-col">
      {items.map((item, index) => (
        <StaggerItem
          as="li"
          key={index}
          className="group flex gap-3.5 border-t border-line-soft py-3.5 first:border-t-0 first:pt-0 last:pb-0"
        >
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full border text-caption font-bold transition-transform group-hover:scale-110",
              tone === "success"
                ? "border-success/30 bg-success-tint text-success-ink"
                : "border-warning/30 bg-warning-tint text-warning-ink",
            )}
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1 pt-0.5 text-sm leading-6 text-body">{item}</div>
        </StaggerItem>
      ))}
    </Stagger>
  );
}

function CaseCard({
  tone,
  icon: Icon,
  label,
  title,
  description,
  children,
  delay,
}: {
  tone: "success" | "warning";
  icon: LucideIcon;
  label: string;
  title: string;
  description: string;
  children: ReactNode;
  delay: number;
}) {
  return (
    <Reveal delay={delay} className="h-full">
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className={cn(
          "relative flex h-full flex-col gap-6 overflow-hidden rounded-2xl border bg-card p-6 shadow-card sm:p-8",
          tone === "success" ? "border-success/25" : "border-warning/25",
        )}
      >
        <span
          aria-hidden
          className={cn("absolute inset-x-0 top-0 h-1", tone === "success" ? "bg-success" : "bg-warning")}
        />
        <header className="flex flex-col gap-3 border-b border-line pb-6">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex size-11 items-center justify-center rounded-xl [&_svg]:size-5",
                tone === "success" ? "bg-success-tint text-success-ink" : "bg-warning-tint text-warning-ink",
              )}
            >
              <Icon strokeWidth={1.75} aria-hidden />
            </span>
            <span
              className={cn(
                "text-caption font-bold tracking-[0.16em] uppercase",
                tone === "success" ? "text-success-ink" : "text-warning-ink",
              )}
            >
              {label}
            </span>
          </div>
          <h3 className="text-[26px] leading-8 font-extrabold tracking-[-0.02em] text-ink">{title}</h3>
          <p className="text-sm leading-6 text-body">{description}</p>
        </header>
        {children}
      </motion.article>
    </Reveal>
  );
}

const DAYS = ["Ngày 1", "Ngày 2", "Ngày 3"] as const;

function DayTracker() {
  return (
    <motion.div
      className="grid grid-cols-4 gap-2"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -20% 0px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.28, delayChildren: 0.2 } } }}
    >
      {DAYS.map((day) => (
        <motion.div
          key={day}
          variants={{
            hidden: { opacity: 0.35, y: 8 },
            show: { opacity: 1, y: 0, transition: SPRING_SOFT },
          }}
          className="relative flex flex-col items-center gap-1.5 overflow-hidden rounded-xl border border-line bg-surface px-2 py-3.5"
        >
          <motion.span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-1 origin-left bg-warning"
            variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.5, ease: EASE_OUT } } }}
          />
          <CalendarCheck className="size-5 text-warning-ink" strokeWidth={1.75} aria-hidden />
          <span className="text-caption font-bold text-ink">{day}</span>
        </motion.div>
      ))}
      <motion.div
        variants={{
          hidden: { opacity: 0, scale: 0.7 },
          show: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 320, damping: 16 } },
        }}
        className="flex flex-col items-center gap-1.5 rounded-xl border border-success/40 bg-success-tint px-2 py-3.5"
      >
        <LockOpen className="size-5 text-success-ink" strokeWidth={1.75} aria-hidden />
        <span className="text-caption font-bold text-success-ink">Mở form</span>
      </motion.div>
    </motion.div>
  );
}

export function StepTwo({ referralCode }: { referralCode: string }) {
  return (
    <section className="relative">
      <div className={`${LANDING_CONTAINER} flex flex-col gap-12 py-16 sm:py-24`}>
        <SectionHeader
          id="buoc-2"
          index="02"
          eyebrow="Bước 2"
          title="Kiểm tra form đăng ký"
          description="Mở phần “Đăng ký ngay” và xem màn hình đang ở trường hợp nào."
        />
        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          <CaseCard
            tone="success"
            icon={CircleCheck}
            label="Trường hợp A"
            title="Form đã mở"
            description="Màn hình có tiêu đề “Đăng ký ngay” và các ô nhập. Điền lần lượt:"
            delay={0}
          >
            <NumberedList
              tone="success"
              items={[
                <>
                  <strong className="text-ink">Zalo:</strong> nhập số Zalo của bạn (ô có dấu *, bắt buộc).
                </>,
                <>
                  <strong className="text-ink">Liên kết tài khoản TikTok:</strong> liên kết tài khoản TikTok của bạn.
                </>,
                <>
                  <strong className="text-ink">Tài khoản mạng xã hội:</strong> ở ô &quot;Chọn&quot;, chọn nền tảng, rồi
                  dán link tài khoản vào ô &quot;https://&quot;.
                </>,
                <div key="code" className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span>
                    <strong className="text-ink">Mã giới thiệu:</strong> nhập <Code>{referralCode}</Code>, đúng từng ký
                    tự.
                  </span>
                  {referralCode ? <CopyChip text={referralCode} /> : null}
                </div>,
                <>
                  Đánh dấu chọn dòng &quot;Tôi đã đọc và xác nhận Tuyên bố miễn trừ trách nhiệm và Thỏa thuận cấp
                  phép.&quot;
                </>,
                <>Bấm Gửi. Nút này đang màu xám, nghĩa là cần điền đủ thông tin trước.</>,
                <>Gửi xong, chờ team phản hồi.</>,
              ]}
            />
          </CaseCard>

          <CaseCard
            tone="warning"
            icon={CircleAlert}
            label="Trường hợp B"
            title="Form chưa mở"
            description="Màn hình hiện thông báo:"
            delay={0.12}
          >
            <blockquote className="rounded-xl border-l-4 border-warning bg-warning-tint px-4 py-3.5 text-sm leading-6 text-warning-ink">
              &quot;Bạn hiện không thể đăng ký. Để đủ điều kiện đăng ký, vui lòng tạo và xuất thêm video trên
              CapCut.&quot;
            </blockquote>
            <div className="flex flex-col gap-3">
              <p className="text-sm font-bold text-ink">Làm nhiệm vụ mở form</p>
              <DayTracker />
            </div>
            <NumberedList
              tone="warning"
              items={[
                <>Dùng mẫu CapCut trong 3 ngày liên tục.</>,
                <>Edit video có dùng hiệu ứng, âm thanh, văn bản.</>,
                <>Làm liên tục 3 ngày.</>,
                <>
                  Sau 3 ngày, làm lại{" "}
                  <a href="#buoc-1" className="font-bold text-brand-ink underline-offset-4 hover:underline">
                    Bước 1
                  </a>{" "}
                  để mở lại mục đăng ký, rồi kiểm tra lại form. Nếu thấy màn hình như Trường hợp A thì điền form.
                </>,
              ]}
            />
          </CaseCard>
        </div>
      </div>
    </section>
  );
}

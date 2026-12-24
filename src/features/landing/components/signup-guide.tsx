import {
  ArrowDown,
  ArrowRight,
  CalendarCheck,
  CircleAlert,
  CircleCheck,
  Clapperboard,
  Hand,
  LifeBuoy,
  MessageCircle,
  MousePointerClick,
  PlayCircle,
  Search,
  Send,
  Store,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { IconTile } from "@/components/ui/icon-tile";
import { cn } from "@/lib/utils";
import { LANDING_CONTAINER } from "./landing-layout";

const SEARCH_KEYWORD = "qphucs";
const VIDEO_SRC = "/landing/huong-dan-tim-dai-ly.mp4";
const VIDEO_POSTER = "/landing/huong-dan-tim-dai-ly.jpg";

type Links = { zaloUrl: string; zaloGroupUrl: string };

/* ---------- Small building blocks ---------- */

function ContactButtons({ zaloUrl, zaloGroupUrl, fallbackHref }: Links & { fallbackHref?: string }) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row">
      {zaloUrl ? (
        <Button asChild size="lg">
          <a href={zaloUrl} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden />
            Liên hệ Zalo
          </a>
        </Button>
      ) : null}
      {zaloGroupUrl ? (
        <Button asChild size="lg" variant="secondary">
          <a href={zaloGroupUrl} target="_blank" rel="noreferrer">
            <UsersRound aria-hidden />
            Tham gia nhóm Zalo
          </a>
        </Button>
      ) : null}
      {fallbackHref ? (
        <Button asChild size="lg" variant={zaloUrl || zaloGroupUrl ? "ghost" : "primary"}>
          <a href={fallbackHref}>
            Xem cách đăng ký
            <ArrowDown aria-hidden />
          </a>
        </Button>
      ) : null}
    </div>
  );
}

function SectionHeader({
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
    <div id={id} className="flex scroll-mt-24 items-start gap-4 sm:gap-5">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-brand/40 bg-brand-tint font-mono text-h3 font-bold text-brand-ink sm:size-14 sm:text-h2">
        {index}
      </span>
      <div className="min-w-0">
        <p className="text-caption font-semibold tracking-[0.16em] text-brand-ink uppercase">{eyebrow}</p>
        <h2 className="mt-1 text-h1 font-bold text-ink lg:text-[34px] lg:leading-[40px]">{title}</h2>
        <p className="mt-2 max-w-2xl text-base text-body">{description}</p>
      </div>
    </div>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded-xs bg-surface px-1.5 py-0.5 font-mono text-sm font-bold text-ink">{children}</code>;
}

function NumberDot({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-caption font-bold text-brand-ink",
        className,
      )}
    >
      {value}
    </span>
  );
}

function NumberedList({ items }: { items: ReactNode[] }) {
  return (
    <ol className="flex flex-col divide-y divide-line-soft">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 py-3 text-sm text-body first:pt-0 last:pb-0">
          <NumberDot value={index + 1} />
          <div className="min-w-0 flex-1 pt-1">{item}</div>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Hero ---------- */

const HIGHLIGHTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Clapperboard, title: "Đăng ký trong CapCut", text: "Làm ngay trên điện thoại, không cần phần mềm khác." },
  { icon: PlayCircle, title: "Có video hướng dẫn", text: "Xem lại từng thao tác tìm đại lý." },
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

function Hero({ referralCode, zaloUrl, zaloGroupUrl }: Links & { referralCode: string }) {
  return (
    <section className="border-b border-line">
      <div className={`${LANDING_CONTAINER} grid gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20`}>
        <div className="flex flex-col gap-6 lg:col-span-7 lg:justify-center">
          <Badge variant="brand" className="self-start">
            <Store aria-hidden />
            Agency Quang Phúc · Đang tuyển thành viên
          </Badge>
          <h1 className="text-[34px] leading-[40px] font-bold text-ink sm:text-[44px] sm:leading-[52px] lg:text-[52px] lg:leading-[60px]">
            Đăng ký làm <span className="text-brand">nhà sáng tạo mẫu CapCut</span> cùng Quang Phúc
          </h1>
          <p className="sm:text-lg max-w-xl text-base text-body sm:leading-7">
            Team mình là agency Quang Phúc, đang tìm thêm thành viên. Bạn làm theo các bước dưới đây nhé. Bước nào chưa
            hiểu thì nhắn mình, mình hỗ trợ.
          </p>
          <ContactButtons zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} fallbackHref="#buoc-1" />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {referralCode ? (
            <Card id="ma-gioi-thieu" className="scroll-mt-24 border-brand/40 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ink">Mã giới thiệu team</p>
                <Badge variant="brand">Bắt buộc khi điền form</Badge>
              </div>
              <p className="mt-4 rounded-md border border-dashed border-brand/50 bg-brand-tint px-4 py-4 text-center font-mono text-[30px] leading-9 font-bold tracking-[0.18em] text-ink select-all sm:text-[34px]">
                {referralCode}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-caption text-muted">Nhập đúng từng ký tự khi điền form.</p>
                <CopyButton text={referralCode} label="Chép mã" />
              </div>
            </Card>
          ) : null}

          <Card className="p-5 sm:p-6">
            <p className="text-sm font-semibold text-ink">Lộ trình đăng ký</p>
            <ol className="mt-4 flex flex-col">
              {ROADMAP.map((item, index) => (
                <li key={item.href} className="relative flex gap-3 pb-5 last:pb-0">
                  {index < ROADMAP.length - 1 ? (
                    <span aria-hidden className="absolute top-10 bottom-1 left-[17px] w-px bg-line" />
                  ) : null}
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-brand-ink [&_svg]:size-4">
                    <item.icon strokeWidth={1.75} aria-hidden />
                  </span>
                  <a href={item.href} className="group min-w-0 flex-1 pt-0.5">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-ink group-hover:text-brand-ink">
                      {item.title}
                      <ArrowRight
                        className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100"
                        aria-hidden
                      />
                    </span>
                    <span className="block text-caption text-muted">{item.text}</span>
                  </a>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <ul className="grid gap-3 sm:grid-cols-3 lg:col-span-12">
          {HIGHLIGHTS.map((item) => (
            <li key={item.title} className="flex gap-3 rounded-lg border border-line bg-card-soft p-4 sm:flex-col">
              <IconTile icon={item.icon} tone="soft" size="sm" />
              <div>
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-0.5 text-caption text-muted">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Step 1 ---------- */

const FIND_STEPS: { icon: LucideIcon; title: string; body: ReactNode; copy?: string }[] = [
  { icon: Clapperboard, title: "Mở tìm kiếm", body: <>Mở CapCut, vào tab Mẫu, bấm ô &quot;Tìm kiếm CapCut&quot;.</> },
  {
    icon: Search,
    title: "Gõ từ khóa",
    body: (
      <>
        Gõ: <Code>{SEARCH_KEYWORD}</Code>
      </>
    ),
    copy: SEARCH_KEYWORD,
  },
  { icon: UsersRound, title: "Chọn tab Người dùng", body: <>Chọn tab &quot;Người dùng&quot;.</> },
  {
    icon: UserRound,
    title: "Chọn tài khoản Vầng",
    body: (
      <>
        Chọn tài khoản tên &quot;Vầng&quot; (ID: <Code>{SEARCH_KEYWORD}</Code>, avatar con mèo).
      </>
    ),
  },
  {
    icon: Store,
    title: "Bấm mục Đại lý",
    body: <>Trên trang cá nhân, bấm mục &quot;Đại lý&quot; (nằm cạnh &quot;Bảng vàng thành tích&quot;).</>,
  },
  {
    icon: Hand,
    title: "Kéo đến Đăng ký ngay",
    body: <>Trang &quot;CapCut&quot; hiện ra. Kéo xuống đến phần &quot;Đăng ký ngay&quot;.</>,
  },
];

function PhoneVideo() {
  return (
    <figure className="mx-auto w-full max-w-[300px]">
      <div className="rounded-[32px] border border-line bg-surface p-2 shadow-float">
        <video
          className="aspect-[540/1170] w-full rounded-[24px] bg-night object-cover"
          src={VIDEO_SRC}
          poster={VIDEO_POSTER}
          controls
          muted
          playsInline
          preload="metadata"
        >
          Trình duyệt của bạn không phát được video.
        </video>
      </div>
      <figcaption className="mt-3 flex items-center justify-center gap-1.5 text-caption text-muted">
        <PlayCircle className="size-4" aria-hidden />
        Video quay màn hình 13 giây · bấm để xem
      </figcaption>
    </figure>
  );
}

function StepOne() {
  return (
    <section className="border-b border-line bg-card-soft">
      <div className={`${LANDING_CONTAINER} flex flex-col gap-10 py-14 sm:py-20`}>
        <SectionHeader
          id="buoc-1"
          index="01"
          eyebrow="Bước 1"
          title="Tìm đại lý trên CapCut"
          description="Làm theo 6 thao tác dưới đây, hoặc xem video để thấy đúng từng màn hình."
        />
        <div className="grid gap-10 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <PhoneVideo />
          </div>
          <ol className="grid gap-4 sm:grid-cols-2">
            {FIND_STEPS.map((step, index) => (
              <li key={step.title}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <IconTile icon={step.icon} tone="soft" size="sm" />
                    <span className="font-mono text-caption font-bold text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <p className="text-base font-semibold text-ink">{step.title}</p>
                  <p className="text-sm text-body">{step.body}</p>
                  {step.copy ? (
                    <div className="mt-auto pt-1">
                      <CopyButton text={step.copy} label="Chép từ khóa" />
                    </div>
                  ) : null}
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ---------- Step 2 ---------- */

function CaseHeader({
  tone,
  label,
  title,
  description,
}: {
  tone: "success" | "warning";
  label: string;
  title: string;
  description: string;
}) {
  const Icon = tone === "success" ? CircleCheck : CircleAlert;
  return (
    <div className="flex flex-col gap-3 border-b border-line pb-5">
      <Badge variant={tone} className="self-start">
        <Icon aria-hidden />
        {label}
      </Badge>
      <h3 className="text-h2 font-bold text-ink">{title}</h3>
      <p className="text-sm text-body">{description}</p>
    </div>
  );
}

const DAYS = ["Ngày 1", "Ngày 2", "Ngày 3"] as const;

function StepTwo({ referralCode }: { referralCode: string }) {
  return (
    <section className="border-b border-line">
      <div className={`${LANDING_CONTAINER} flex flex-col gap-10 py-14 sm:py-20`}>
        <SectionHeader
          id="buoc-2"
          index="02"
          eyebrow="Bước 2"
          title="Kiểm tra form đăng ký"
          description="Mở phần “Đăng ký ngay” và xem màn hình đang ở trường hợp nào."
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="flex flex-col gap-5 border-success/30 p-5 sm:p-7">
            <CaseHeader
              tone="success"
              label="Trường hợp A"
              title="Form đã mở"
              description="Màn hình có tiêu đề “Đăng ký ngay” và các ô nhập. Điền lần lượt:"
            />
            <NumberedList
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
                  {referralCode ? <CopyButton text={referralCode} label="Chép" /> : null}
                </div>,
                <>
                  Đánh dấu chọn dòng &quot;Tôi đã đọc và xác nhận Tuyên bố miễn trừ trách nhiệm và Thỏa thuận cấp
                  phép.&quot;
                </>,
                <>Bấm Gửi. Nút này đang màu xám, nghĩa là cần điền đủ thông tin trước.</>,
                <>Gửi xong, chờ team phản hồi.</>,
              ]}
            />
          </Card>

          <Card className="flex flex-col gap-5 border-warning/30 p-5 sm:p-7">
            <CaseHeader
              tone="warning"
              label="Trường hợp B"
              title="Form chưa mở"
              description="Màn hình hiện thông báo:"
            />
            <blockquote className="rounded-md border-l-4 border-warning bg-warning-tint px-4 py-3 text-sm text-warning-ink">
              &quot;Bạn hiện không thể đăng ký. Để đủ điều kiện đăng ký, vui lòng tạo và xuất thêm video trên
              CapCut.&quot;
            </blockquote>

            <div>
              <p className="text-sm font-semibold text-ink">Làm nhiệm vụ mở form</p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {DAYS.map((day) => (
                  <div
                    key={day}
                    className="flex flex-col items-center gap-1 rounded-md border border-line bg-surface px-2 py-3"
                  >
                    <CalendarCheck className="size-5 text-warning-ink" strokeWidth={1.75} aria-hidden />
                    <span className="text-caption font-semibold text-ink">{day}</span>
                  </div>
                ))}
                <div className="flex flex-col items-center gap-1 rounded-md border border-success/30 bg-success-tint px-2 py-3">
                  <CircleCheck className="size-5 text-success-ink" strokeWidth={1.75} aria-hidden />
                  <span className="text-caption font-semibold text-success-ink">Mở form</span>
                </div>
              </div>
            </div>

            <NumberedList
              items={[
                <>Dùng mẫu CapCut trong 3 ngày liên tục.</>,
                <>Edit video có dùng hiệu ứng, âm thanh, văn bản.</>,
                <>Làm liên tục 3 ngày.</>,
                <>
                  Sau 3 ngày, làm lại{" "}
                  <a href="#buoc-1" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
                    Bước 1
                  </a>{" "}
                  để mở lại mục đăng ký, rồi kiểm tra lại form. Nếu thấy màn hình như Trường hợp A thì điền form.
                </>,
              ]}
            />
          </Card>
        </div>
      </div>
    </section>
  );
}

/* ---------- Support ---------- */

function Support({ zaloUrl, zaloGroupUrl }: Links) {
  return (
    <section className="bg-card-soft">
      <div className={`${LANDING_CONTAINER} py-14 sm:py-20`}>
        <Card
          id="ho-tro"
          className="flex scroll-mt-24 flex-col gap-6 border-brand/30 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex items-start gap-4">
            <IconTile icon={LifeBuoy} tone="brand" size="lg" />
            <div>
              <h2 className="text-h2 font-bold text-ink">Cần hỗ trợ?</h2>
              <p className="mt-1 max-w-xl text-base text-body">
                Nhắn team hoặc nhắn mình, mình hướng dẫn thêm từng bước.
              </p>
            </div>
          </div>
          <ContactButtons zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} />
        </Card>
      </div>
    </section>
  );
}

/* ---------- Page ---------- */

export function SignupGuide({ referralCode, zaloUrl, zaloGroupUrl }: Links & { referralCode: string }) {
  return (
    <>
      <Hero referralCode={referralCode} zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} />
      <StepOne />
      <StepTwo referralCode={referralCode} />
      <Support zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} />
    </>
  );
}

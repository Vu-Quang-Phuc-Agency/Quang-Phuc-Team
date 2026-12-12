import {
  ArrowRight,
  Captions,
  Check,
  CircleAlert,
  Clapperboard,
  ExternalLink,
  Layers,
  MessageCircle,
  Music2,
  Plus,
  Scissors,
  Sparkles,
  Smartphone,
  Upload,
  UserPlus,
  Wand2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { IconTile } from "@/components/ui/icon-tile";
import { TextReveal } from "./text-reveal";

const FACTS = [
  { label: "Nhà phát triển", value: "ByteDance" },
  { label: "Ra mắt", value: "2020" },
  { label: "Nền tảng", value: "iOS · Android · Windows · macOS · Web" },
  { label: "Chi phí", value: "Miễn phí, có gói Pro" },
  { label: "Thế mạnh", value: "Video ngắn & nội dung mạng xã hội" },
];

const FEATURES = [
  {
    icon: Scissors,
    tone: "brand" as const,
    title: "Timeline đa lớp",
    description: "Cắt ghép, sắp xếp lớp, keyframe và speed curve ngay trên một timeline trực quan.",
  },
  {
    icon: Captions,
    tone: "deep" as const,
    title: "Phụ đề tự động",
    description: "AI nhận dạng giọng nói và tạo phụ đề, giúp tiết kiệm thời gian cho video dài.",
  },
  {
    icon: Sparkles,
    tone: "soft" as const,
    title: "Template & trend",
    description: "Kho mẫu dựng sẵn bám trend TikTok, chỉ cần thay tư liệu là có video mới.",
  },
  {
    icon: Wand2,
    tone: "ink" as const,
    title: "Hiệu ứng AI",
    description: "Xoá nền, auto reframe, text-to-speech và nhiều hiệu ứng hỗ trợ dựng nhanh.",
  },
  {
    icon: Music2,
    tone: "brand" as const,
    title: "Kho nhạc & âm thanh",
    description: "Thư viện nhạc, sound effect và voice effect phong phú cho nội dung ngắn.",
  },
  {
    icon: Upload,
    tone: "deep" as const,
    title: "Xuất bản đa tỉ lệ",
    description: "Xuất 9:16, 1:1, 16:9 với 1080p hoặc 4K để dùng cho TikTok, Reels và Shorts.",
  },
];

const STEPS = [
  {
    title: "Xác định mục tiêu",
    description: "Chọn thông điệp, tỉ lệ khung hình và tư liệu cần dùng trước khi mở project.",
  },
  {
    title: "Tạo project & import",
    description: "Đặt tên project, nhập clip/ảnh, sắp xếp tư liệu và chọn nhạc nền.",
  },
  {
    title: "Dựng thô trên timeline",
    description: "Cắt nhịp, sắp thứ tự và tạo chuyển động bằng keyframe cho từng phân đoạn.",
  },
  {
    title: "Phụ đề & hiệu ứng",
    description: "Thêm phụ đề tự động, text, chuyển cảnh, âm thanh và chỉnh màu cơ bản.",
  },
  {
    title: "Xuất bản & đo hiệu suất",
    description: "Xuất đúng tỉ lệ, kiểm tra chất lượng rồi theo dõi retention và lượt xem.",
  },
];

const TEAM_STEPS = [
  {
    title: "Mở CapCut",
    description: "Vào ứng dụng CapCut, tìm mục Đại lý/Agency hoặc banner tuyển Creator.",
  },
  {
    title: "Chọn đăng ký",
    description: "Chọn “Đăng ký ngay” để mở form tham gia Agency.",
  },
  {
    title: "Điền mã team",
    description: "Nhập đúng mã AGC và mã giới thiệu; kiểm tra từng ký tự trước khi gửi.",
  },
  {
    title: "Gửi và chờ duyệt",
    description: "Hoàn tất thông tin, gửi đơn và theo dõi hướng dẫn từ team qua kênh liên hệ.",
  },
];

const AUDIENCES = [
  {
    icon: Smartphone,
    title: "Người mới bắt đầu",
    description: "Làm quen timeline, template và phụ đề mà không cần cấu hình máy mạnh.",
  },
  {
    icon: Zap,
    title: "Creator & editor social",
    description: "Ra video nhanh, bám trend và tối ưu định dạng dọc cho từng nền tảng.",
  },
  {
    icon: Layers,
    title: "Agency & team nội dung",
    description: "Chuẩn hoá quy trình, tái sử dụng template và giảm thời gian review.",
  },
];

const COMPARISON = [
  {
    criteria: "Chi phí",
    capcut: "Miễn phí, có gói Pro",
    premiere: "Thuê bao theo tháng",
    davinci: "Miễn phí, bản Studio trả phí",
  },
  {
    criteria: "Nền tảng",
    capcut: "Mobile · Desktop · Web",
    premiere: "Windows · macOS",
    davinci: "Windows · macOS · Linux",
  },
  {
    criteria: "Độ khó",
    capcut: "Thấp – trung bình",
    premiere: "Trung bình – cao",
    davinci: "Trung bình – cao",
  },
  {
    criteria: "Thế mạnh",
    capcut: "Tốc độ, template, AI caption",
    premiere: "Hệ sinh thái Adobe, kỹ xảo",
    davinci: "Chỉnh màu, âm thanh chuyên sâu",
  },
  {
    criteria: "Phù hợp",
    capcut: "Video ngắn, social, agency",
    premiere: "Dự án đa nền tảng, team lớn",
    davinci: "Hậu kỳ màu phim, tài liệu",
  },
];

const FAQS = [
  {
    question: "CapCut có miễn phí không?",
    answer:
      "Có. Bản miễn phí đủ cho hầu hết nhu cầu dựng video ngắn. Một số mẫu, hiệu ứng, dung lượng cloud và tính năng nâng cao nằm trong gói Pro; giá và quyền lợi thay đổi theo khu vực.",
  },
  {
    question: "Video CapCut có bị watermark không?",
    answer:
      "Tuỳ mẫu, hiệu ứng và cách bạn xuất bản. Một số template hoặc tài nguyên có thể kèm watermark; hãy kiểm tra kỹ trước khi xuất và dùng tài nguyên bạn có quyền sử dụng.",
  },
  {
    question: "CapCut có dùng trên máy tính được không?",
    answer:
      "Có. CapCut có bản cho Windows, macOS và bản web. Project có thể đồng bộ giữa các thiết bị tuỳ gói tài khoản và dung lượng cloud.",
  },
  {
    question: "CapCut có thay thế Premiere Pro hay DaVinci Resolve?",
    answer:
      "Không hoàn toàn. CapCut mạnh về tốc độ, template và nội dung social; Premiere/DaVinci vượt trội ở dự án phức tạp, quản lý media lớn, chỉnh màu và âm thanh chuyên sâu.",
  },
  {
    question: "Người mới nên học gì trước?",
    answer:
      "Bắt đầu với timeline, cắt ghép, phụ đề tự động và xuất đúng tỉ lệ. Khi đã quen, hãy học keyframe, quản lý âm thanh và phối màu để video chỉn chu hơn.",
  },
];

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: ReactNode; description?: string }) {
  return (
    <div className="max-w-2xl">
      <TextReveal
        as="p"
        variant="soft"
        className="text-caption font-semibold tracking-[0.18em] text-brand-ink uppercase"
      >
        {eyebrow}
      </TextReveal>
      <TextReveal
        as="h2"
        variant="heading"
        delay={80}
        className="mt-3 text-[30px] leading-[1.15] font-bold tracking-[-0.025em] text-ink sm:text-[36px]"
      >
        {title}
      </TextReveal>
      {description ? (
        <TextReveal as="p" variant="copy" delay={160} className="mt-4 text-base leading-7 text-body">
          {description}
        </TextReveal>
      ) : null}
    </div>
  );
}

function TeamCode({ label, value, delay = 0 }: { label: string; value: string; delay?: number }) {
  return (
    <div className="rounded-md border border-line bg-surface/50 p-3.5">
      <TextReveal
        as="p"
        variant="soft"
        delay={delay}
        className="text-caption font-semibold tracking-[0.12em] text-muted uppercase"
      >
        {label}
      </TextReveal>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <TextReveal
          as="span"
          variant="soft"
          delay={delay + 60}
          className="min-w-0 truncate font-mono text-base font-bold tracking-[0.08em] text-ink select-all"
        >
          {value || "Đang cập nhật"}
        </TextReveal>
        {value ? <CopyButton text={value} label="Chép" /> : null}
      </div>
    </div>
  );
}

export function TeamJoinSection({
  agcCode,
  referralCode,
  threadsUrl,
  contactUrl,
  facebookUrl,
  zaloUrl,
}: {
  agcCode: string;
  referralCode: string;
  threadsUrl: string;
  contactUrl: string;
  facebookUrl: string;
  zaloUrl: string;
}) {
  const threadsIsExternal = /^https?:/i.test(threadsUrl);
  const threadsIsPost = /\/post\//i.test(threadsUrl);
  const contactIsExternal = /^https?:/i.test(contactUrl);

  return (
    <section id="gia-nhap-team" className="scroll-mt-24 border-t border-line/70 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-night px-5 py-8 shadow-overlay sm:px-8 sm:py-10 lg:px-12 lg:py-12">
          <div aria-hidden className="absolute -top-24 -right-20 size-72 rounded-full bg-brand/20 blur-3xl" />
          <div aria-hidden className="absolute -bottom-32 -left-20 size-64 rounded-full bg-brand/10 blur-3xl" />
          <div
            aria-hidden
            className="absolute inset-0 [background-image:radial-gradient(var(--color-white)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top_right,black_20%,transparent_70%)] [background-size:22px_22px] opacity-20"
          />

          <div className="relative grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14">
            <div>
              <TextReveal
                as="span"
                variant="soft"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-caption font-semibold tracking-[0.14em] text-brand uppercase"
              >
                <UserPlus className="size-4" aria-hidden />
                Team AGC
              </TextReveal>
              <TextReveal
                as="h2"
                variant="heading"
                delay={80}
                className="mt-5 text-[30px] leading-[1.12] font-bold tracking-[-0.025em] text-balance text-white sm:text-[38px]"
              >
                Gia nhập team AGC <span className="whitespace-nowrap text-brand">Quang Phúc</span>
              </TextReveal>
              <TextReveal
                as="p"
                variant="copy"
                delay={160}
                className="mt-4 max-w-xl text-sm leading-6 text-white/70 sm:text-base"
              >
                Trở thành Creator đăng mẫu CapCut cùng team. Dùng mã AGC và mã giới thiệu bên cạnh khi đăng ký để team
                nhận đúng yêu cầu của bạn.
              </TextReveal>

              <ol className="mt-6 grid gap-3 sm:grid-cols-2">
                {TEAM_STEPS.map((step, index) => (
                  <li key={step.title} className="rounded-md border border-white/10 bg-white/5 p-4">
                    <span className="flex size-7 items-center justify-center rounded-full bg-brand/20 text-caption font-bold text-brand">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <TextReveal
                      as="p"
                      variant="soft"
                      delay={200 + index * 60}
                      className="mt-2 text-sm font-semibold text-white"
                    >
                      {step.title}
                    </TextReveal>
                    <TextReveal
                      as="p"
                      variant="copy"
                      delay={240 + index * 60}
                      className="mt-1 text-caption leading-5 text-white/70"
                    >
                      {step.description}
                    </TextReveal>
                  </li>
                ))}
              </ol>
            </div>

            <Card data-spotlight className="p-5 shadow-float sm:p-6">
              <div className="flex items-center gap-3">
                <IconTile icon={UserPlus} tone="brand" size="md" />
                <div>
                  <TextReveal as="p" variant="soft" delay={220} className="text-sm font-semibold text-ink">
                    Thông tin tham gia
                  </TextReveal>
                  <TextReveal as="p" variant="copy" delay={260} className="text-caption text-muted">
                    Dùng khi đăng ký Creator CapCut
                  </TextReveal>
                </div>
              </div>

              <div className="mt-5 grid gap-3">
                <TeamCode label="Mã AGC" value={agcCode} delay={300} />
                <TeamCode label="Mã giới thiệu" value={referralCode} delay={380} />
              </div>

              <Button asChild className="mt-5 w-full">
                <Link href="/thongtin">
                  <UserPlus aria-hidden />
                  Gửi hồ sơ tham gia
                </Link>
              </Button>

              {threadsUrl || contactUrl ? (
                <div className="mt-3 flex flex-col gap-2">
                  {threadsUrl ? (
                    <Button asChild>
                      <a
                        href={threadsUrl}
                        target={threadsIsExternal ? "_blank" : undefined}
                        rel={threadsIsExternal ? "noreferrer" : undefined}
                      >
                        {threadsIsPost ? "Xem hướng dẫn trên Threads" : "Mở Threads của team"}
                        <ExternalLink aria-hidden />
                      </a>
                    </Button>
                  ) : null}
                  {contactUrl ? (
                    <Button asChild variant="secondary">
                      <a
                        href={contactUrl}
                        target={contactIsExternal ? "_blank" : undefined}
                        rel={contactIsExternal ? "noreferrer" : undefined}
                      >
                        Liên hệ team
                        <MessageCircle aria-hidden />
                      </a>
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {facebookUrl || zaloUrl ? (
                <div className="mt-4 border-t border-line pt-4">
                  <TextReveal as="p" variant="soft" delay={420} className="text-caption font-semibold text-muted">
                    Kênh khác
                  </TextReveal>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                    {facebookUrl ? (
                      <a
                        href={facebookUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
                      >
                        Facebook <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                    {zaloUrl ? (
                      <a
                        href={zaloUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
                      >
                        Zalo <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <TextReveal
                as="p"
                variant="soft"
                delay={460}
                className="mt-4 rounded-md bg-warning-tint px-3 py-2.5 text-caption leading-5 text-warning-ink"
              >
                Kiểm tra đúng mã trước khi gửi. Quy trình có thể thay đổi theo phiên bản CapCut; ưu tiên hướng dẫn mới
                nhất từ team.
              </TextReveal>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CapCutIntroSection() {
  return (
    <section id="capcut-la-gi" className="scroll-mt-24 border-t border-line/70 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="Phân tích công cụ"
              title={
                <>
                  CapCut là gì và <span className="text-brand-ink">vì sao creator chọn?</span>
                </>
              }
            />
            <div className="mt-6 space-y-4 text-base leading-7 text-body">
              <TextReveal as="p" variant="copy">
                CapCut là ứng dụng dựng video của ByteDance — công ty mẹ TikTok — ra mắt năm 2020. Ban đầu công cụ này
                nổi lên nhờ video ngắn, sau đó mở rộng ra mobile, desktop và web.
              </TextReveal>
              <TextReveal as="p" variant="copy" delay={90}>
                Điểm mạnh nằm ở tốc độ: timeline trực quan, template dựng sẵn, phụ đề tự động và kho hiệu ứng lớn. Người
                mới có thể hoàn thành video trong vài chục phút; editor chuyên nghiệp dùng CapCut để xử lý nội dung
                social nhanh trước khi chuyển sang công cụ hậu kỳ sâu hơn.
              </TextReveal>
              <TextReveal as="p" variant="copy" delay={180}>
                Nói ngắn gọn: CapCut không cố thay thế mọi phần mềm dựng phim. Nó tối ưu cho nội dung ngắn, tốc độ và
                quy trình nhẹ — đúng với cách các team social đang làm việc.
              </TextReveal>
            </div>
          </div>

          <Card className="h-fit p-6 sm:p-7">
            <div className="flex items-center gap-2.5">
              <IconTile icon={Clapperboard} tone="brand" size="md" />
              <div>
                <TextReveal as="p" variant="soft" delay={100} className="text-sm font-semibold text-ink">
                  Hồ sơ nhanh
                </TextReveal>
                <TextReveal as="p" variant="copy" delay={140} className="text-caption text-muted">
                  Thông tin tham khảo về CapCut
                </TextReveal>
              </div>
            </div>
            <dl className="mt-6 divide-y divide-line">
              {FACTS.map((fact) => (
                <div key={fact.label} className="flex items-start justify-between gap-6 py-3 first:pt-0 last:pb-0">
                  <dt className="text-caption font-medium text-muted">{fact.label}</dt>
                  <dd className="max-w-[62%] text-right text-sm font-semibold text-ink">{fact.value}</dd>
                </div>
              ))}
            </dl>
            <TextReveal
              as="p"
              variant="soft"
              delay={220}
              className="mt-5 rounded-md bg-surface/70 px-3.5 py-3 text-caption leading-5 text-muted"
            >
              Tính năng, bảng giá và quyền lợi có thể thay đổi theo khu vực và phiên bản. Hãy kiểm tra trong ứng dụng
              trước khi dùng cho dự án quan trọng.
            </TextReveal>
          </Card>
        </div>
      </div>
    </section>
  );
}

export function FeaturesSection() {
  return (
    <section id="tinh-nang" className="scroll-mt-24 border-t border-line/70 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Tính năng"
          title="Điều gì làm nên sức mạnh của CapCut?"
          description="Sáu nhóm tính năng dưới đây giải thích vì sao CapCut phù hợp với nhịp sản xuất nội dung ngắn."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon, tone, title, description }, index) => (
            <Card
              key={title}
              data-spotlight
              data-ripple
              className="flex h-full flex-col gap-4 p-5 transition-colors hover:border-brand/30 sm:p-6"
            >
              <IconTile icon={icon} tone={tone} size="md" />
              <div>
                <TextReveal as="h3" variant="soft" delay={100 + index * 60} className="text-sm font-semibold text-ink">
                  {title}
                </TextReveal>
                <TextReveal
                  as="p"
                  variant="copy"
                  delay={140 + index * 60}
                  className="mt-1.5 text-sm leading-6 text-body"
                >
                  {description}
                </TextReveal>
              </div>
            </Card>
          ))}
        </div>

        <TextReveal as="p" variant="soft" delay={240} className="mt-6 flex items-start gap-2 text-caption text-muted">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          Một số tính năng nâng cao (AI, template độc quyền, cloud) chỉ có trong gói Pro hoặc giới hạn theo khu vực.
        </TextReveal>
      </div>
    </section>
  );
}

export function WorkflowSection() {
  return (
    <section id="quy-trinh" className="scroll-mt-24 border-t border-line/70 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Quy trình"
          title="5 bước dựng video với CapCut"
          description="Một quy trình gọn để video ra nhanh nhưng vẫn đủ chỉn chu cho nội dung mạng xã hội."
        />

        <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative">
              <Card data-spotlight data-ripple className="flex h-full flex-col gap-4 p-5">
                <TextReveal
                  as="span"
                  variant="soft"
                  delay={100 + index * 60}
                  className="flex size-9 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-brand-ink ring-1 ring-brand/20 ring-inset"
                >
                  {String(index + 1).padStart(2, "0")}
                </TextReveal>
                <div>
                  <TextReveal
                    as="h3"
                    variant="soft"
                    delay={140 + index * 60}
                    className="text-sm font-semibold text-ink"
                  >
                    {step.title}
                  </TextReveal>
                  <TextReveal
                    as="p"
                    variant="copy"
                    delay={180 + index * 60}
                    className="mt-1.5 text-sm leading-6 text-body"
                  >
                    {step.description}
                  </TextReveal>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ComparisonSection() {
  return (
    <section id="so-sanh" className="scroll-mt-24 border-t border-line/70 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="So sánh"
          title="CapCut đứng ở đâu?"
          description="Đặt cạnh Premiere Pro và DaVinci Resolve để thấy rõ điểm mạnh, giới hạn và trường hợp nên dùng."
        />

        <div className="mt-10 overflow-x-auto rounded-xl border border-line bg-card shadow-card">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface/60">
                <th className="px-5 py-4 text-caption font-semibold text-muted">Tiêu chí</th>
                <th className="bg-brand-tint/60 px-5 py-4">
                  <span className="flex items-center gap-1.5 font-semibold text-brand-ink">
                    <Clapperboard className="size-4" aria-hidden />
                    CapCut
                  </span>
                </th>
                <th className="px-5 py-4 font-semibold text-ink">Premiere Pro</th>
                <th className="px-5 py-4 font-semibold text-ink">DaVinci Resolve</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COMPARISON.map((row) => (
                <tr key={row.criteria}>
                  <th scope="row" className="px-5 py-4 font-medium text-muted">
                    {row.criteria}
                  </th>
                  <td className="bg-brand-tint/35 px-5 py-4 font-medium text-ink">{row.capcut}</td>
                  <td className="px-5 py-4 text-body">{row.premiere}</td>
                  <td className="px-5 py-4 text-body">{row.davinci}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TextReveal as="p" variant="soft" delay={180} className="mt-3 text-caption text-muted">
          Bảng so sánh mang tính tham khảo ở góc nhìn sản xuất nội dung ngắn; giá và tính năng có thể thay đổi theo khu
          vực và phiên bản.
        </TextReveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {AUDIENCES.map(({ icon: Icon, title, description }, index) => (
            <Card key={title} data-spotlight data-ripple className="flex gap-4 p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface text-brand-ink">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <TextReveal as="h3" variant="soft" delay={220 + index * 70} className="text-sm font-semibold text-ink">
                  {title}
                </TextReveal>
                <TextReveal
                  as="p"
                  variant="copy"
                  delay={260 + index * 70}
                  className="mt-1.5 text-sm leading-6 text-body"
                >
                  {description}
                </TextReveal>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 border-t border-line/70 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <SectionHeading eyebrow="Lưu ý & hỏi đáp" title="Dùng CapCut sao cho đúng?" />
            <TextReveal as="p" variant="copy" delay={100} className="mt-4 text-base leading-7 text-body">
              CapCut rất mạnh khi được dùng đúng chỗ. Dưới đây là những điểm nên cân nhắc trước khi đưa vào quy trình
              sản xuất chính thức.
            </TextReveal>

            <div className="mt-8 grid gap-5">
              <div>
                <TextReveal
                  as="p"
                  variant="soft"
                  delay={160}
                  className="flex items-center gap-2 text-sm font-semibold text-ink"
                >
                  <Check className="size-4 text-success-ink" aria-hidden />
                  Nên dùng khi
                </TextReveal>
                <ul className="mt-3 space-y-2.5">
                  {[
                    "Cần ra video nhanh, số lượng lớn cho social.",
                    "Làm nội dung dọc cho TikTok, Reels, Shorts.",
                    "Muốn tận dụng template và trend có sẵn.",
                    "Team cần quy trình nhẹ, dễ đào tạo người mới.",
                  ].map((item, index) => (
                    <TextReveal
                      as="li"
                      key={item}
                      variant="copy"
                      delay={200 + index * 50}
                      className="flex items-start gap-2 text-sm leading-6 text-body"
                    >
                      <Check className="mt-1 size-4 shrink-0 text-success-ink" aria-hidden />
                      {item}
                    </TextReveal>
                  ))}
                </ul>
              </div>

              <div>
                <TextReveal
                  as="p"
                  variant="soft"
                  delay={420}
                  className="flex items-center gap-2 text-sm font-semibold text-ink"
                >
                  <CircleAlert className="size-4 text-warning-ink" aria-hidden />
                  Cân nhắc khi
                </TextReveal>
                <ul className="mt-3 space-y-2.5">
                  {[
                    "Cần chỉnh màu và âm thanh chuyên sâu như phim.",
                    "Dự án lớn với nhiều phiên bản và media phức tạp.",
                    "Tài nguyên cloud hạn chế hoặc mạng không ổn định.",
                    "Cần kiểm tra kỹ bản quyền nhạc, hiệu ứng và watermark.",
                  ].map((item, index) => (
                    <TextReveal
                      as="li"
                      key={item}
                      variant="copy"
                      delay={460 + index * 50}
                      className="flex items-start gap-2 text-sm leading-6 text-body"
                    >
                      <CircleAlert className="mt-1 size-4 shrink-0 text-warning-ink" aria-hidden />
                      {item}
                    </TextReveal>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <Card className="h-fit p-6 sm:p-7">
            <TextReveal as="h3" variant="heading" delay={120} className="text-h3 font-semibold text-ink">
              Câu hỏi thường gặp
            </TextReveal>
            <div className="mt-4">
              {FAQS.map((faq, index) => (
                <details key={faq.question} className="group border-b border-line py-4 last:border-0 last:pb-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                    <TextReveal as="span" variant="soft" delay={180 + index * 60}>
                      {faq.question}
                    </TextReveal>
                    <Plus
                      className="size-4 shrink-0 text-muted transition-transform group-open:rotate-45"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-2 pr-6 text-sm leading-6 text-body">{faq.answer}</p>
                </details>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}

export function CtaSection({ signedIn, contactUrl }: { signedIn: boolean; contactUrl: string }) {
  const isExternal = /^https?:/i.test(contactUrl);

  return (
    <section className="pb-16 sm:pb-20 lg:pb-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-brand px-6 py-12 shadow-overlay sm:px-10 sm:py-14 lg:px-14">
          <div aria-hidden className="absolute -top-20 -right-10 size-56 rounded-full bg-white/10" />
          <div aria-hidden className="absolute right-32 -bottom-24 size-48 rounded-full bg-white/10" />
          <div aria-hidden className="absolute top-1/2 left-1/3 size-40 rounded-full bg-white/5 blur-2xl" />

          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <TextReveal
                as="p"
                variant="soft"
                className="text-caption font-semibold tracking-[0.18em] text-night/70 uppercase"
              >
                Team AGC
              </TextReveal>
              <TextReveal
                as="h2"
                variant="heading"
                delay={80}
                className="mt-3 text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-night sm:text-[34px]"
              >
                Sẵn sàng gia nhập team AGC?
              </TextReveal>
              <TextReveal
                as="p"
                variant="copy"
                delay={160}
                className="mt-3 text-sm leading-6 text-night/80 sm:text-base"
              >
                Xem mã AGC, mã giới thiệu và các bước đăng ký Creator CapCut — hoặc liên hệ team nếu bạn cần hỗ trợ
                thêm.
              </TextReveal>
            </div>
            <TextReveal as="div" variant="soft" delay={240} className="flex shrink-0 flex-col gap-3 sm:flex-row">
              {signedIn ? (
                <Button asChild size="lg" variant="secondary">
                  <Link href="/overview">
                    Vào ứng dụng
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              ) : (
                <Button asChild size="lg" variant="secondary">
                  <Link href="/thongtin">
                    Gửi hồ sơ tham gia
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}
              {contactUrl ? (
                <Button asChild size="lg" variant="secondary">
                  <a
                    href={contactUrl}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noreferrer" : undefined}
                  >
                    Liên hệ team
                    <MessageCircle aria-hidden />
                  </a>
                </Button>
              ) : null}
            </TextReveal>
          </div>
        </div>
      </div>
    </section>
  );
}

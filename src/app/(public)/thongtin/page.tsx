import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  Clock3,
  Link2,
  LockKeyhole,
  MessageCircle,
  MessagesSquare,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ApplicationLookup } from "@/features/applications/components/application-lookup";
import { PublicRegistrationForm } from "@/features/applications/components/public-registration-form";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { PublicFeedbackForm } from "@/features/feedback/components/public-feedback-form";
import { getThongtinFormSettings } from "@/lib/form-settings";
import { getSession } from "@/lib/session";
import { DEFAULT_TEAM_SETTINGS, getContactUrl, getTeamSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Đăng ký thành viên & góp ý",
  description:
    "Gửi hồ sơ tham gia Agency Quang Phúc hoặc chia sẻ góp ý với ban quản trị. Theo dõi trạng thái hồ sơ bằng mã tra cứu.",
  robots: { index: true, follow: true },
};

type Contact = { href: string; label: string; icon: typeof MessageCircle };

export default async function ThongTinPage() {
  const [settings, session, contactUrl, team] = await Promise.all([
    getThongtinFormSettings().catch(() => null),
    getSession().catch(() => null),
    getContactUrl().catch(() => ""),
    getTeamSettings().catch(() => DEFAULT_TEAM_SETTINGS),
  ]);

  if (!settings) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-bg px-4">
        <Card className="max-w-md text-center">
          <h1 className="text-h3 font-semibold text-ink">Chưa tải được biểu mẫu</h1>
          <p className="mt-2 text-sm text-body">
            Hệ thống đang tạm gián đoạn. Hãy thử tải lại trang hoặc quay lại sau.
          </p>
        </Card>
      </main>
    );
  }

  const contacts: Contact[] = [];
  if (contactUrl) contacts.push({ href: contactUrl, label: "Liên hệ ban quản trị", icon: MessageCircle });
  if (team.zaloUrl) contacts.push({ href: team.zaloUrl, label: "Zalo", icon: MessageCircle });
  if (team.facebookUrl) contacts.push({ href: team.facebookUrl, label: "Facebook", icon: Link2 });

  const isRegistration = settings.mode === "registration";
  const open = isRegistration ? settings.registrationEnabled : settings.feedbackEnabled;
  const steps = isRegistration
    ? [
        { title: "Gửi hồ sơ", text: "Điền thông tin và đặt mật khẩu cho tài khoản tương lai." },
        { title: "Ban quản trị xem xét", text: "Hồ sơ được kiểm tra thủ công. Có thể được yêu cầu bổ sung." },
        { title: "Duyệt và đăng nhập", text: "Khi được duyệt, tài khoản được kích hoạt để bạn đăng nhập." },
      ]
    : [
        { title: "Gửi góp ý", text: "Mô tả vấn đề, kèm ảnh hoặc tệp nếu cần." },
        { title: "Tiếp nhận", text: "Ban quản trị phân loại và xem xét nội dung." },
        { title: "Xử lý", text: "Góp ý được phản hồi qua thông tin liên hệ bạn cung cấp." },
      ];

  return (
    <main className="relative isolate min-h-dvh overflow-x-clip bg-bg">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] overflow-hidden">
        <div className="absolute -top-48 -left-32 size-[34rem] rounded-full bg-brand/15 blur-3xl" />
        <div className="absolute top-1/3 -right-40 size-[28rem] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)] [background-size:24px_24px] opacity-40" />
      </div>

      <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center gap-3 px-4 sm:px-6 lg:h-[72px] lg:px-8">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
          >
            <BrandMark size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm leading-tight font-bold tracking-[-0.01em] text-ink sm:text-[15px]">
                Agency Quang Phúc
              </span>
              <span className="mt-0.5 hidden text-[9px] font-semibold tracking-[0.2em] text-muted uppercase sm:block">
                Đăng ký · Góp ý
              </span>
            </span>
          </Link>

          <nav aria-label="Điều hướng trang đăng ký" className="ml-auto hidden items-center gap-1 sm:flex">
            <a
              href="#bieu-mau"
              className="rounded-full px-3.5 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink"
            >
              {isRegistration ? "Đăng ký" : "Góp ý"}
            </a>
            <a
              href="#tra-cuu"
              className="rounded-full px-3.5 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink"
            >
              Tra cứu hồ sơ
            </a>
            <Link
              href="/"
              className="rounded-full px-3.5 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink"
            >
              Trang chủ
            </Link>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:ml-2">
            <ThemeToggle className="size-9 border-0 bg-transparent shadow-none" />
            {session ? (
              <Button asChild size="sm" className="h-10 px-4">
                <Link href="/overview">Vào ứng dụng</Link>
              </Button>
            ) : (
              <Button asChild size="sm" variant="secondary" className="h-10 px-4">
                <Link href="/login">Đăng nhập</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1120px] px-4 pt-10 pb-8 sm:px-6 sm:pt-14 lg:px-8">
        <div className="max-w-3xl">
          <Badge variant={open ? "brand" : "warning"} className="px-3 py-1.5">
            {isRegistration ? <ClipboardCheck aria-hidden /> : <MessagesSquare aria-hidden />}
            {isRegistration
              ? settings.registrationEnabled
                ? "Đang nhận hồ sơ thành viên"
                : "Tạm đóng nhận hồ sơ"
              : settings.feedbackEnabled
                ? "Đang nhận góp ý"
                : "Tạm đóng nhận góp ý"}
          </Badge>
          <h1 className="mt-5 text-[34px] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-ink sm:text-[44px]">
            {isRegistration ? (
              <>
                Gia nhập <span className="text-brand-ink">Agency Quang Phúc</span>
              </>
            ) : (
              <>
                Góp ý cùng <span className="text-brand-ink">Agency Quang Phúc</span>
              </>
            )}
          </h1>
          <p className="sm:text-lg mt-4 max-w-2xl text-base leading-7 text-body sm:leading-8">
            {isRegistration ? settings.registrationIntro : settings.feedbackIntro}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild size="lg">
              <a href="#bieu-mau">
                {isRegistration ? "Gửi hồ sơ ngay" : "Gửi góp ý"}
                <ArrowRight aria-hidden />
              </a>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <a href="#tra-cuu">Tra cứu hồ sơ</a>
            </Button>
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-[1120px] gap-6 px-4 pb-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:px-8">
        <section id="bieu-mau" className="min-w-0 scroll-mt-24">
          {isRegistration ? <PublicRegistrationForm settings={settings} /> : <PublicFeedbackForm settings={settings} />}
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <Card className="p-5">
            <h2 className="text-h3 font-semibold text-ink">
              {isRegistration ? "Quy trình xét duyệt" : "Quy trình xử lý"}
            </h2>
            <ol className="mt-4 flex flex-col gap-4">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-brand-ink">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">{step.title}</p>
                    <p className="mt-0.5 text-sm leading-5 text-body">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink">Bạn cần biết</h2>
            <ul className="mt-3 flex flex-col gap-3 text-sm text-body">
              <li className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
                Không bao giờ cung cấp mật khẩu CapCut, OTP hoặc mã xác thực cho bất kỳ ai.
              </li>
              {isRegistration ? (
                <>
                  <li className="flex gap-2.5">
                    <LockKeyhole className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
                    Lưu mã hồ sơ và mật khẩu để tra cứu. Hồ sơ chưa duyệt chưa thể đăng nhập.
                  </li>
                  <li className="flex gap-2.5">
                    <Clock3 className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
                    Thời gian xét duyệt phụ thuộc vào số lượng hồ sơ. Hãy kiên nhẫn theo dõi trạng thái.
                  </li>
                </>
              ) : (
                <li className="flex gap-2.5">
                  <Clock3 className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
                  Góp ý được xử lý theo thứ tự. Các vấn đề ảnh hưởng nhiều người sẽ được ưu tiên.
                </li>
              )}
            </ul>
          </Card>

          {contacts.length > 0 ? (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-ink">Cần hỗ trợ thêm?</h2>
              <div className="mt-3 flex flex-col gap-2">
                {contacts.map((contact) => {
                  const external = /^https?:/i.test(contact.href);
                  const Icon = contact.icon;
                  return (
                    <Button key={contact.href} asChild variant="secondary" className="justify-start">
                      <a
                        href={contact.href}
                        target={external ? "_blank" : undefined}
                        rel={external ? "noreferrer" : undefined}
                      >
                        <Icon aria-hidden />
                        {contact.label}
                      </a>
                    </Button>
                  );
                })}
              </div>
            </Card>
          ) : null}
        </aside>
      </div>

      <section id="tra-cuu" className="scroll-mt-24 border-t border-line bg-card/40">
        <div className="mx-auto w-full max-w-[760px] px-4 py-12 sm:px-6 lg:px-8">
          <ApplicationLookup settings={settings} />
        </div>
      </section>

      <footer className="border-t border-line bg-card/60">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 py-8 text-sm text-body sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-semibold text-ink">Agency Quang Phúc</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="inline-flex items-center gap-1.5 hover:text-ink">
              <ArrowLeft className="size-4" aria-hidden />
              Về trang chủ
            </Link>
            <Link href="/login" className="hover:text-ink">
              Đăng nhập
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

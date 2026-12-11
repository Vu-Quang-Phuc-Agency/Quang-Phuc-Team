import Link from "next/link";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { TextReveal } from "./text-reveal";

const LINKS = [
  { href: "#capcut-la-gi", label: "CapCut là gì" },
  { href: "#gia-nhap-team", label: "Team AGC" },
  { href: "#tinh-nang", label: "Tính năng" },
  { href: "#quy-trinh", label: "Quy trình" },
  { href: "#so-sanh", label: "So sánh" },
  { href: "#faq", label: "Hỏi đáp" },
];

export function SiteFooter({ signedIn, contactUrl }: { signedIn: boolean; contactUrl: string }) {
  const isExternal = /^https?:/i.test(contactUrl);

  return (
    <footer className="border-t border-line bg-card/60">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-md focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              <BrandMark size="sm" />
              <span className="text-sm font-bold tracking-[-0.01em] text-ink">Agency Quang Phúc</span>
            </Link>
            <TextReveal as="p" variant="copy" delay={80} className="mt-3 text-sm leading-6 text-body">
              Cẩm nang CapCut dành cho creator và editor: hiểu công cụ, nắm quy trình và gia nhập team AGC Quang Phúc.
            </TextReveal>
          </div>

          <nav aria-label="Liên kết chân trang" className="flex flex-wrap gap-x-6 gap-y-2">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-body transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                {link.label}
              </a>
            ))}
            {signedIn ? (
              <Link
                href="/overview"
                className="text-sm font-medium text-body transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                Vào ứng dụng
              </Link>
            ) : contactUrl ? (
              <a
                href={contactUrl}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noreferrer" : undefined}
                className="text-sm font-medium text-body transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                Liên hệ
              </a>
            ) : null}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-line pt-5 text-caption text-muted sm:flex-row sm:items-center sm:justify-between">
          <TextReveal as="p" variant="soft" delay={120}>
            © {new Date().getFullYear()} Agency Quang Phúc. All rights reserved.
          </TextReveal>
          <TextReveal as="p" variant="soft" delay={160}>
            Nội dung tham khảo về CapCut · Không phải trang chính thức của CapCut
          </TextReveal>
        </div>
      </div>
    </footer>
  );
}

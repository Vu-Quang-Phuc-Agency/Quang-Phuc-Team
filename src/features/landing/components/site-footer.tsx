import { BrandMark } from "@/features/auth/components/brand-mark";
import { LANDING_CONTAINER, LANDING_NAV } from "./landing-layout";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className={`${LANDING_CONTAINER} flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="flex items-center gap-2.5">
          <BrandMark size="sm" className="size-8" />
          <p className="text-sm text-muted">© {new Date().getFullYear()} Agency Quang Phúc</p>
        </div>
        <nav aria-label="Liên kết chân trang" className="flex flex-wrap gap-x-5 gap-y-2">
          {LANDING_NAV.map((item) => (
            <a key={item.href} href={item.href} className="text-sm text-muted transition-colors hover:text-ink">
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

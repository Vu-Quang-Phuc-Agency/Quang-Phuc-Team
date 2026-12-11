"use client";
import { AtSign, ExternalLink, MessageCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ContactLink = {
  href: string;
  label: string;
  icon: ReactNode;
};

function isExternal(href: string) {
  return /^https?:/i.test(href);
}

function displayHost(href: string) {
  if (!/^https?:/i.test(href)) return href.replace(/^(tel:|mailto:)/i, "");
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return href;
  }
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden>
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.436H7.078v-3.491h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.491h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
    </svg>
  );
}

function ZaloIcon() {
  return <span className="text-[10px] leading-none font-bold tracking-tight">Zalo</span>;
}

const ICONS = {
  facebook: <FacebookIcon />,
  zalo: <ZaloIcon />,
  threads: <AtSign className="size-5" aria-hidden />,
  contact: <MessageCircle className="size-5" aria-hidden />,
};

export function QuickContact({
  contactUrl,
  facebookUrl,
  zaloUrl,
  threadsUrl,
}: {
  contactUrl: string;
  facebookUrl: string;
  zaloUrl: string;
  threadsUrl: string;
}) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const links: ContactLink[] = [];
  if (facebookUrl) links.push({ href: facebookUrl, label: "Facebook", icon: ICONS.facebook });
  if (zaloUrl) links.push({ href: zaloUrl, label: "Zalo", icon: ICONS.zalo });
  if (threadsUrl) links.push({ href: threadsUrl, label: "Threads", icon: ICONS.threads });
  if (contactUrl) links.push({ href: contactUrl, label: "Liên hệ", icon: ICONS.contact });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  useEffect(() => {
    const target = document.getElementById("gia-nhap-team");
    if (!target || !("IntersectionObserver" in window)) return;

    const mobile = window.matchMedia("(max-width: 639px)");
    let teamInView = false;
    const sync = () => {
      const shouldHide = teamInView && mobile.matches;
      setHidden(shouldHide);
      if (shouldHide) setOpen(false);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        teamInView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.15 },
    );
    observer.observe(target);
    mobile.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      mobile.removeEventListener("change", sync);
    };
  }, []);

  if (links.length === 0) return null;

  return (
    <div
      ref={rootRef}
      className={cn(
        "fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3 transition-opacity duration-300 sm:right-6 sm:bottom-6",
        hidden && "pointer-events-none opacity-0",
      )}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
    >
      <div
        id="quick-contact-menu"
        aria-hidden={!open}
        className={cn(
          "w-[min(18rem,calc(100vw-2rem))] origin-bottom-right rounded-xl border border-line bg-card p-2 shadow-overlay transition-all duration-200",
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-2 scale-95 opacity-0",
        )}
      >
        <p className="px-3 pt-2 pb-1 text-caption font-semibold tracking-[0.14em] text-muted uppercase">
          Liên hệ nhanh
        </p>
        <div className="flex flex-col">
          {links.map((link) => {
            const external = isExternal(link.href);
            return (
              <a
                key={`${link.label}-${link.href}`}
                href={link.href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer" : undefined}
                tabIndex={open && !hidden ? 0 : -1}
                onClick={() => setOpen(false)}
                className="group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-surface focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand-ink transition-colors group-hover:bg-brand-tint-strong group-hover:text-ink">
                  {link.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{link.label}</span>
                  <span className="block truncate text-caption text-muted">{displayHost(link.href)}</span>
                </span>
                <ExternalLink
                  className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden
                />
              </a>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        aria-label={open ? "Đóng liên hệ nhanh" : "Mở liên hệ nhanh"}
        aria-expanded={open}
        aria-controls="quick-contact-menu"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex size-14 items-center justify-center rounded-full shadow-float transition-all duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-95 [&_svg]:size-6",
          open ? "bg-night text-white hover:bg-night-soft" : "bg-brand text-night hover:bg-brand-strong",
        )}
      >
        {open ? <X aria-hidden /> : <MessageCircle aria-hidden />}
      </button>
    </div>
  );
}

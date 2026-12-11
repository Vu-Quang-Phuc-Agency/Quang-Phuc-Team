"use client";
import { Download, Share, Smartphone } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { toast } from "@/components/ui/toaster";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function subscribeStandalone(onChange: () => void) {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onChange);
  };
}

function getStandaloneSnapshot() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getServerStandaloneSnapshot() {
  return true;
}

function subscribeNever() {
  return () => {};
}

function getIOSSnapshot() {
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (window.navigator.maxTouchPoints > 1 && /macintosh/i.test(ua));
}

function getServerIOSSnapshot() {
  return false;
}

export function InstallAppCard() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const isStandalone = useSyncExternalStore(subscribeStandalone, getStandaloneSnapshot, getServerStandaloneSnapshot);
  const isIOS = useSyncExternalStore(subscribeNever, getIOSSnapshot, getServerIOSSnapshot);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isStandalone || (!promptEvent && !isIOS)) return null;

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") {
      setPromptEvent(null);
    } else {
      toast.info("Bạn có thể cài app sau từ menu trình duyệt.");
    }
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <IconTile icon={Smartphone} tone="brand" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Cài app lên điện thoại</p>
          <p className="text-caption text-muted">Mở nhanh như app, không cần gõ địa chỉ web.</p>
        </div>
        {promptEvent ? (
          <Button size="sm" onClick={install}>
            <Download aria-hidden />
            Cài
          </Button>
        ) : null}
      </div>

      {isIOS ? (
        <ol className="flex flex-col gap-1.5 rounded-md bg-surface/70 p-3 text-sm text-body">
          <li>1. Mở trang này bằng Safari.</li>
          <li className="flex items-center gap-1.5">
            2. Nhấn nút Chia sẻ
            <Share className="size-4 text-brand-ink" aria-hidden />
            trên thanh công cụ.
          </li>
          <li>3. Chọn “Thêm vào Màn hình chính”.</li>
        </ol>
      ) : null}
    </Card>
  );
}

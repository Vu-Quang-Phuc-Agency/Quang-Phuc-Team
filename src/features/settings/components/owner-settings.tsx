"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Mail, RefreshCw, Search, Send, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { unwrap } from "@/lib/result";
import {
  getOwnerSettingsAction,
  sendTestEmailAction,
  setAiSettingsAction,
  setContactUrlAction,
  setInstagramSettingsAction,
  setMailSettingsAction,
  setSeoSettingsAction,
  setTeamInfoAction,
} from "../actions";

function ContactLinkCard({ initialValue }: { initialValue: string }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(initialValue);
  const [pending, setPending] = useState(false);

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-semibold text-ink">Link liên hệ công khai</p>
        <p className="mt-1 text-caption text-body">
          Hiển thị trong nút liên hệ nhanh ở góc trang chủ. Hỗ trợ https://, tel: và mailto:. Để trống để ẩn nút.
        </p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setContactUrlAction({ value });
          setPending(false);
          if (result.ok) {
            setValue(result.data.value);
            toast.success(result.data.value ? "Đã lưu link liên hệ." : "Đã ẩn nút liên hệ.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div className="min-w-0 flex-1">
          <Label htmlFor="contact-url">Link liên hệ</Label>
          <Input
            id="contact-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            placeholder="https://zalo.me/…"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <Button type="submit" loading={pending} className="sm:w-auto">
          Lưu link
        </Button>
      </form>
    </Card>
  );
}

function TeamInfoCard({
  initialValue,
}: {
  initialValue: {
    referralCode: string;
    facebookUrl: string;
    zaloUrl: string;
    zaloGroupUrl: string;
    threadsUrl: string;
  };
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialValue);
  const [pending, setPending] = useState(false);

  const setField = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <UsersRound className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Thông tin team</p>
          <p className="mt-1 text-caption text-body">
            Mã giới thiệu và nút Zalo hiển thị trên trang chủ hướng dẫn đăng ký. Facebook và Threads hiện trong nút liên
            hệ nhanh. Để trống link để ẩn nút tương ứng.
          </p>
        </div>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setTeamInfoAction(form);
          setPending(false);
          if (result.ok) {
            setForm(result.data);
            toast.success("Đã lưu thông tin team.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div>
          <Label htmlFor="referral-code">Mã giới thiệu</Label>
          <Input
            id="referral-code"
            maxLength={50}
            placeholder="YDFMM3RI"
            value={form.referralCode}
            onChange={(event) => setField("referralCode", event.target.value)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="zalo-url">Link Zalo cá nhân (nút Liên hệ Zalo)</Label>
            <Input
              id="zalo-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://zalo.me/..."
              value={form.zaloUrl}
              onChange={(event) => setField("zaloUrl", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="zalo-group-url">Link nhóm Zalo (nút Tham gia nhóm)</Label>
            <Input
              id="zalo-group-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://zalo.me/g/..."
              value={form.zaloGroupUrl}
              onChange={(event) => setField("zaloGroupUrl", event.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="facebook-url">Link Facebook</Label>
            <Input
              id="facebook-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://www.facebook.com/..."
              value={form.facebookUrl}
              onChange={(event) => setField("facebookUrl", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="threads-url">Link Threads</Label>
            <Input
              id="threads-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://www.threads.com/@qphucs"
              value={form.threadsUrl}
              onChange={(event) => setField("threadsUrl", event.target.value)}
            />
          </div>
        </div>
        <Button type="submit" loading={pending} className="self-start">
          Lưu thông tin team
        </Button>
      </form>
    </Card>
  );
}

type SeoValue = {
  siteName: string;
  siteUrl: string;
  title: string;
  description: string;
  keywords: string;
  image: string;
  googleVerification: string;
};

type MailValue = {
  enabled: boolean;
  host: string;
  port: string;
  secure: boolean;
  user: string;
  fromName: string;
  fromEmail: string;
  notifyEmail: string;
  passwordSet: boolean;
};

function SeoCard({ initialValue }: { initialValue: SeoValue }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialValue);
  const [pending, setPending] = useState(false);

  const setField = (key: keyof SeoValue, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <Search className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Cài đặt SEO</p>
          <p className="mt-1 text-caption text-body">
            Áp dụng cho thẻ meta, tiêu đề trang chủ và ảnh chia sẻ mạng xã hội. Từ khoá cách nhau bằng dấu phẩy.
          </p>
        </div>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setSeoSettingsAction(form);
          setPending(false);
          if (result.ok) {
            setForm(result.data);
            toast.success("Đã lưu cài đặt SEO.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="seo-site-name">Tên website</Label>
            <Input
              id="seo-site-name"
              maxLength={80}
              value={form.siteName}
              onChange={(event) => setField("siteName", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="seo-site-url">URL website</Label>
            <Input
              id="seo-site-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://vuquangphuc.com"
              value={form.siteUrl}
              onChange={(event) => setField("siteUrl", event.target.value)}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="seo-title">Tiêu đề trang chủ</Label>
          <Input
            id="seo-title"
            maxLength={120}
            value={form.title}
            onChange={(event) => setField("title", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="seo-description">Mô tả SEO</Label>
          <Textarea
            id="seo-description"
            maxLength={320}
            value={form.description}
            onChange={(event) => setField("description", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="seo-keywords">Từ khoá SEO</Label>
          <Input
            id="seo-keywords"
            maxLength={300}
            placeholder="nhà sáng tạo mẫu CapCut, Quang Phúc"
            value={form.keywords}
            onChange={(event) => setField("keywords", event.target.value)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="seo-image">Ảnh chia sẻ (OG)</Label>
            <Input
              id="seo-image"
              type="text"
              maxLength={500}
              placeholder="/brand/og-image-v2.png"
              value={form.image}
              onChange={(event) => setField("image", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="seo-google-verification">Mã xác minh Google</Label>
            <Input
              id="seo-google-verification"
              maxLength={300}
              placeholder="Dán mã hoặc thẻ meta google-site-verification"
              value={form.googleVerification}
              onChange={(event) => setField("googleVerification", event.target.value)}
            />
          </div>
        </div>
        <Button type="submit" loading={pending} className="self-start">
          Lưu cài đặt SEO
        </Button>
      </form>
    </Card>
  );
}

function MailCard({ initialValue }: { initialValue: MailValue }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialValue);
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testTo, setTestTo] = useState(initialValue.notifyEmail || initialValue.fromEmail);

  const setField = <K extends keyof MailValue>(key: K, value: MailValue[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <Mail className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Cài đặt email (SMTP)</p>
          <p className="mt-1 text-caption text-body">
            Dùng để gửi email hệ thống và thông báo. Mật khẩu chỉ lưu phía server, không hiển thị lại.
          </p>
        </div>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setMailSettingsAction({
            enabled: form.enabled,
            host: form.host,
            port: form.port,
            secure: form.secure,
            user: form.user,
            password: password || undefined,
            clearPassword,
            fromName: form.fromName,
            fromEmail: form.fromEmail,
            notifyEmail: form.notifyEmail,
          });
          setPending(false);
          if (result.ok) {
            setForm(result.data);
            setPassword("");
            setClearPassword(false);
            if (!testTo) setTestTo(result.data.notifyEmail || result.data.fromEmail);
            toast.success("Đã lưu cài đặt email.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              className="size-5 accent-brand-ink"
              checked={form.enabled}
              onChange={(event) => setField("enabled", event.target.checked)}
            />
            Bật gửi email
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              className="size-5 accent-brand-ink"
              checked={form.secure}
              onChange={(event) => setField("secure", event.target.checked)}
            />
            Dùng SSL/TLS (thường là cổng 465)
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
          <div>
            <Label htmlFor="mail-host">SMTP host</Label>
            <Input
              id="mail-host"
              maxLength={255}
              placeholder="smtp.gmail.com"
              value={form.host}
              onChange={(event) => setField("host", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mail-port">Cổng</Label>
            <Input
              id="mail-port"
              inputMode="numeric"
              maxLength={5}
              placeholder="587"
              value={form.port}
              onChange={(event) => setField("port", event.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="mail-user">Tài khoản SMTP</Label>
            <Input
              id="mail-user"
              autoComplete="username"
              maxLength={255}
              placeholder="team@example.com"
              value={form.user}
              onChange={(event) => setField("user", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mail-password">Mật khẩu SMTP</Label>
            <Input
              id="mail-password"
              type="password"
              autoComplete="new-password"
              maxLength={500}
              placeholder={form.passwordSet ? "Đã lưu — để trống để giữ nguyên" : "Mật khẩu SMTP"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        </div>
        {form.passwordSet ? (
          <label className="flex items-center gap-2 text-caption font-semibold text-muted">
            <input
              type="checkbox"
              className="size-4 accent-brand-ink"
              checked={clearPassword}
              onChange={(event) => setClearPassword(event.target.checked)}
            />
            Xoá mật khẩu đã lưu
          </label>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="mail-from-name">Tên người gửi</Label>
            <Input
              id="mail-from-name"
              maxLength={100}
              placeholder="Quang Phúc Team"
              value={form.fromName}
              onChange={(event) => setField("fromName", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mail-from-email">Email người gửi</Label>
            <Input
              id="mail-from-email"
              type="email"
              autoComplete="email"
              maxLength={254}
              placeholder="team@example.com"
              value={form.fromEmail}
              onChange={(event) => setField("fromEmail", event.target.value)}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="mail-notify-email">Email nhận thông báo</Label>
          <Input
            id="mail-notify-email"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="admin@example.com"
            value={form.notifyEmail}
            onChange={(event) => setField("notifyEmail", event.target.value)}
          />
        </div>
        <Button type="submit" loading={pending} className="self-start">
          Lưu cài đặt email
        </Button>
      </form>

      <form
        className="flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          setTesting(true);
          const result = await sendTestEmailAction({ to: testTo });
          setTesting(false);
          if (result.ok) toast.success(`Đã gửi email thử tới ${result.data.to}.`);
          else toast.error(result.error.message);
        }}
      >
        <div className="min-w-0 flex-1">
          <Label htmlFor="mail-test-to">Gửi email thử</Label>
          <Input
            id="mail-test-to"
            type="email"
            maxLength={254}
            placeholder="Để trống để gửi tới email nhận thông báo"
            value={testTo}
            onChange={(event) => setTestTo(event.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" loading={testing} className="sm:w-auto">
          <Send aria-hidden />
          Gửi thử
        </Button>
      </form>
      <p className="text-caption text-muted">Lưu cài đặt trước khi gửi thử để dùng cấu hình mới nhất.</p>
    </Card>
  );
}

function InstagramSettingsCard({ initialValue }: { initialValue: { sessionSet: boolean } }) {
  const queryClient = useQueryClient();
  const [sessionSet, setSessionSet] = useState(initialValue.sessionSet);
  const [sessionId, setSessionId] = useState("");
  const [clearSession, setClearSession] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
            <Camera className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">Tải ảnh & video Instagram (Cookie tùy chọn)</p>
            <p className="mt-1 text-caption text-body">
              Mặc định hệ thống tải bài công khai miễn phí không cần đăng nhập. Nếu Instagram chặn IP máy chủ hoặc không
              lấy được bài nhiều ảnh, admin có thể dán cookie <code className="font-mono">sessionid</code> tại đây để ổn
              định hơn. Giá trị chỉ lưu phía server, không hiển thị lại.
            </p>
          </div>
        </div>
        <Badge variant={sessionSet ? "success" : "neutral"}>{sessionSet ? "Đang dùng cookie" : "Miễn phí"}</Badge>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setInstagramSettingsAction({
            sessionId: sessionId || undefined,
            clearSession,
          });
          setPending(false);
          if (result.ok) {
            setSessionSet(result.data.sessionSet);
            setSessionId("");
            setClearSession(false);
            toast.success(
              clearSession
                ? "Đã xóa cookie Instagram. Chuyển về chế độ miễn phí."
                : result.data.sessionSet
                  ? "Đã lưu cookie Instagram."
                  : "Không có thay đổi.",
            );
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div>
          <Label htmlFor="instagram-session-id">Cookie sessionid</Label>
          <Input
            id="instagram-session-id"
            type="password"
            autoComplete="new-password"
            maxLength={2000}
            placeholder={
              sessionSet
                ? "Đã lưu — để trống để giữ nguyên"
                : "Dán giá trị sessionid (hoặc chuỗi Cookie có sessionid=…)"
            }
            value={sessionId}
            disabled={pending || clearSession}
            onChange={(event) => setSessionId(event.target.value)}
          />
        </div>
        {sessionSet ? (
          <label className="flex items-center gap-2 text-caption font-semibold text-muted">
            <input
              type="checkbox"
              className="size-4 accent-brand-ink"
              checked={clearSession}
              disabled={pending}
              onChange={(event) => setClearSession(event.target.checked)}
            />
            Xóa sessionid đã lưu
          </label>
        ) : null}
        <Button type="submit" loading={pending} disabled={!sessionId.trim() && !clearSession} className="self-start">
          Lưu cấu hình Instagram
        </Button>
      </form>
    </Card>
  );
}

type AiSettingsValue = {
  groqKeySet: boolean;
  geminiKeySet: boolean;
  openrouterKeySet: boolean;
  cfAccountId: string;
  cfTokenSet: boolean;
  imageProvider: "cloudflare" | "gemini";
  dailyImageLimit: number;
  retentionDays: 7 | 14 | 30;
};

function AiSettingsCard({ initialValue }: { initialValue: AiSettingsValue }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState(initialValue);
  const [groqApiKey, setGroqApiKey] = useState("");
  const [clearGroqKey, setClearGroqKey] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [clearGeminiKey, setClearGeminiKey] = useState(false);
  const [openrouterApiKey, setOpenrouterApiKey] = useState("");
  const [clearOpenrouterKey, setClearOpenrouterKey] = useState(false);
  const [cfToken, setCfToken] = useState("");
  const [clearCfToken, setClearCfToken] = useState(false);
  const [pending, setPending] = useState(false);

  const chatProviderCount = [state.groqKeySet, state.geminiKeySet, state.openrouterKeySet].filter(Boolean).length;
  const imageReady =
    state.imageProvider === "gemini" ? state.geminiKeySet : Boolean(state.cfAccountId && state.cfTokenSet);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">Trợ lý AI — Chat viết Prompt &amp; Tạo ảnh</p>
            <p className="mt-1 text-caption text-body">
              Chat tự chuyển dự phòng theo thứ tự Groq → Gemini → OpenRouter (0đ). Tạo ảnh mặc định dùng Cloudflare
              FLUX.1 [schnell] (0đ) và có công tắc nâng cấp Gemini Image khi cần ảnh mẫu hoặc chữ tiếng Việt chuẩn. Các
              khóa bí mật chỉ lưu ở server, không hiển thị lại.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={chatProviderCount > 0 ? "success" : "neutral"}>Chat: {chatProviderCount}/3 nguồn</Badge>
          <Badge variant={imageReady ? "brand" : "neutral"}>
            {state.imageProvider === "gemini" ? "Ảnh: Gemini Image" : "Ảnh: Cloudflare FLUX (0đ)"}
          </Badge>
        </div>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setAiSettingsAction({
            groqApiKey: groqApiKey || undefined,
            clearGroqKey,
            geminiApiKey: geminiApiKey || undefined,
            clearGeminiKey,
            openrouterApiKey: openrouterApiKey || undefined,
            clearOpenrouterKey,
            cfAccountId: state.cfAccountId,
            cfApiToken: cfToken || undefined,
            clearCfToken,
            imageProvider: state.imageProvider,
            dailyImageLimit: state.dailyImageLimit,
            retentionDays: state.retentionDays,
          });
          setPending(false);
          if (result.ok) {
            setState(result.data);
            setGroqApiKey("");
            setClearGroqKey(false);
            setGeminiApiKey("");
            setClearGeminiKey(false);
            setOpenrouterApiKey("");
            setClearOpenrouterKey(false);
            setCfToken("");
            setClearCfToken(false);
            toast.success("Đã lưu cấu hình Trợ lý AI.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else {
            toast.error(result.error.message);
          }
        }}
      >
        <div className="flex flex-col gap-3 rounded-md border border-line bg-surface/40 p-3">
          <p className="text-caption font-semibold text-ink">1. Nguồn Chat viết Prompt (tự dự phòng)</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-groq-key">Groq API Key (ưu tiên 1)</Label>
              <Input
                id="ai-groq-key"
                type="password"
                autoComplete="new-password"
                maxLength={500}
                placeholder={state.groqKeySet ? "Đã lưu — để trống để giữ" : "gsk_..."}
                value={groqApiKey}
                disabled={pending || clearGroqKey}
                onChange={(event) => setGroqApiKey(event.target.value)}
              />
              {state.groqKeySet ? (
                <label className="flex items-center gap-2 text-caption text-muted">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-ink"
                    checked={clearGroqKey}
                    disabled={pending}
                    onChange={(event) => setClearGroqKey(event.target.checked)}
                  />
                  Xóa key Groq
                </label>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-gemini-key">Gemini API Key (ưu tiên 2 / Ảnh)</Label>
              <Input
                id="ai-gemini-key"
                type="password"
                autoComplete="new-password"
                maxLength={500}
                placeholder={state.geminiKeySet ? "Đã lưu — để trống để giữ" : "AIza..."}
                value={geminiApiKey}
                disabled={pending || clearGeminiKey}
                onChange={(event) => setGeminiApiKey(event.target.value)}
              />
              {state.geminiKeySet ? (
                <label className="flex items-center gap-2 text-caption text-muted">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-ink"
                    checked={clearGeminiKey}
                    disabled={pending}
                    onChange={(event) => setClearGeminiKey(event.target.checked)}
                  />
                  Xóa key Gemini
                </label>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-openrouter-key">OpenRouter API Key (ưu tiên 3)</Label>
              <Input
                id="ai-openrouter-key"
                type="password"
                autoComplete="new-password"
                maxLength={500}
                placeholder={state.openrouterKeySet ? "Đã lưu — để trống để giữ" : "sk-or-v1-..."}
                value={openrouterApiKey}
                disabled={pending || clearOpenrouterKey}
                onChange={(event) => setOpenrouterApiKey(event.target.value)}
              />
              {state.openrouterKeySet ? (
                <label className="flex items-center gap-2 text-caption text-muted">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-ink"
                    checked={clearOpenrouterKey}
                    disabled={pending}
                    onChange={(event) => setClearOpenrouterKey(event.target.checked)}
                  />
                  Xóa key OpenRouter
                </label>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-md border border-line bg-surface/40 p-3">
          <p className="text-caption font-semibold text-ink">2. Công cụ Tạo ảnh AI</p>
          <div>
            <Label htmlFor="ai-image-provider">Chế độ tạo ảnh đang bật</Label>
            <Select
              id="ai-image-provider"
              value={state.imageProvider}
              disabled={pending}
              onChange={(event) =>
                setState((current) => ({
                  ...current,
                  imageProvider: event.target.value === "gemini" ? "gemini" : "cloudflare",
                }))
              }
            >
              <option value="cloudflare">Cloudflare FLUX.1 [schnell] — Miễn phí 0đ (~100–150 ảnh/ngày)</option>
              <option value="gemini">Gemini Image (Nâng cấp — hỗ trợ ảnh mẫu &amp; chữ tiếng Việt)</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ai-cf-account-id">Cloudflare Account ID</Label>
              <Input
                id="ai-cf-account-id"
                maxLength={128}
                placeholder="32 ký tự hex trong Cloudflare Dashboard"
                value={state.cfAccountId}
                disabled={pending}
                onChange={(event) => setState((current) => ({ ...current, cfAccountId: event.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-cf-token">Cloudflare Workers AI API Token</Label>
              <Input
                id="ai-cf-token"
                type="password"
                autoComplete="new-password"
                maxLength={500}
                placeholder={state.cfTokenSet ? "Đã lưu — để trống để giữ" : "API Token có quyền Workers AI"}
                value={cfToken}
                disabled={pending || clearCfToken}
                onChange={(event) => setCfToken(event.target.value)}
              />
              {state.cfTokenSet ? (
                <label className="flex items-center gap-2 text-caption text-muted">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-ink"
                    checked={clearCfToken}
                    disabled={pending}
                    onChange={(event) => setClearCfToken(event.target.checked)}
                  />
                  Xóa token Cloudflare
                </label>
              ) : null}
            </div>
          </div>
          {state.imageProvider === "gemini" ? (
            <p className="text-caption text-muted">
              Chế độ Gemini Image sử dụng chung Gemini API Key ở mục 1 (cần key có hạn mức tạo ảnh).
            </p>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ai-daily-limit">Hạn mức ảnh / thành viên / ngày (0 = không giới hạn)</Label>
            <Input
              id="ai-daily-limit"
              type="number"
              inputMode="numeric"
              min={0}
              max={500}
              value={state.dailyImageLimit}
              disabled={pending}
              onChange={(event) =>
                setState((current) => ({
                  ...current,
                  dailyImageLimit: Math.max(0, Math.min(500, Number(event.target.value) || 0)),
                }))
              }
            />
            <p className="mt-1 text-caption text-muted">Admin luôn không bị giới hạn. Reset mỗi ngày lúc 00:00 (VN).</p>
          </div>
          <div>
            <Label htmlFor="ai-retention-days">Tự dọn ảnh AI cũ trên VPS sau</Label>
            <Select
              id="ai-retention-days"
              value={state.retentionDays}
              disabled={pending}
              onChange={(event) => {
                const days = Number(event.target.value);
                setState((current) => ({
                  ...current,
                  retentionDays: days === 7 || days === 30 ? days : 14,
                }));
              }}
            >
              <option value={7}>7 ngày</option>
              <option value={14}>14 ngày (khuyên dùng)</option>
              <option value={30}>30 ngày</option>
            </Select>
          </div>
        </div>

        <Button type="submit" loading={pending} className="self-start">
          Lưu cấu hình Trợ lý AI
        </Button>
      </form>
    </Card>
  );
}

export function OwnerSettings() {
  const query = useQuery({
    queryKey: ["owner-settings"],
    queryFn: async () => unwrap(await getOwnerSettingsAction({})),
  });

  if (query.isPending) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (query.isError) {
    return (
      <p role="alert" className="text-sm text-danger-ink">
        {query.error.message}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Cài đặt"
        description="Cấu hình chung cho toàn hệ thống."
        action={
          <Badge variant="brand">
            <ShieldCheck aria-hidden /> Quản trị
          </Badge>
        }
      />
      <ContactLinkCard initialValue={query.data.contactUrl} />
      <TeamInfoCard
        initialValue={{
          referralCode: query.data.referralCode,
          facebookUrl: query.data.facebookUrl,
          zaloUrl: query.data.zaloUrl,
          zaloGroupUrl: query.data.zaloGroupUrl,
          threadsUrl: query.data.threadsUrl,
        }}
      />
      <SeoCard initialValue={query.data.seo} />
      <MailCard initialValue={query.data.mail} />
      <AiSettingsCard initialValue={query.data.ai} />
      <InstagramSettingsCard initialValue={query.data.instagram} />
      <Card className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <RefreshCw className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Quét trend thủ công</h2>
          <p className="text-caption text-body">
            Admin bấm “Quét TikTok” hoặc “Quét CapCut” trong trang Duyệt xu hướng; không chạy worker nền.
          </p>
        </div>
      </Card>
    </div>
  );
}

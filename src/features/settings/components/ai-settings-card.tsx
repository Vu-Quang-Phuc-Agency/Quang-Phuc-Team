"use client";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, ExternalLink, LoaderCircle, Sparkles } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { setAiSettingsAction, testAiProviderAction } from "../actions";
import { cloudflareAccountIdProblem, type AI_CHECK_TARGETS } from "../schemas";

export type AiSettingsValue = {
  groqKeySet: boolean;
  geminiKeySet: boolean;
  openrouterKeySet: boolean;
  cfAccountId: string;
  cfTokenSet: boolean;
  imageProvider: "cloudflare" | "gemini";
  dailyImageLimit: number;
  retentionDays: 7 | 14 | 30;
};

type CheckTarget = (typeof AI_CHECK_TARGETS)[number];
type CheckState = { status: "running" } | { status: "done"; ok: boolean; message: string };
type Secret = { value: string; clear: boolean };

const EMPTY: Secret = { value: "", clear: false };
const TARGET_LABEL: Record<CheckTarget, string> = {
  groq: "Chat Groq",
  gemini: "Chat Gemini",
  openrouter: "Chat OpenRouter",
  image: "Tạo ảnh",
};

const configuredTargets = (value: AiSettingsValue): CheckTarget[] => [
  ...(value.groqKeySet ? (["groq"] as const) : []),
  ...(value.geminiKeySet ? (["gemini"] as const) : []),
  ...(value.openrouterKeySet ? (["openrouter"] as const) : []),
  ...(value.cfAccountId && value.cfTokenSet ? (["image"] as const) : []),
];

/** Password box that never shows a saved key again: leave it empty to keep the key, tick to delete it. */
function SecretField({
  id,
  label,
  placeholder,
  help,
  href,
  saved,
  secret,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  help: string;
  href: string;
  saved: boolean;
  secret: Secret;
  disabled: boolean;
  onChange: (next: Secret) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          type="password"
          autoComplete="new-password"
          maxLength={500}
          aria-describedby={`${id}-help`}
          placeholder={saved ? "Đã lưu, để trống để giữ" : placeholder}
          value={secret.value}
          disabled={disabled || secret.clear}
          onChange={(event) => onChange({ ...secret, value: event.target.value })}
        />
      </div>
      <p id={`${id}-help`} className="text-caption text-muted">
        {help}{" "}
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-brand-ink underline-offset-2 hover:underline focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          Mở trang lấy khóa
          <ExternalLink className="size-3" aria-hidden />
        </a>
      </p>
      {saved ? (
        <label className="flex min-h-9 items-center gap-2 text-caption text-muted">
          <input
            type="checkbox"
            className="size-4 accent-brand-ink"
            checked={secret.clear}
            disabled={disabled}
            onChange={(event) => onChange({ value: "", clear: event.target.checked })}
          />
          Xóa khóa đã lưu
        </label>
      ) : null}
    </div>
  );
}

export function AiSettingsCard({ initialValue }: { initialValue: AiSettingsValue }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState(initialValue);
  const [groq, setGroq] = useState(EMPTY);
  const [gemini, setGemini] = useState(EMPTY);
  const [openrouter, setOpenrouter] = useState(EMPTY);
  const [cfToken, setCfToken] = useState(EMPTY);
  const [pending, setPending] = useState(false);
  const [checks, setChecks] = useState<Partial<Record<CheckTarget, CheckState>>>({});

  const chatCount = [state.groqKeySet, state.geminiKeySet, state.openrouterKeySet].filter(Boolean).length;
  const imageReady =
    state.imageProvider === "gemini" ? state.geminiKeySet : Boolean(state.cfAccountId && state.cfTokenSet);
  const accountIdProblem = cloudflareAccountIdProblem(state.cfAccountId);
  const checking = Object.values(checks).some((check) => check?.status === "running");

  async function runChecks(targets: CheckTarget[]) {
    setChecks(Object.fromEntries(targets.map((target) => [target, { status: "running" }])));
    await Promise.all(
      targets.map(async (target) => {
        const result = await testAiProviderAction({ target }).catch(() => null);
        setChecks((current) => ({
          ...current,
          [target]: result?.ok
            ? { status: "done", ok: result.data.ok, message: result.data.message }
            : { status: "done", ok: false, message: result?.error.message ?? "Không kiểm tra được. Hãy thử lại." },
        }));
      }),
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Trợ lý AI</p>
            <p className="mt-1 text-caption text-body">
              Chat chỉ cần 1 trong 3 khóa. Có nhiều khóa thì web tự chuyển khi một nơi hết lượt. Khóa chỉ lưu trên máy
              chủ và không hiện lại.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <Badge variant={chatCount > 0 ? "success" : "warning"}>
            {chatCount > 0 ? `Chat: ${chatCount}/3 khóa` : "Chat: chưa có khóa"}
          </Badge>
          <Badge variant={imageReady ? "success" : "warning"}>
            {imageReady ? "Tạo ảnh: đã có khóa" : "Tạo ảnh: chưa có khóa"}
          </Badge>
        </div>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setAiSettingsAction({
            groqApiKey: groq.value || undefined,
            clearGroqKey: groq.clear,
            geminiApiKey: gemini.value || undefined,
            clearGeminiKey: gemini.clear,
            openrouterApiKey: openrouter.value || undefined,
            clearOpenrouterKey: openrouter.clear,
            cfAccountId: state.cfAccountId,
            cfApiToken: cfToken.value || undefined,
            clearCfToken: cfToken.clear,
            imageProvider: state.imageProvider,
            dailyImageLimit: state.dailyImageLimit,
            retentionDays: state.retentionDays,
          });
          setPending(false);
          if (!result.ok) {
            toast.error(result.error.fields?.cfAccountId ?? result.error.message);
            return;
          }
          setState(result.data);
          setGroq(EMPTY);
          setGemini(EMPTY);
          setOpenrouter(EMPTY);
          setCfToken(EMPTY);
          toast.success("Đã lưu cấu hình Trợ lý AI.");
          void queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          void queryClient.invalidateQueries({ queryKey: ["ai-studio-status"] });
          await runChecks(configuredTargets(result.data));
        }}
      >
        <fieldset className="flex flex-col gap-3 rounded-md border border-line bg-surface/40 p-3">
          <legend className="sr-only">Khóa cho phần chat</legend>
          <p className="text-sm font-semibold text-ink">1. Chat viết prompt</p>
          <div className="grid gap-4 lg:grid-cols-3">
            <SecretField
              id="ai-groq-key"
              label="Khóa Groq (nên có)"
              placeholder="gsk_..."
              help="Miễn phí, trả lời nhanh nhất."
              href="https://console.groq.com/keys"
              saved={state.groqKeySet}
              secret={groq}
              disabled={pending}
              onChange={setGroq}
            />
            <SecretField
              id="ai-gemini-key"
              label="Khóa Gemini"
              placeholder="AIza..."
              help="Miễn phí phần chat, dùng khi Groq hết lượt."
              href="https://aistudio.google.com/api-keys"
              saved={state.geminiKeySet}
              secret={gemini}
              disabled={pending}
              onChange={setGemini}
            />
            <SecretField
              id="ai-openrouter-key"
              label="Khóa OpenRouter"
              placeholder="sk-or-v1-..."
              help="Miễn phí 50 câu mỗi ngày, để dự phòng."
              href="https://openrouter.ai/settings/keys"
              saved={state.openrouterKeySet}
              secret={openrouter}
              disabled={pending}
              onChange={setOpenrouter}
            />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3 rounded-md border border-line bg-surface/40 p-3">
          <legend className="sr-only">Khóa cho phần tạo ảnh</legend>
          <p className="text-sm font-semibold text-ink">2. Tạo ảnh</p>
          <div>
            <Label htmlFor="ai-image-provider">Công cụ vẽ ảnh</Label>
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
              <option value="cloudflare">FLUX của Cloudflare: miễn phí, khoảng 90 ảnh/ngày</option>
              <option value="gemini">Gemini Image: mất phí, khoảng 900đ/ảnh, viết chữ Việt tốt</option>
            </Select>
            {state.imageProvider === "gemini" ? (
              <p role="status" className="mt-1.5 text-caption text-warning-ink">
                Gemini Image không có lượt miễn phí. Google tính tiền từng ảnh vào tài khoản của khóa Gemini ở mục 1.
              </p>
            ) : null}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <Label htmlFor="ai-cf-account-id">Cloudflare Account ID</Label>
              <Input
                id="ai-cf-account-id"
                maxLength={128}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Dãy 32 ký tự"
                value={state.cfAccountId}
                disabled={pending}
                onChange={(event) => setState((current) => ({ ...current, cfAccountId: event.target.value }))}
              />
              {accountIdProblem ? (
                <p role="alert" className="mt-1.5 text-caption text-danger-ink">
                  {accountIdProblem}
                </p>
              ) : (
                <p className="mt-1.5 text-caption text-muted">
                  Ở trang Workers AI, bấm Use REST API sẽ thấy cả Account ID và nút tạo token.
                </p>
              )}
            </div>
            <SecretField
              id="ai-cf-token"
              label="Cloudflare API Token"
              placeholder="Token có quyền Workers AI"
              help="Dùng mẫu Workers AI có sẵn."
              href="https://dash.cloudflare.com/?to=/:account/ai/workers-ai"
              saved={state.cfTokenSet}
              secret={cfToken}
              disabled={pending}
              onChange={setCfToken}
            />
          </div>
        </fieldset>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <Label htmlFor="ai-daily-limit">Số ảnh mỗi thành viên mỗi ngày</Label>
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
            <p className="mt-1.5 text-caption text-muted">Điền 0 là không giới hạn. Admin không bị giới hạn.</p>
          </div>
          <div>
            <Label htmlFor="ai-retention-days">Tự xóa ảnh AI cũ sau</Label>
            <Select
              id="ai-retention-days"
              value={state.retentionDays}
              disabled={pending}
              onChange={(event) => {
                const days = Number(event.target.value);
                setState((current) => ({ ...current, retentionDays: days === 7 || days === 30 ? days : 14 }));
              }}
            >
              <option value={7}>7 ngày</option>
              <option value={14}>14 ngày</option>
              <option value={30}>30 ngày</option>
            </Select>
          </div>
        </div>

        {Object.keys(checks).length > 0 ? (
          <ul aria-live="polite" className="flex flex-col divide-y divide-line rounded-md border border-line px-3">
            {(Object.entries(checks) as Array<[CheckTarget, CheckState]>).map(([target, check]) => (
              <li key={target} className="flex items-start gap-2.5 py-2.5 text-sm">
                {check.status === "running" ? (
                  <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin text-muted" aria-hidden />
                ) : check.ok ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger-ink" aria-hidden />
                )}
                <p className="min-w-0 text-body">
                  <span className="font-semibold text-ink">{TARGET_LABEL[target]}:</span>{" "}
                  {check.status === "running" ? "đang thử…" : check.message}
                </p>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending} disabled={checking}>
            Lưu và kiểm tra
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={checking}
            disabled={pending || configuredTargets(state).length === 0}
            onClick={() => void runChecks(configuredTargets(state))}
          >
            Kiểm tra lại
          </Button>
        </div>
      </form>
    </Card>
  );
}

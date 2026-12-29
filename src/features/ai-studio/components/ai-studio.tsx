"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  History,
  ImagePlus,
  MessageSquarePlus,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { CopyButton } from "@/components/ui/copy-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Label, Textarea } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { useSaveFile } from "@/lib/use-save-file";
import {
  deleteAiConversationAction,
  deleteAiGenerationAction,
  generateAiImageAction,
  getAiMessagesAction,
  getAiStudioStatusAction,
  listAiConversationsAction,
  listAiGenerationsAction,
  sendAiChatAction,
} from "../actions";
import {
  AI_ASPECT_RATIOS,
  AI_PROMPT_PRESETS,
  AI_PROVIDER_LABEL,
  stripPromptBlockClient,
  type AiAspectRatioValue,
  type AiGenerationItem,
  type AiMessageItem,
  type AiStudioStatus,
  type AiStudioTab,
} from "../types";

const TABS = [
  { value: "chat" as const, label: "Chat viết Prompt" },
  { value: "image" as const, label: "Tạo ảnh AI" },
];

const MAX_REF_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_REF_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

type ReferenceUpload = {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  previewUrl: string;
  name: string;
};

async function fileToReferenceUpload(file: File): Promise<ReferenceUpload> {
  if (!ALLOWED_REF_MIMES.has(file.type)) {
    throw new Error("Chỉ hỗ trợ ảnh mẫu định dạng JPG, PNG hoặc WebP.");
  }
  if (file.size > MAX_REF_IMAGE_BYTES) {
    throw new Error("Ảnh mẫu tối đa 4 MB. Hãy chọn ảnh nhẹ hơn.");
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Không đọc được ảnh mẫu."));
    reader.readAsDataURL(file);
  });
  const comma = dataUrl.indexOf(",");
  if (comma === -1) throw new Error("Không đọc được ảnh mẫu.");
  return {
    base64: dataUrl.slice(comma + 1),
    mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
    previewUrl: dataUrl,
    name: file.name,
  };
}

export function AiStudio({ initialTab = "chat" }: { initialTab?: AiStudioTab }) {
  const [tab, setTab] = useState<AiStudioTab>(initialTab);
  const [imagePrompt, setImagePrompt] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ["ai-studio-status"],
    queryFn: async () => unwrap(await getAiStudioStatusAction({})),
  });

  function changeTab(next: AiStudioTab) {
    setTab(next);
    const params = new URLSearchParams(window.location.search);
    if (next === "image") params.set("tab", "image");
    else params.delete("tab");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }

  function sendPromptToImageTab(prompt: string) {
    setImagePrompt(prompt);
    changeTab("image");
    toast.info("Đã chuyển prompt sang mục Tạo ảnh AI.");
  }

  const status = statusQuery.data;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Trợ lý AI"
        description="Hoàn thiện prompt ảnh/video và tạo ảnh trực tiếp cho team edit CapCut."
        action={
          status ? (
            <Badge variant="brand">{status.imageProvider === "gemini" ? "Gemini Image" : "FLUX 0đ"}</Badge>
          ) : null
        }
      />

      <SegmentedControl
        options={TABS}
        value={tab}
        onChange={changeTab}
        label="Chọn công cụ AI"
        className="sm:max-w-sm"
      />

      {statusQuery.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : statusQuery.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {statusQuery.error.message}
          </p>
        </Card>
      ) : status ? (
        <>
          <div className={tab === "chat" ? "flex flex-col gap-4" : "hidden"}>
            <PromptChatPanel
              status={status}
              conversationId={activeConversationId}
              onSelectConversation={setActiveConversationId}
              onUsePrompt={sendPromptToImageTab}
            />
          </div>
          <div className={tab === "image" ? "flex flex-col gap-4" : "hidden"}>
            <ImageGeneratorPanel
              status={status}
              conversationId={activeConversationId}
              prompt={imagePrompt}
              onPromptChange={setImagePrompt}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

function PromptChatPanel({
  status,
  conversationId,
  onSelectConversation,
  onUsePrompt,
}: {
  status: AiStudioStatus;
  conversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  onUsePrompt: (prompt: string) => void;
}) {
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [optimisticUserMsg, setOptimisticUserMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversationsQuery = useQuery({
    queryKey: ["ai-conversations"],
    queryFn: async () => unwrap(await listAiConversationsAction({})),
  });

  const messagesQuery = useQuery({
    queryKey: ["ai-messages", conversationId],
    queryFn: async () =>
      conversationId ? unwrap(await getAiMessagesAction({ conversationId })) : ([] as AiMessageItem[]),
    enabled: conversationId !== null,
  });

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      setOptimisticUserMsg(text);
      return unwrap(
        await sendAiChatAction({
          conversationId: conversationId ?? undefined,
          message: text,
        }),
      );
    },
    onSuccess: (data) => {
      setOptimisticUserMsg(null);
      setInput("");
      onSelectConversation(data.conversationId);
      queryClient.setQueryData<AiMessageItem[]>(["ai-messages", data.conversationId], (prev = []) => [
        ...prev,
        data.userMessage,
        data.assistantMessage,
      ]);
      void queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
    },
    onError: (error) => {
      setOptimisticUserMsg(null);
      toast.error(error.message);
    },
  });

  const deleteConvMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await deleteAiConversationAction({ conversationId: id })),
    onSuccess: (data) => {
      if (conversationId === data.id) onSelectConversation(null);
      void queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
      toast.success("Đã xóa cuộc trò chuyện.");
    },
    onError: (error) => toast.error(error.message),
  });

  const messages = conversationId ? (messagesQuery.data ?? []) : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, optimisticUserMsg]);

  function submit(text?: string) {
    const trimmed = (text ?? input).trim();
    if (!trimmed || sendMutation.isPending) return;
    if (!status.chatConfigured) {
      toast.error("Chưa cấu hình API key Chat AI. Admin hãy thêm key trong Cài đặt.");
      return;
    }
    sendMutation.mutate(trimmed);
  }

  return (
    <>
      {!status.chatConfigured ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-sm text-body">
            Trợ lý Chat AI chưa được cấu hình API key (Groq, Gemini hoặc OpenRouter). Hãy liên hệ admin để bật tính năng
            này.
          </p>
          {status.isAdmin ? (
            <Button asChild variant="secondary" size="sm">
              <Link href={"/admin/settings" as Route}>
                <Settings aria-hidden />
                Mở Cài đặt AI
              </Link>
            </Button>
          ) : null}
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sheet
            open={historyOpen}
            onOpenChange={setHistoryOpen}
            trigger={
              <Button type="button" variant="secondary" size="sm">
                <History aria-hidden />
                Lịch sử ({conversationsQuery.data?.length ?? 0})
              </Button>
            }
            title="Lịch sử trò chuyện"
            description="Mở lại các phiên viết prompt trước đây của bạn."
          >
            {conversationsQuery.isPending ? (
              <Skeleton className="h-24 w-full rounded-md" />
            ) : !conversationsQuery.data || conversationsQuery.data.length === 0 ? (
              <EmptyState icon={Sparkles} text="Chưa có cuộc trò chuyện nào." />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {conversationsQuery.data.map((conv) => (
                  <li key={conv.id} className="flex items-center gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        setHistoryOpen(false);
                      }}
                      className="min-w-0 flex-1 rounded-md px-2 py-1 text-left transition-colors hover:bg-surface focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
                    >
                      <p className="truncate text-sm font-medium text-ink">{conv.title || "Cuộc trò chuyện"}</p>
                      <p className="text-caption text-muted">{formatRelative(conv.updatedAt)}</p>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Xóa ${conv.title}`}
                      disabled={deleteConvMutation.isPending}
                      onClick={() => deleteConvMutation.mutate(conv.id)}
                    >
                      <Trash2 className="text-muted" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Sheet>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              onSelectConversation(null);
              setInput("");
            }}
          >
            <MessageSquarePlus aria-hidden />
            Chat mới
          </Button>
        </div>
        <p className="text-caption text-muted">Tự động chuyển dự phòng 0đ: Groq → Gemini → OpenRouter</p>
      </div>

      <Card className="flex min-h-[380px] flex-col gap-4">
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto">
          {messagesQuery.isPending && conversationId ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-14 w-3/4 rounded-lg" />
              <Skeleton className="h-24 w-5/6 rounded-lg" />
            </div>
          ) : messages.length === 0 && !optimisticUserMsg ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
                <Sparkles className="size-5" aria-hidden />
              </span>
              <div className="max-w-md">
                <p className="text-sm font-semibold text-ink">Bạn muốn tạo prompt gì hôm nay?</p>
                <p className="mt-1 text-caption text-muted">
                  Nhập ý tưởng ngắn bằng tiếng Việt, trợ lý sẽ viết lại thành prompt chi tiết để tạo ảnh hoặc video AI.
                </p>
              </div>
              <div className="flex max-w-xl flex-wrap justify-center gap-2">
                {AI_PROMPT_PRESETS.map((preset) => (
                  <Chip key={preset.label} onClick={() => submit(preset.prompt)}>
                    {preset.label}
                  </Chip>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <ChatMessageBubble key={msg.id} message={msg} onUsePrompt={onUsePrompt} />
              ))}
              {optimisticUserMsg ? (
                <>
                  <div className="ml-auto max-w-[85%] rounded-lg border border-brand/20 bg-brand-tint px-3.5 py-2.5 text-sm text-ink">
                    <p className="whitespace-pre-wrap">{optimisticUserMsg}</p>
                  </div>
                  <div className="mr-auto w-3/4 max-w-md">
                    <Skeleton className="h-16 w-full rounded-lg" />
                  </div>
                </>
              ) : null}
              <div ref={bottomRef} />
            </>
          )}
        </div>

        <form
          className="flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="min-w-0 flex-1">
            <Label htmlFor="ai-chat-input" className="sr-only">
              Nhập ý tưởng prompt
            </Label>
            <Textarea
              id="ai-chat-input"
              rows={2}
              maxLength={2000}
              placeholder="Ví dụ: Ảnh cô gái đứng dưới mưa đèn neon Sài Gòn, tỉ lệ 9:16..."
              value={input}
              disabled={sendMutation.isPending || !status.chatConfigured}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
            />
          </div>
          <Button
            type="submit"
            loading={sendMutation.isPending}
            disabled={!input.trim() || !status.chatConfigured}
            className="sm:w-auto"
          >
            {sendMutation.isPending ? null : <Send aria-hidden />}
            Gửi
          </Button>
        </form>
      </Card>
    </>
  );
}

function ChatMessageBubble({
  message,
  onUsePrompt,
}: {
  message: AiMessageItem;
  onUsePrompt: (prompt: string) => void;
}) {
  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] rounded-lg border border-brand/20 bg-brand-tint px-3.5 py-2.5 text-sm text-ink">
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    );
  }

  const prose = message.suggestedPrompt ? stripPromptBlockClient(message.content) : message.content;

  return (
    <div className="mr-auto flex max-w-[92%] flex-col gap-2.5 rounded-lg border border-line bg-surface/70 px-3.5 py-3 text-sm text-body sm:max-w-[85%]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-caption font-semibold text-ink">
          <Sparkles className="size-3.5 text-brand-ink" aria-hidden />
          Trợ lý AI
        </span>
        {message.provider ? (
          <Badge variant="neutral">{AI_PROVIDER_LABEL[message.provider] ?? message.provider}</Badge>
        ) : null}
      </div>
      {prose ? <p className="whitespace-pre-wrap">{prose}</p> : null}
      {message.suggestedPrompt ? (
        <div className="flex flex-col gap-2 rounded-md border border-line bg-card p-3">
          <p className="text-caption font-semibold text-muted">Prompt sẵn sàng tạo ảnh</p>
          <p className="text-xs font-mono leading-relaxed whitespace-pre-wrap text-ink">{message.suggestedPrompt}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <CopyButton text={message.suggestedPrompt} label="Chép prompt" />
            <Button type="button" size="sm" onClick={() => onUsePrompt(message.suggestedPrompt!)}>
              <Wand2 aria-hidden />
              Tạo ảnh ngay
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ImageGeneratorPanel({
  status: initialStatus,
  conversationId,
  prompt,
  onPromptChange,
}: {
  status: AiStudioStatus;
  conversationId: string | null;
  prompt: string;
  onPromptChange: (next: string) => void;
}) {
  const queryClient = useQueryClient();
  const [aspectRatio, setAspectRatio] = useState<AiAspectRatioValue>("9:16");
  const [refImage, setRefImage] = useState<ReferenceUpload | null>(null);
  const [viewing, setViewing] = useState<AiGenerationItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { save, savingHref, saving } = useSaveFile();

  const generationsQuery = useQuery({
    queryKey: ["ai-generations"],
    queryFn: async () => unwrap(await listAiGenerationsAction({})),
  });

  const generateMutation = useMutation({
    mutationFn: async () =>
      unwrap(
        await generateAiImageAction({
          prompt: prompt.trim(),
          aspectRatio,
          conversationId: conversationId ?? undefined,
          referenceImage: refImage ? { base64: refImage.base64, mimeType: refImage.mimeType } : undefined,
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData<AiStudioStatus>(["ai-studio-status"], data.status);
      queryClient.setQueryData<AiGenerationItem[]>(["ai-generations"], (prev = []) => [
        data.generation,
        ...prev.filter((item) => item.id !== data.generation.id),
      ]);
      toast.success("Đã tạo ảnh xong!");
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await deleteAiGenerationAction({ id })),
    onSuccess: (data) => {
      queryClient.setQueryData<AiGenerationItem[]>(["ai-generations"], (prev = []) =>
        prev.filter((item) => item.id !== data.id),
      );
      if (viewing?.id === data.id) setViewing(null);
      toast.success("Đã xóa ảnh.");
    },
    onError: (error) => toast.error(error.message),
  });

  const quotaExhausted = initialStatus.remainingToday !== null && initialStatus.remainingToday <= 0;

  return (
    <>
      {!initialStatus.imageConfigured ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-sm text-body">
            {initialStatus.imageProvider === "gemini"
              ? "Chế độ tạo ảnh Gemini Image chưa có Gemini API Key. Hãy liên hệ admin để cấu hình."
              : "Chức năng tạo ảnh 0đ (Cloudflare Workers AI) chưa có Account ID hoặc API Token. Hãy liên hệ admin để bật."}
          </p>
          {initialStatus.isAdmin ? (
            <Button asChild variant="secondary" size="sm">
              <Link href={"/admin/settings" as Route}>
                <Settings aria-hidden />
                Mở Cài đặt AI
              </Link>
            </Button>
          ) : null}
        </Card>
      ) : null}

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">
              {initialStatus.imageProvider === "gemini" ? "Gemini Image (Nâng cấp)" : "Cloudflare FLUX (0đ)"}
            </Badge>
            <Badge variant={quotaExhausted ? "danger" : "neutral"}>
              {initialStatus.remainingToday === null
                ? `Hôm nay đã tạo: ${initialStatus.usedToday} (Không giới hạn)`
                : `Còn ${initialStatus.remainingToday}/${initialStatus.dailyLimit} lượt hôm nay`}
            </Badge>
          </div>
          <span className="text-caption text-muted">Lưu trên máy chủ {initialStatus.retentionDays} ngày</span>
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (prompt.trim()) generateMutation.mutate();
          }}
        >
          <div>
            <Label htmlFor="ai-image-prompt">Mô tả ảnh (ưu tiên tiếng Anh từ mục Chat viết Prompt)</Label>
            <Textarea
              id="ai-image-prompt"
              rows={3}
              maxLength={2000}
              placeholder="Ví dụ: cinematic portrait at golden hour in Hanoi, warm film tones, 9:16 vertical..."
              value={prompt}
              disabled={generateMutation.isPending || !initialStatus.imageConfigured}
              onChange={(event) => onPromptChange(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-caption font-semibold text-body">Tỉ lệ khung hình</span>
            <div role="group" aria-label="Chọn tỉ lệ khung hình" className="flex flex-wrap gap-2">
              {AI_ASPECT_RATIOS.map((ratio) => (
                <Chip
                  key={ratio.value}
                  active={aspectRatio === ratio.value}
                  onClick={() => setAspectRatio(ratio.value)}
                >
                  {ratio.label} · {ratio.hint}
                </Chip>
              ))}
            </div>
          </div>

          {initialStatus.supportsReferenceImage ? (
            <div className="flex flex-col gap-2 rounded-md border border-line bg-surface/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-semibold text-ink">Ảnh mẫu tham chiếu (tùy chọn)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    try {
                      setRefImage(await fileToReferenceUpload(file));
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Không đọc được ảnh mẫu.");
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={generateMutation.isPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus aria-hidden />
                  {refImage ? "Đổi ảnh mẫu" : "Chọn ảnh mẫu"}
                </Button>
              </div>
              {refImage ? (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local file preview */}
                  <img src={refImage.previewUrl} alt="" className="size-14 rounded-sm object-cover" />
                  <p className="min-w-0 flex-1 truncate text-caption text-body">{refImage.name}</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Bỏ ảnh mẫu"
                    onClick={() => setRefImage(null)}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              ) : (
                <p className="text-caption text-muted">
                  Tải ảnh mẫu (≤ 4 MB) để giữ khuôn mặt, nhân vật hoặc sản phẩm khi tạo ảnh bằng Gemini Image.
                </p>
              )}
            </div>
          ) : (
            <p className="text-caption text-muted">
              Mẹo: chế độ FLUX 0đ hợp nhất với prompt tiếng Anh không chữ. Khi cần ảnh mẫu hoặc chữ tiếng Việt chuẩn,
              admin có thể bật công tắc Gemini Image trong Cài đặt.
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            loading={generateMutation.isPending}
            disabled={!prompt.trim() || !initialStatus.imageConfigured || quotaExhausted}
          >
            {generateMutation.isPending ? null : <Wand2 aria-hidden />}
            {generateMutation.isPending ? "Đang vẽ ảnh..." : "Tạo ảnh"}
          </Button>
        </form>
      </Card>

      {generateMutation.isPending ? <Skeleton className="h-64 w-full rounded-lg" /> : null}

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-h3 font-semibold text-ink">Ảnh của tôi</h2>
          <span className="text-caption text-muted">Bấm Lưu ảnh để lưu vào album điện thoại</span>
        </div>

        {generationsQuery.isPending ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Skeleton className="aspect-[9/16] w-full rounded-md" />
            <Skeleton className="aspect-[9/16] w-full rounded-md" />
          </div>
        ) : generationsQuery.isError ? (
          <p role="alert" className="text-sm text-danger-ink">
            {generationsQuery.error.message}
          </p>
        ) : generationsQuery.data.length === 0 ? (
          <EmptyState icon={Wand2} text="Bạn chưa tạo ảnh AI nào. Nhập prompt ở trên rồi bấm Tạo ảnh nhé." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {generationsQuery.data.map((item) => {
              const downloadHref = `/api/ai/images/${item.id}?download=1`;
              return (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface/50"
                >
                  <button
                    type="button"
                    onClick={() => setViewing(item)}
                    className="relative aspect-[3/4] w-full overflow-hidden bg-surface focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- authenticated same-origin AI image */}
                    <img
                      src={`/api/ai/images/${item.id}`}
                      alt={item.prompt}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                    <span className="absolute top-2 left-2 rounded-full bg-card/85 px-2 py-0.5 text-[11px] font-semibold text-ink backdrop-blur-xs">
                      {item.aspectRatio}
                    </span>
                  </button>
                  <div className="flex flex-col gap-2 p-2.5">
                    <p className="line-clamp-2 text-caption text-body">{item.prompt}</p>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        loading={savingHref === downloadHref}
                        disabled={saving}
                        onClick={() => void save(downloadHref, "image", `anh-ai-${item.id.slice(0, 8)}.jpg`)}
                      >
                        {savingHref === downloadHref ? null : <Download aria-hidden />}
                        Lưu ảnh
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Xóa ảnh"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(item.id)}
                      >
                        <Trash2 className="text-muted" aria-hidden />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Sheet
        open={viewing !== null}
        onOpenChange={(open) => (open ? null : setViewing(null))}
        title="Xem ảnh AI"
        description={viewing ? `${viewing.aspectRatio} · ${formatRelative(viewing.createdAt)}` : ""}
      >
        {viewing ? (
          <div className="flex flex-col gap-4">
            <div className="overflow-hidden rounded-lg border border-line bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element -- authenticated same-origin AI image */}
              <img
                src={`/api/ai/images/${viewing.id}`}
                alt={viewing.prompt}
                className="max-h-[60dvh] w-full object-contain"
              />
            </div>
            <div className="rounded-md border border-line bg-surface/60 p-3">
              <p className="text-caption font-semibold text-muted">Prompt đã dùng</p>
              <p className="mt-1 text-caption whitespace-pre-wrap text-ink">{viewing.prompt}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                className="flex-1"
                loading={savingHref === `/api/ai/images/${viewing.id}?download=1`}
                disabled={saving}
                onClick={() =>
                  void save(`/api/ai/images/${viewing.id}?download=1`, "image", `anh-ai-${viewing.id.slice(0, 8)}.jpg`)
                }
              >
                <Download aria-hidden />
                Lưu ảnh về máy
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  onPromptChange(viewing.prompt);
                  setAspectRatio(viewing.aspectRatio);
                  setViewing(null);
                  toast.info("Đã nạp lại prompt vào ô tạo ảnh.");
                }}
              >
                Dùng lại prompt
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

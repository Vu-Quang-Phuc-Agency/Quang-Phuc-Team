"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Images,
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
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CopyButton } from "@/components/ui/copy-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Label, Textarea } from "@/components/ui/input";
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
  stripPromptBlockClient,
  type AiAspectRatioValue,
  type AiGenerationItem,
  type AiMessageItem,
  type AiStudioStatus,
} from "../types";

const REFERENCE_MAX_EDGE = 1024;

type ReferenceUpload = { base64: string; mimeType: "image/jpeg"; previewUrl: string; name: string };

const SAMPLE_DEFAULT_ASK = "Phân tích ảnh mẫu này và viết prompt để tạo ảnh giống nó.";

/** Shrinks the picture on the device first: phone photos are far larger than the AI needs or the server accepts. */
async function fileToReferenceUpload(file: File): Promise<ReferenceUpload> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) throw new Error("Không đọc được ảnh mẫu. Hãy chọn ảnh JPG, PNG hoặc WebP.");
  const scale = Math.min(1, REFERENCE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Máy này không xử lý được ảnh mẫu.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
  return {
    base64: dataUrl.slice(dataUrl.indexOf(",") + 1),
    mimeType: "image/jpeg",
    previewUrl: dataUrl,
    name: file.name,
  };
}

export function AiStudio() {
  const statusQuery = useQuery({
    queryKey: ["ai-studio-status"],
    queryFn: async () => unwrap(await getAiStudioStatusAction({})),
  });
  const status = statusQuery.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Trợ lý AI" description="Viết prompt, phân tích ảnh mẫu và tạo ảnh cho mẫu CapCut." />
      {statusQuery.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : statusQuery.isError ? (
        <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
          {statusQuery.error.message}
        </p>
      ) : status ? (
        <PromptChatPanel status={status} />
      ) : null}
    </div>
  );
}

type DrawRequest = { messageId: string; prompt: string; aspectRatio: AiAspectRatioValue };

function PromptChatPanel({ status }: { status: AiStudioStatus }) {
  const queryClient = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [viewing, setViewing] = useState<AiGenerationItem | null>(null);
  const [optimisticUserMsg, setOptimisticUserMsg] = useState<string | null>(null);
  const [sample, setSample] = useState<ReferenceUpload | null>(null);
  const [optimisticSample, setOptimisticSample] = useState<string | null>(null);
  const sampleInputRef = useRef<HTMLInputElement>(null);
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

  const generationsQuery = useQuery({
    queryKey: ["ai-generations"],
    queryFn: async () => unwrap(await listAiGenerationsAction({})),
    enabled: galleryOpen,
  });

  const sendMutation = useMutation({
    mutationFn: async ({ text, image }: { text: string; image: ReferenceUpload | null }) => {
      setOptimisticUserMsg(text);
      setOptimisticSample(image?.previewUrl ?? null);
      return unwrap(
        await sendAiChatAction({
          conversationId: conversationId ?? undefined,
          message: text,
          image: image ? { base64: image.base64, mimeType: image.mimeType } : undefined,
        }),
      );
    },
    onSuccess: (data) => {
      setOptimisticUserMsg(null);
      setOptimisticSample(null);
      setInput("");
      setSample(null);
      setConversationId(data.conversationId);
      queryClient.setQueryData<AiMessageItem[]>(["ai-messages", data.conversationId], (prev = []) => [
        ...prev,
        data.userMessage,
        data.assistantMessage,
      ]);
      void queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
    },
    onError: (_error, { text }) => {
      setOptimisticUserMsg(null);
      setOptimisticSample(null);
      setInput(text === SAMPLE_DEFAULT_ASK ? "" : text);
    },
  });

  const drawMutation = useMutation({
    mutationFn: async (request: DrawRequest) => unwrap(await generateAiImageAction(request)),
    onSuccess: (data) => {
      queryClient.setQueryData<AiStudioStatus>(["ai-studio-status"], data.status);
      queryClient.setQueryData<AiMessageItem[]>(["ai-messages", conversationId], (prev = []) =>
        prev.map((msg) =>
          msg.id === data.messageId ? { ...msg, generations: [...msg.generations, data.generation] } : msg,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: ["ai-generations"] });
      toast.success("Đã tạo ảnh xong!");
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteConvMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await deleteAiConversationAction({ conversationId: id })),
    onSuccess: (data) => {
      if (conversationId === data.id) setConversationId(null);
      void queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
      toast.success("Đã xóa cuộc trò chuyện.");
    },
    onError: (error) => toast.error(error.message),
  });

  const deletePictureMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await deleteAiGenerationAction({ id })),
    onSuccess: (data) => {
      queryClient.setQueryData<AiGenerationItem[]>(["ai-generations"], (prev = []) =>
        prev.filter((item) => item.id !== data.id),
      );
      queryClient.setQueriesData<AiMessageItem[]>({ queryKey: ["ai-messages"] }, (prev) =>
        prev?.map((msg) => ({ ...msg, generations: msg.generations.filter((item) => item.id !== data.id) })),
      );
      if (viewing?.id === data.id) setViewing(null);
      toast.success("Đã xóa ảnh.");
    },
    onError: (error) => toast.error(error.message),
  });

  const messages = conversationId ? (messagesQuery.data ?? []) : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, optimisticUserMsg]);

  function submit(text?: string) {
    const typed = (text ?? input).trim();
    const trimmed = typed || (sample ? SAMPLE_DEFAULT_ASK : "");
    if (!trimmed || sendMutation.isPending) return;
    if (!status.chatConfigured) {
      toast.error("Chưa cấu hình API key Chat AI. Admin hãy thêm key trong Cài đặt.");
      return;
    }
    sendMutation.mutate({ text: trimmed, image: sample });
  }

  function draw(request: DrawRequest) {
    if (!status.imageConfigured) {
      toast.error(
        status.isAdmin
          ? "Tạo ảnh chưa chạy vì thiếu khóa. Vào Cài đặt → Trợ lý AI để thêm."
          : "Tạo ảnh chưa bật. Admin đang chuẩn bị, bạn quay lại sau nhé.",
      );
      return;
    }
    drawMutation.mutate(request);
  }

  const quotaExhausted = status.remainingToday !== null && status.remainingToday <= 0;
  const quotaText =
    (status.remainingToday === null
      ? `Hôm nay đã tạo ${status.usedToday} ảnh. `
      : `Hôm nay còn ${status.remainingToday}/${status.dailyLimit} ảnh. `) +
    `Ảnh giữ ${status.retentionDays} ngày, hãy lưu về máy.`;

  return (
    <>
      {!status.chatConfigured ? (
        <NotReadyNotice
          text={
            status.isAdmin
              ? "Chat chưa chạy vì chưa có khóa. Dán 1 khóa Groq miễn phí trong Cài đặt là dùng được ngay."
              : "Chat chưa bật. Admin đang chuẩn bị, bạn quay lại sau nhé."
          }
          isAdmin={status.isAdmin}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Sheet
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          trigger={
            <Button type="button" variant="secondary" size="sm">
              <History aria-hidden />
              Lịch sử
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
                      setConversationId(conv.id);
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
        <Sheet
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          trigger={
            <Button type="button" variant="secondary" size="sm">
              <Images aria-hidden />
              Ảnh đã tạo
            </Button>
          }
          title="Ảnh đã tạo"
          description={`Mọi ảnh AI của bạn. ${quotaText}`}
        >
          {generationsQuery.isPending ? (
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="aspect-[3/4] w-full rounded-md" />
              <Skeleton className="aspect-[3/4] w-full rounded-md" />
            </div>
          ) : generationsQuery.isError ? (
            <p role="alert" className="text-sm text-danger-ink">
              {generationsQuery.error.message}
            </p>
          ) : generationsQuery.data.length === 0 ? (
            <EmptyState icon={Wand2} text="Chưa có ảnh nào. Bấm Tạo ảnh dưới prompt trong chat nhé." />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {generationsQuery.data.map((item) => (
                <PictureThumb key={item.id} item={item} onOpen={setViewing} />
              ))}
            </div>
          )}
        </Sheet>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setConversationId(null);
            setInput("");
          }}
        >
          <MessageSquarePlus aria-hidden />
          Chat mới
        </Button>
      </div>

      <div className="flex min-h-[calc(100dvh-24.75rem-env(safe-area-inset-bottom))] flex-1 flex-col gap-3 lg:min-h-[38dvh]">
        {messagesQuery.isPending && conversationId ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-14 w-3/4 rounded-lg" />
            <Skeleton className="h-24 w-5/6 rounded-lg" />
          </div>
        ) : messages.length === 0 && !optimisticUserMsg ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <div className="max-w-md">
              <p className="text-sm font-semibold text-ink">Bạn muốn tạo prompt gì hôm nay?</p>
              <p className="mt-1 text-caption text-muted">
                Nhập ý tưởng ngắn bằng tiếng Việt, hoặc gửi ảnh mẫu để trợ lý viết prompt giống ảnh đó rồi tạo ảnh ngay
                tại đây.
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
              <ChatMessageBubble
                key={msg.id}
                message={msg}
                drawing={drawMutation.isPending ? (drawMutation.variables?.messageId ?? null) : null}
                busy={drawMutation.isPending}
                quotaExhausted={quotaExhausted}
                quotaText={quotaText}
                onDraw={draw}
                onOpenPicture={setViewing}
              />
            ))}
            {optimisticUserMsg ? (
              <>
                <div className="ml-auto flex max-w-[85%] flex-col gap-2 rounded-lg border border-brand/20 bg-brand-tint px-3.5 py-2.5 text-sm text-ink">
                  {optimisticSample ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local file preview
                    <img src={optimisticSample} alt="Ảnh mẫu" className="max-h-40 w-auto self-end rounded-sm" />
                  ) : null}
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

      {sendMutation.isError ? (
        <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
          {sendMutation.error.message}
        </p>
      ) : null}

      {/* Stays in reach above the tab bar while the conversation scrolls behind it. The margin cancels the page's own bottom space. */}
      <form
        className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 mb-[calc(env(safe-area-inset-bottom)-4.25rem)] flex flex-wrap items-end gap-2 border-t border-line bg-bg px-4 py-3 lg:bottom-0 lg:mx-0 lg:mb-0 lg:px-0"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {sample ? (
          <div className="flex w-full items-center gap-3 rounded-md border border-line bg-surface/50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- local file preview */}
            <img src={sample.previewUrl} alt="" className="size-12 rounded-sm object-cover" />
            <p className="min-w-0 flex-1 text-caption text-body">
              Ảnh mẫu đã chọn. Gửi ngay, hoặc dặn thêm (ví dụ: đổi thành mèo).
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Bỏ ảnh mẫu"
              disabled={sendMutation.isPending}
              onClick={() => setSample(null)}
            >
              <X aria-hidden />
            </Button>
          </div>
        ) : null}
        <input
          ref={sampleInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Chọn ảnh mẫu để phân tích"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              setSample(await fileToReferenceUpload(file));
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Không đọc được ảnh mẫu.");
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label="Gửi ảnh mẫu"
          title="Gửi ảnh mẫu để AI viết prompt giống ảnh"
          disabled={sendMutation.isPending || !status.chatConfigured}
          onClick={() => sampleInputRef.current?.click()}
          className="size-12"
        >
          <ImagePlus aria-hidden />
        </Button>
        <div className="min-w-0 flex-1">
          <Label htmlFor="ai-chat-input" className="sr-only">
            Nhập ý tưởng prompt
          </Label>
          <Textarea
            id="ai-chat-input"
            rows={1}
            maxLength={2000}
            placeholder={sample ? "Dặn thêm (không bắt buộc)" : "Ví dụ: cô gái dưới mưa, đèn neon"}
            value={input}
            disabled={sendMutation.isPending || !status.chatConfigured}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              // On a phone keyboard Enter makes a new line; the send button is next to the box.
              if (event.key === "Enter" && !event.shiftKey && window.matchMedia("(pointer: fine)").matches) {
                event.preventDefault();
                submit();
              }
            }}
            className="block field-sizing-content max-h-36 min-h-12 py-2.5"
          />
        </div>
        <Button
          type="submit"
          size="icon"
          aria-label="Gửi"
          title="Gửi"
          loading={sendMutation.isPending}
          disabled={(!input.trim() && !sample) || !status.chatConfigured}
          className="size-12"
        >
          {sendMutation.isPending ? null : <Send aria-hidden />}
        </Button>
      </form>

      <PictureViewer
        item={viewing}
        onClose={() => setViewing(null)}
        deleting={deletePictureMutation.isPending}
        onDelete={(id) => deletePictureMutation.mutate(id)}
      />
    </>
  );
}

/** One short line on what is missing, with the way to fix it for admins. */
function NotReadyNotice({ text, isAdmin }: { text: string; isAdmin: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning-tint px-3.5 py-3">
      <p className="min-w-0 flex-1 basis-56 text-sm text-ink">{text}</p>
      {isAdmin ? (
        <Button asChild variant="secondary" size="sm">
          <Link href={"/admin/settings#tro-ly-ai" as Route}>
            <Settings aria-hidden />
            Mở Cài đặt
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

function ChatMessageBubble({
  message,
  drawing,
  busy,
  quotaExhausted,
  quotaText,
  onDraw,
  onOpenPicture,
}: {
  message: AiMessageItem;
  drawing: string | null;
  busy: boolean;
  quotaExhausted: boolean;
  quotaText: string;
  onDraw: (request: DrawRequest) => void;
  onOpenPicture: (item: AiGenerationItem) => void;
}) {
  const [choosing, setChoosing] = useState(false);

  if (message.role === "user") {
    return (
      <div className="ml-auto flex max-w-[85%] flex-col gap-2 rounded-lg border border-brand/20 bg-brand-tint px-3.5 py-2.5 text-sm text-ink">
        {message.hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- authenticated same-origin sample picture
          <img
            src={`/api/ai/messages/${message.id}/image`}
            alt="Ảnh mẫu"
            loading="lazy"
            className="max-h-40 w-auto self-end rounded-sm"
          />
        ) : null}
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    );
  }

  const prose = message.suggestedPrompt ? stripPromptBlockClient(message.content) : message.content;
  const prompt = message.suggestedPrompt;
  const isDrawing = drawing === message.id;

  return (
    <div className="mr-auto flex max-w-[92%] flex-col gap-2.5 rounded-lg border border-line bg-surface/70 px-3.5 py-3 text-sm text-body sm:max-w-[85%]">
      <span className="flex items-center gap-1.5 text-caption font-semibold text-ink">
        <Sparkles className="size-3.5 text-brand-ink" aria-hidden />
        Trợ lý AI
      </span>
      {prose ? <p className="whitespace-pre-wrap">{prose}</p> : null}
      {prompt ? (
        <div className="flex flex-col gap-2 rounded-md border border-line bg-card p-3">
          <p className="text-caption font-semibold text-muted">Prompt sẵn sàng tạo ảnh</p>
          <p className="text-xs font-mono leading-relaxed whitespace-pre-wrap text-ink">{prompt}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <CopyButton text={prompt} label="Chép prompt" />
            <Button
              type="button"
              size="sm"
              variant={choosing ? "secondary" : "primary"}
              loading={isDrawing}
              disabled={busy && !isDrawing}
              aria-expanded={choosing}
              onClick={() => setChoosing((open) => !open)}
            >
              {isDrawing ? null : <Wand2 aria-hidden />}
              {isDrawing ? "Đang vẽ ảnh..." : "Tạo ảnh"}
            </Button>
          </div>
          {choosing && !isDrawing ? (
            <div className="flex flex-col gap-2 border-t border-line pt-2">
              <span className="text-caption font-semibold text-ink">Chọn khung hình để vẽ</span>
              <div role="group" aria-label="Chọn khung hình" className="flex flex-wrap gap-2">
                {AI_ASPECT_RATIOS.map((ratio) => (
                  <Chip
                    key={ratio.value}
                    disabled={busy || quotaExhausted}
                    onClick={() => {
                      setChoosing(false);
                      onDraw({ messageId: message.id, prompt, aspectRatio: ratio.value });
                    }}
                  >
                    {ratio.hint} {ratio.label}
                  </Chip>
                ))}
              </div>
              <p className={quotaExhausted ? "text-caption text-danger-ink" : "text-caption text-muted"}>{quotaText}</p>
            </div>
          ) : null}
          {isDrawing ? <Skeleton className="aspect-[3/4] w-40 rounded-md" /> : null}
          {message.generations.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {message.generations.map((item) => (
                <PictureThumb key={item.id} item={item} onOpen={onOpenPicture} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function PictureThumb({ item, onOpen }: { item: AiGenerationItem; onOpen: (item: AiGenerationItem) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      aria-label={`Xem ảnh ${item.aspectRatio}`}
      className="relative aspect-[3/4] w-full overflow-hidden rounded-md border border-line bg-surface focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- authenticated same-origin AI image */}
      <img
        src={`/api/ai/images/${item.id}?w=480`}
        alt={item.prompt}
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
      />
      <span className="absolute top-2 left-2 rounded-full bg-card/85 px-2 py-0.5 text-caption font-semibold text-ink">
        {item.aspectRatio}
      </span>
    </button>
  );
}

function PictureViewer({
  item,
  onClose,
  deleting,
  onDelete,
}: {
  item: AiGenerationItem | null;
  onClose: () => void;
  deleting: boolean;
  onDelete: (id: string) => void;
}) {
  const { save, savingHref, saving } = useSaveFile();
  const downloadHref = item ? `/api/ai/images/${item.id}?download=1` : "";

  return (
    <Sheet
      open={item !== null}
      onOpenChange={(open) => (open ? null : onClose())}
      title="Xem ảnh AI"
      description={item ? `${item.aspectRatio} · ${formatRelative(item.createdAt)}` : ""}
    >
      {item ? (
        <div className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element -- authenticated same-origin AI image */}
            <img src={`/api/ai/images/${item.id}`} alt={item.prompt} className="max-h-[60dvh] w-full object-contain" />
          </div>
          <div className="rounded-md border border-line bg-surface/60 p-3">
            <p className="text-caption font-semibold text-muted">Prompt đã dùng</p>
            <p className="mt-1 text-caption whitespace-pre-wrap text-ink">{item.prompt}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="flex-1"
              loading={savingHref === downloadHref}
              disabled={saving}
              onClick={() => void save(downloadHref, "image", `anh-ai-${item.id.slice(0, 8)}.jpg`)}
            >
              {savingHref === downloadHref ? null : <Download aria-hidden />}
              Lưu ảnh về máy
            </Button>
            <CopyButton text={item.prompt} label="Chép prompt" />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Xóa ảnh"
              disabled={deleting}
              onClick={() => onDelete(item.id)}
            >
              <Trash2 className="text-muted" aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

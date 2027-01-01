"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardPaste,
  Clock,
  Download,
  FileArchive,
  Image as ImageIcon,
  ImageOff,
  Music,
  Video,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { useSaveFile, type SaveKind } from "@/lib/use-save-file";
import { getMyDownloads, previewDownload } from "../actions";
import { MEDIA_PLATFORMS } from "../schemas";
import {
  detectPlatformFromUrl,
  KIND_LABEL,
  PLATFORM_LABEL,
  type DownloadKindLabel,
  type MediaPlatform,
  type MediaPreview,
} from "../types";

function fileHref(url: string, kind: DownloadKindLabel | "zip", index = 0) {
  const params = new URLSearchParams({ url, kind, index: String(index) });
  return `/api/downloads/file?${params.toString()}`;
}

function formatDuration(sec: number | null) {
  if (sec === null) return null;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

type PanelCopy = {
  steps: readonly [string, string, string];
  hint: string;
  inputLabel: string;
  placeholder: string;
  emptyHistory: string;
};

const PANEL_COPY: Record<MediaPlatform, PanelCopy> = {
  tiktok: {
    steps: ["Dán link TikTok", "Xem trước video, ảnh, nhạc", "Chọn tệp cần tải"],
    hint: "Tải video không logo, ảnh slideshow và nhạc MP3 từ TikTok.",
    inputLabel: "Link TikTok",
    placeholder: "https://www.tiktok.com/@...",
    emptyHistory: "Bạn chưa tải gì từ TikTok. Thử dán một link ở trên nhé.",
  },
  instagram: {
    steps: ["Dán link bài đăng / Reel Instagram", "Xem trước video, ảnh", "Chọn tệp cần tải"],
    hint: "Tải video / Reel (MP4), ảnh đơn, từng mục trong bài nhiều ảnh/video hoặc tải tất cả ảnh (ZIP) từ Instagram.",
    inputLabel: "Link Instagram",
    placeholder: "https://www.instagram.com/reel/... hoặc /p/...",
    emptyHistory: "Bạn chưa tải gì từ Instagram. Thử dán một link ở trên nhé.",
  },
};

const TABS = MEDIA_PLATFORMS.map((value) => ({ value, label: PLATFORM_LABEL[value] }));

/** Platform a pasted link clearly belongs to, or null when it is neither TikTok nor Instagram. */
function linkPlatform(raw: string): MediaPlatform | null {
  const text = raw.trim();
  let host: string;
  try {
    host = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (detectPlatformFromUrl(`https://${host}/`) === "instagram") return "instagram";
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "tiktok";
  return null;
}

type Handoff = { platform: MediaPlatform; url: string; id: number };

export function Downloader({
  initialUrl = "",
  initialTab = "tiktok",
}: {
  initialUrl?: string;
  initialTab?: MediaPlatform;
}) {
  const startTab = (initialUrl && linkPlatform(initialUrl)) || initialTab;
  const [tab, setTab] = useState<MediaPlatform>(startTab);
  // A link that should be previewed in a given tab (opened from a trend card, or pasted into the wrong tab).
  const [handoff, setHandoff] = useState<Handoff | null>(
    initialUrl ? { platform: startTab, url: initialUrl, id: 0 } : null,
  );

  function changeTab(next: MediaPlatform) {
    setTab(next);
    // Keep the address shareable (?tab=instagram) without a server round trip.
    const params = new URLSearchParams(window.location.search);
    params.delete("url");
    if (next === "instagram") params.set("tab", "instagram");
    else params.delete("tab");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }

  function moveTo(platform: MediaPlatform, url: string) {
    changeTab(platform);
    setHandoff({ platform, url, id: Date.now() });
    toast.info(`Đây là link ${PLATFORM_LABEL[platform]}, đã chuyển sang mục ${PLATFORM_LABEL[platform]}.`);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Tải xuống" description="Chọn TikTok hoặc Instagram, dán link rồi tải về máy." />

      <SegmentedControl options={TABS} value={tab} onChange={changeTab} label="Chọn nền tảng" className="sm:max-w-sm" />

      {MEDIA_PLATFORMS.map((platform) => (
        <PlatformPanel
          key={platform}
          platform={platform}
          active={platform === tab}
          handoff={handoff?.platform === platform ? handoff : null}
          onWrongPlatform={moveTo}
        />
      ))}
    </div>
  );
}

function PlatformPanel({
  platform,
  active,
  handoff,
  onWrongPlatform,
}: {
  platform: MediaPlatform;
  active: boolean;
  handoff: Handoff | null;
  onWrongPlatform: (platform: MediaPlatform, url: string) => void;
}) {
  const copy = PANEL_COPY[platform];
  const queryClient = useQueryClient();
  const [value, setValue] = useState("");
  const [preview, setPreview] = useState<MediaPreview | null>(null);
  const [opened, setOpened] = useState(active);
  const inputRef = useRef<HTMLInputElement>(null);
  // Load a tab's history only once the member has opened it.
  if (active && !opened) setOpened(true);

  const history = useQuery({
    queryKey: ["download-history", platform],
    queryFn: async () => unwrap(await getMyDownloads({ platform })),
    enabled: opened,
  });
  const previewMutation = useMutation({
    mutationFn: async (url: string) => unwrap(await previewDownload({ url })),
    onSuccess: (data) => setPreview(data),
    onError: (error) => {
      setPreview(null);
      toast.error(error.message);
    },
  });

  // Show a handed-off link in the box right away, then preview it.
  const [shownHandoff, setShownHandoff] = useState<number | null>(null);
  if (handoff && handoff.id !== shownHandoff) {
    setShownHandoff(handoff.id);
    setValue(handoff.url);
  }
  const handoffId = handoff?.id;
  useEffect(() => {
    if (handoff) previewMutation.mutate(handoff.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per hand-off
  }, [handoffId]);

  function submit() {
    const url = value.trim();
    if (!url) return;
    const target = linkPlatform(url);
    if (target && target !== platform) {
      // Pasted into the wrong tab: clear it here and preview it in the right one.
      setValue("");
      setPreview(null);
      previewMutation.reset();
      onWrongPlatform(target, url);
      return;
    }
    previewMutation.mutate(url);
  }

  const refreshAfterDownload = () => {
    // The server logs the download when the file starts streaming; refresh history shortly after.
    setTimeout(() => void queryClient.invalidateQueries({ queryKey: ["download-history", platform] }), 2500);
  };

  return (
    <div className={active ? "flex flex-col gap-5" : "hidden"}>
      <Card>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="flex min-w-0 flex-1 gap-2">
            <Input
              ref={inputRef}
              aria-label={copy.inputLabel}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={copy.placeholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="rounded-full"
            />
            {value ? (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Xóa link"
                className="shrink-0"
                onClick={() => {
                  // Clear the old link and its preview so a new one can be pasted straight away.
                  setValue("");
                  setPreview(null);
                  previewMutation.reset();
                  inputRef.current?.focus();
                }}
              >
                <X aria-hidden />
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Dán từ bộ nhớ tạm"
                className="shrink-0"
                onClick={async () => {
                  try {
                    setValue(await navigator.clipboard.readText());
                  } catch {
                    toast.info("Trình duyệt chưa cho phép đọc bộ nhớ tạm. Hãy dán thủ công.");
                  }
                }}
              >
                <ClipboardPaste aria-hidden />
              </Button>
            )}
          </div>
          <Button type="submit" loading={previewMutation.isPending} disabled={!value.trim()} className="sm:w-auto">
            Tải xuống
          </Button>
        </form>
        <p className="mt-2.5 text-caption text-muted">{copy.hint}</p>
      </Card>

      {!preview && !previewMutation.isPending ? (
        <ol className="hidden gap-2 text-caption text-muted sm:grid sm:grid-cols-3">
          {copy.steps.map((step, index) => (
            <li key={step} className="flex items-center gap-2 rounded-md border border-line bg-card px-3 py-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-caption font-bold text-brand-ink">
                {index + 1}
              </span>
              <span className="font-medium text-body">{step}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {previewMutation.isPending ? <Skeleton className="h-48 w-full rounded-lg" /> : null}

      {preview ? <PreviewCard key={preview.url} preview={preview} onDownloaded={refreshAfterDownload} /> : null}

      <Card className="flex flex-col gap-1 p-0">
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="text-h3 font-semibold text-ink">Lịch sử tải {PLATFORM_LABEL[platform]}</h2>
          <Clock className="size-4 text-muted" aria-hidden />
        </div>
        {history.isPending ? (
          <div className="p-4">
            <Skeleton className="h-12 w-full rounded-md" />
          </div>
        ) : history.isError ? (
          <p role="alert" className="p-4 text-sm text-danger-ink">
            {history.error.message}
          </p>
        ) : history.data.length === 0 ? (
          <p className="px-4 pt-1 pb-4 text-sm text-muted">{copy.emptyHistory}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line px-4 pb-1">
            {history.data.map((item) => {
              const kind = item.kind as DownloadKindLabel;
              return (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface text-ink">
                    {kind === "video" ? (
                      <Video className="size-4" aria-hidden />
                    ) : kind === "audio" ? (
                      <Music className="size-4" aria-hidden />
                    ) : (
                      <ImageIcon className="size-4" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{item.title || "Không có tiêu đề"}</p>
                    <p className="text-caption text-muted">
                      {KIND_LABEL[kind]} · {formatRelative(item.createdAt)}
                    </p>
                  </div>
                  <Badge variant={item.status === "ok" ? "success" : "danger"}>
                    {item.status === "ok" ? "Xong" : "Lỗi"}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function PreviewCard({ preview, onDownloaded }: { preview: MediaPreview; onDownloaded: () => void }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const duration = formatDuration(preview.durationSec);
  const videoCount = preview.videos.length;
  const imageCount = preview.images.length;
  const hasAnything = preview.hasVideo || preview.hasAudio || imageCount > 0;
  const isInstagram = preview.platform === "instagram";
  const singleImageOnly = imageCount === 1 && !preview.hasVideo && !preview.hasAudio;
  const verticalCover = !isInstagram || (preview.hasVideo && imageCount === 0);
  const { save, savingHref, saving } = useSaveFile();

  async function download(href: string, kind: SaveKind) {
    if (await save(href, kind)) onDownloaded();
  }

  function downloadButton(
    href: string,
    kind: SaveKind,
    icon: React.ReactNode,
    label: React.ReactNode,
    variant?: "secondary",
  ) {
    return (
      <Button
        key={href}
        type="button"
        variant={variant}
        size="lg"
        className="w-full"
        loading={savingHref === href}
        disabled={saving}
        onClick={() => void download(href, kind)}
      >
        {savingHref === href ? null : icon}
        {label}
      </Button>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Sẵn sàng tải</h2>
          <p className="text-caption text-muted">Chọn tệp bên dưới. Tệp sẽ tải trực tiếp về máy.</p>
        </div>
        <Badge variant="neutral">{PLATFORM_LABEL[preview.platform]}</Badge>
      </div>
      <div className="flex gap-3">
        <div
          className={
            verticalCover
              ? "flex aspect-[9/16] w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface"
              : "flex aspect-[4/5] w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface"
          }
        >
          {preview.cover && !coverFailed ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote TikTok cover or same-origin Instagram proxy
            <img
              src={preview.cover}
              alt=""
              referrerPolicy={isInstagram ? undefined : "no-referrer"}
              className="size-full object-cover"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <ImageOff className="size-6 text-muted" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 text-sm font-semibold text-ink">{preview.title || "Không có tiêu đề"}</p>
          {preview.author ? <p className="mt-1 truncate text-caption text-muted">@{preview.author}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            {duration ? (
              <Badge>
                <Clock aria-hidden /> {duration}
              </Badge>
            ) : null}
            {videoCount > 1 ? (
              <Badge variant="brand">{videoCount} video</Badge>
            ) : isInstagram && preview.hasVideo ? (
              <Badge variant="brand">Video</Badge>
            ) : null}
            {imageCount > 0 ? <Badge variant="brand">{imageCount} ảnh</Badge> : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {preview.hasVideo && videoCount <= 1
          ? downloadButton(
              fileHref(preview.url, "video", 0),
              "video",
              <Download aria-hidden />,
              isInstagram ? <>Tải video (MP4)</> : <>Tải video không logo (MP4)</>,
            )
          : null}
        {videoCount > 1
          ? preview.videos.map((index) => (
              <div key={`video-${index}`} className="flex items-center gap-2">
                <ImageThumb src={preview.videoThumbs[index] ?? ""} platform={preview.platform} kind="video" />
                <div className="min-w-0 flex-1">
                  {downloadButton(
                    fileHref(preview.url, "video", index),
                    "video",
                    <Video aria-hidden />,
                    <>Tải video {index + 1} (MP4)</>,
                    index === 0 && imageCount <= 1 ? undefined : "secondary",
                  )}
                </div>
              </div>
            ))
          : null}
        {preview.hasAudio
          ? downloadButton(
              fileHref(preview.url, "audio"),
              "audio",
              <Music aria-hidden />,
              <>Tải nhạc (MP3)</>,
              "secondary",
            )
          : null}
        {imageCount > 1
          ? downloadButton(
              fileHref(preview.url, "zip"),
              "zip",
              <FileArchive aria-hidden />,
              <>Tải tất cả {imageCount} ảnh (ZIP)</>,
            )
          : null}
        {singleImageOnly
          ? downloadButton(fileHref(preview.url, "image", 0), "image", <Download aria-hidden />, <>Tải ảnh</>)
          : preview.images.map((index) => (
              <div key={`image-${index}`} className="flex items-center gap-2">
                <ImageThumb src={preview.imageThumbs[index] ?? ""} platform={preview.platform} kind="image" />
                <div className="min-w-0 flex-1">
                  {downloadButton(
                    fileHref(preview.url, "image", index),
                    "image",
                    <Download aria-hidden />,
                    <>Tải ảnh {index + 1}</>,
                    "secondary",
                  )}
                </div>
              </div>
            ))}
        {!hasAnything ? <p className="text-sm text-muted">Không có tệp nào để tải từ link này.</p> : null}
      </div>
    </Card>
  );
}

/** Small preview of one slideshow/carousel item, so members can tell item 1, 2, 3 apart. */
function ImageThumb({ src, platform, kind }: { src: string; platform: MediaPlatform; kind: "image" | "video" }) {
  const [failed, setFailed] = useState(false);
  const isInstagram = platform === "instagram";
  return (
    <div
      className={
        isInstagram
          ? "flex aspect-square w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface"
          : "flex aspect-[9/16] w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface"
      }
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote TikTok image or same-origin Instagram proxy
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy={isInstagram ? undefined : "no-referrer"}
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : kind === "video" ? (
        <Video className="size-4 text-muted" aria-hidden />
      ) : (
        <ImageOff className="size-4 text-muted" aria-hidden />
      )}
    </div>
  );
}

"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clapperboard, ExternalLink, Pin, Play } from "lucide-react";
import Link from "next/link";
import { ContentReportButton } from "@/components/content-report-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { fileImageUrl } from "@/lib/image-url";
import { getGuideAction } from "../actions";

export function GuideDetail({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["guide", id],
    queryFn: async () => unwrap(await getGuideAction({ id })),
  });

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="aspect-video w-full rounded-lg" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Card className="flex flex-col gap-3">
        <p role="alert" className="text-sm text-danger-ink">
          {query.error.message}
        </p>
        <Link
          href="/guides"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Về thư viện
        </Link>
      </Card>
    );
  }

  const guide = query.data;
  const embedUrl = guide.videoKind === "embed" ? guide.videoEmbedUrl : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/guides"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink transition-colors hover:border-brand/30 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Hướng dẫn Edit
        </Link>
        <ContentReportButton
          targetType="guide"
          targetId={guide.id}
          targetTitle={guide.title}
          targetHref={`/guides/${guide.id}`}
        />
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-h1 font-bold">{guide.title}</h1>
          {guide.isPinned ? (
            <Badge variant="warning">
              <Pin aria-hidden /> Nổi bật
            </Badge>
          ) : null}
        </div>
        <p suppressHydrationWarning className="mt-1 text-caption text-muted">
          Cập nhật {formatRelative(guide.updatedAt)}
        </p>
      </div>

      {guide.videoKind === "upload" && guide.videoFileId ? (
        <video
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload noplaybackrate"
          src={`/api/files/${guide.videoFileId}`}
          poster={guide.thumbnailFileId ? fileImageUrl(guide.thumbnailFileId, 1080) : undefined}
          className="aspect-video w-full overflow-hidden rounded-lg border border-line bg-night shadow-card"
        />
      ) : guide.youtubeId ? (
        <div className="aspect-video w-full overflow-hidden rounded-lg border border-line bg-night shadow-card">
          <iframe
            title={guide.title}
            src={`https://www.youtube-nocookie.com/embed/${guide.youtubeId}`}
            className="size-full"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : embedUrl ? (
        <Card className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-body">
            <Play className="size-4 shrink-0 text-muted" aria-hidden />
            Video được lưu trên nền tảng bên ngoài.
          </div>
          <Button asChild size="lg" className="w-full">
            <a href={embedUrl} target="_blank" rel="noopener noreferrer">
              Xem video trên nền tảng
              <ExternalLink aria-hidden />
            </a>
          </Button>
        </Card>
      ) : guide.thumbnailFileId ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own file route
        <img
          src={fileImageUrl(guide.thumbnailFileId, 1080)}
          alt=""
          className="aspect-video w-full rounded-lg border border-line object-cover shadow-card"
        />
      ) : (
        <Card>
          <p className="flex items-center gap-2 text-sm text-muted">
            <Clapperboard className="size-4" aria-hidden /> Video đang được cập nhật.
          </p>
        </Card>
      )}

      {guide.description ? (
        <Card>
          <h2 className="text-h3 font-semibold text-ink">Nội dung hướng dẫn</h2>
          <p className="mt-2 text-base whitespace-pre-line text-body">{guide.description}</p>
        </Card>
      ) : null}
    </div>
  );
}

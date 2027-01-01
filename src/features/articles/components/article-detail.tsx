"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, FileText, LoaderCircle, Paperclip, Pin } from "lucide-react";
import Link from "next/link";
import { ContentReportButton } from "@/components/content-report-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, formatDate, formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { fileImageUrl } from "@/lib/image-url";
import { useSaveFile } from "@/lib/use-save-file";
import { getArticleBySlugAction } from "../actions";
import { UNCATEGORIZED_LABEL } from "@/lib/categories";
import { inlineMediaIds } from "../parse-article";
import { ArticleContent, type InlineMedia } from "./article-content";

export function ArticleDetail({ slug }: { slug: string }) {
  const { save, savingHref, saving } = useSaveFile();
  const query = useQuery({
    queryKey: ["article", slug],
    queryFn: async () => unwrap(await getArticleBySlugAction({ slug })),
  });

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40 w-full rounded-lg" />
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
          href="/articles"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Về thư viện
        </Link>
      </Card>
    );
  }

  const { article, attachments: allAttachments, categoryName } = query.data;
  // Images/videos placed in the body show there; only the rest stay as download buttons.
  const media: InlineMedia = {};
  for (const attachment of allAttachments) {
    if (attachment.kind === "image" || attachment.kind === "video") media[attachment.fileId] = attachment.kind;
  }
  const placed = new Set(inlineMediaIds(article.body).filter((id) => id in media));
  const attachments = allAttachments.filter((attachment) => !placed.has(attachment.fileId));

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/articles"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink transition-colors hover:border-brand/30 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Tư liệu quý
        </Link>
        <ContentReportButton
          targetType="article"
          targetId={article.id}
          targetTitle={article.title}
          targetHref={`/articles/${article.slug}`}
        />
      </div>

      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{categoryName ?? UNCATEGORIZED_LABEL}</Badge>
          {article.isPinned ? (
            <Badge variant="brand">
              <Pin aria-hidden /> Nổi bật
            </Badge>
          ) : null}
        </div>
        <h1 className="text-h1 font-bold">{article.title}</h1>
        {article.summary ? <p className="text-base text-body">{article.summary}</p> : null}
        <p suppressHydrationWarning className="text-caption text-muted">
          Cập nhật nội dung {formatDate(article.contentUpdatedAt)} · Đăng{" "}
          {formatRelative(article.publishedAt ?? article.createdAt)}
        </p>
      </header>

      {article.coverFileId ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own file route
        <img
          src={fileImageUrl(article.coverFileId, 1080)}
          alt=""
          className="max-h-72 w-full rounded-lg border border-line object-cover shadow-card"
        />
      ) : null}

      <Card>
        <ArticleContent body={article.body} media={media} />
      </Card>

      {article.source ? <p className="text-caption text-muted">Nguồn tham khảo: {article.source}</p> : null}

      {attachments.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-h3 font-semibold text-ink">
            <Paperclip className="size-4 text-muted" aria-hidden /> Tệp đính kèm
          </h2>
          <ul className="flex flex-col gap-2">
            {attachments.map((attachment) => (
              <li key={attachment.fileId}>
                <button
                  type="button"
                  disabled={saving}
                  aria-busy={savingHref === `/api/files/${attachment.fileId}?download=1` || undefined}
                  onClick={() => void save(`/api/files/${attachment.fileId}?download=1`, "file", attachment.name)}
                  className="flex w-full items-center gap-3 rounded-md border border-line bg-card-soft px-3 py-2.5 text-left transition-colors hover:border-brand/30 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none disabled:opacity-60"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface">
                    <FileText className="size-5 text-muted" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{attachment.name}</span>
                    <span className="block text-caption text-muted">{formatBytes(attachment.sizeBytes)}</span>
                  </span>
                  {savingHref === `/api/files/${attachment.fileId}?download=1` ? (
                    <LoaderCircle className="size-4 shrink-0 animate-spin text-brand-ink" aria-hidden />
                  ) : (
                    <Download className="size-4 shrink-0 text-brand-ink" aria-hidden />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </article>
  );
}

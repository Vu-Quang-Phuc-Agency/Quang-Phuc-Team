"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Image as ImageIcon, Pin } from "lucide-react";
import Link from "next/link";
import { ContentReportButton } from "@/components/content-report-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { getMaterialAction } from "../actions";

function withoutSourceLine(description: string) {
  return description
    .split(/\r?\n/)
    .filter((line) => !/^nguồn:\s*https?:\/\//i.test(line.trim()))
    .join("\n")
    .trim();
}

export function MaterialDetail({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["material", id],
    queryFn: async () => unwrap(await getMaterialAction({ id })),
  });

  if (query.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <Skeleton className="aspect-[3/4] w-full rounded-lg" />
        <Skeleton className="h-8 w-2/3" />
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
          href="/materials"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Về kho tư liệu
        </Link>
      </Card>
    );
  }

  const material = query.data;
  const fileUrl = `/api/files/${material.processedFileId}`;
  const description = withoutSourceLine(material.description);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/materials"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink transition-colors hover:border-brand/30 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Kho tư liệu
        </Link>
        <ContentReportButton
          targetType="material"
          targetId={material.id}
          targetTitle={material.title}
          targetHref={`/materials/${material.id}`}
        />
      </div>

      <div className="mx-auto w-fit max-w-full overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        {material.processedFileId ? (
          // eslint-disable-next-line @next/next/no-img-element -- our own file route
          <img src={fileUrl} alt={material.title} className="block max-h-[72vh] w-auto max-w-full object-contain" />
        ) : (
          <div className="flex aspect-[3/4] w-72 items-center justify-center text-muted">
            <ImageIcon className="size-10" aria-hidden />
          </div>
        )}
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-h1 font-bold">{material.title}</h1>
          {material.isPinned ? (
            <Badge variant="warning">
              <Pin aria-hidden /> Nổi bật
            </Badge>
          ) : null}
          <Badge variant={material.fitMode === "fit" ? "brand" : "solid"}>
            {material.fitMode === "fit" ? "Fit" : "Crop"}
          </Badge>
        </div>
        <p className="mt-1 text-caption text-muted">
          {material.processedWidth}×{material.processedHeight} · Cập nhật {formatRelative(material.updatedAt)}
        </p>
        {description ? <p className="mt-2 text-sm whitespace-pre-line text-body">{description}</p> : null}
      </div>

      <Button asChild size="lg" className="w-full">
        <a href={`${fileUrl}?download=1`} download>
          <Download aria-hidden />
          Tải ảnh
        </a>
      </Button>
    </div>
  );
}

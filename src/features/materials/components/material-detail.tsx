"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { ContentReportButton } from "@/components/content-report-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fileImageUrl } from "@/lib/image-url";
import { unwrap } from "@/lib/result";
import { useSaveFile } from "@/lib/use-save-file";
import { useState } from "react";
import { getMaterialAction } from "../actions";
import { FavoriteButton } from "./favorite-button";
import { MaterialSaveSheet, useLongPress, type SaveTarget } from "./material-save-sheet";

export function MaterialDetail({ id }: { id: string }) {
  const [target, setTarget] = useState<SaveTarget | null>(null);
  const { save, saving } = useSaveFile();
  const query = useQuery({
    queryKey: ["material", id],
    queryFn: async () => unwrap(await getMaterialAction({ id })),
  });
  const press = useLongPress(() => {
    if (query.data)
      setTarget({ id: query.data.id, fileId: query.data.processedFileId, favorite: query.data.isFavorite });
  });

  if (query.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <Skeleton className="aspect-[9/16] w-full rounded-lg" />
        <Skeleton className="h-11 w-full" />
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
          targetTitle="Ảnh tư liệu"
          targetHref={`/materials/${material.id}`}
        />
      </div>

      <div
        {...press.handlers}
        className="mx-auto w-full overflow-hidden rounded-lg border border-line bg-surface shadow-card"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- our own file route */}
        <img
          src={fileImageUrl(material.processedFileId, 1080)}
          alt=""
          draggable={false}
          // The grid's copy is already on the phone: show it until the sharp one arrives.
          style={{ backgroundImage: `url(${fileImageUrl(material.processedFileId, 480)})` }}
          className="block aspect-[9/16] w-full bg-cover bg-center object-cover"
        />
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button
          type="button"
          size="lg"
          className="w-full"
          loading={saving}
          onClick={() => void save(`${fileUrl}?download=1`, "image", "anh.jpg")}
        >
          {saving ? null : <Download aria-hidden />}
          Tải ảnh
        </Button>
        <FavoriteButton materialId={material.id} favorite={material.isFavorite} size="icon" />
      </div>

      <MaterialSaveSheet target={target} onClose={() => setTarget(null)} />
    </div>
  );
}

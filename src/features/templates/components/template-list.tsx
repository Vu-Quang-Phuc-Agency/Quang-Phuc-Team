"use client";
import { ExternalLink, LayoutTemplate, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateTimeline } from "@/components/ui/date-timeline";
import type { CapcutTemplateStatus } from "@/db/schema";
import { formatNumber, formatRelative } from "@/lib/format";
import { TEAM_TAG, templateUrl } from "@/lib/capcut-links";

export type TemplateItem = {
  id: string;
  templateId: string;
  title: string;
  coverUrl: string | null;
  usageCount: number;
  likeCount: number;
  status: CapcutTemplateStatus;
  syncedAt: Date;
  createdAt: Date;
};

const createdAtOf = (item: TemplateItem) => item.createdAt;

const NOT_COUNTED: Record<Exclude<CapcutTemplateStatus, "ok">, string> = {
  missing_tag: `Không tính: thiếu ${TEAM_TAG}`,
  unavailable: "Không tính: mẫu không còn",
};

function Cover({ src }: { src: string | null }) {
  // CapCut signs cover links for a limited time; an expired one falls back to the icon.
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  return (
    <span className="flex aspect-[9/12] w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface">
      {src && src !== brokenSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote CapCut thumbnail
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setBrokenSrc(src)}
        />
      ) : (
        <LayoutTemplate className="size-4 text-muted" aria-hidden />
      )}
    </span>
  );
}

/**
 * Newest first. `timeline` groups the rows by the day they were added, with the jump rail
 * (member page); inside a sheet the plain list is used because the rail sits on the page.
 */
export function TemplateList({
  items,
  onRemove,
  timeline = false,
}: {
  items: TemplateItem[];
  onRemove: (item: TemplateItem) => void;
  timeline?: boolean;
}) {
  if (!timeline) return <Rows items={items} onRemove={onRemove} />;
  return (
    <DateTimeline
      items={items}
      getDate={createdAtOf}
      renderItems={(group) => <Rows items={group} onRemove={onRemove} />}
    />
  );
}

function Rows({ items, onRemove }: { items: TemplateItem[]; onRemove: (item: TemplateItem) => void }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const title = item.title || "Mẫu chưa có tên";
        return (
          <li key={item.id} className="flex items-center gap-2 py-3">
            <a
              href={templateUrl(item.templateId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-sm focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              <Cover src={item.coverUrl} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-ink">{title}</span>
                  <ExternalLink className="size-4 shrink-0 text-muted" aria-hidden />
                </span>
                <span className="mt-0.5 block text-sm text-body">
                  <strong className="font-semibold text-ink">{formatNumber(item.usageCount)}</strong> lượt xuất ·{" "}
                  {formatNumber(item.likeCount)} thích
                </span>
                <span className="mt-0.5 block text-caption text-muted">Cập nhật: {formatRelative(item.syncedAt)}</span>
                {item.status !== "ok" ? (
                  <Badge variant="warning" className="mt-1.5">
                    {NOT_COUNTED[item.status]}
                  </Badge>
                ) : null}
              </span>
            </a>
            <Button variant="ghost" size="icon" aria-label={`Xóa mẫu ${title}`} onClick={() => onRemove(item)}>
              <Trash2 className="text-muted" aria-hidden />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

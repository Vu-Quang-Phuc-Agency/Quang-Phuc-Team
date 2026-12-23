import "server-only";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { articles, guides } from "@/db/schema";
import { formatDate } from "@/lib/format";
import type { SearchGroups } from "./types";

function pattern(q: string) {
  return `%${q.replace(/[%_\\]/g, "\\$&")}%`;
}

export async function searchContent(q: string): Promise<SearchGroups> {
  const p = pattern(q);
  const [guideRows, articleRows] = await Promise.all([
    db
      .select({ id: guides.id, title: guides.title, description: guides.description, updatedAt: guides.updatedAt })
      .from(guides)
      .where(
        and(
          eq(guides.status, "published"),
          isNull(guides.deletedAt),
          or(ilike(guides.title, p), ilike(guides.description, p))!,
        ),
      )
      .orderBy(desc(guides.isPinned), desc(guides.publishedAt))
      .limit(8),
    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        summary: articles.summary,
        contentUpdatedAt: articles.contentUpdatedAt,
      })
      .from(articles)
      .where(
        and(
          eq(articles.status, "published"),
          isNull(articles.deletedAt),
          or(ilike(articles.title, p), ilike(articles.summary, p), ilike(articles.body, p))!,
        ),
      )
      .orderBy(desc(articles.isPinned), desc(articles.publishedAt))
      .limit(8),
  ]);

  const groups = {
    guides: guideRows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.description,
      href: `/guides/${row.id}`,
      meta: `Hướng dẫn Edit · cập nhật ${formatDate(row.updatedAt)}`,
    })),
    articles: articleRows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.summary,
      href: `/articles/${row.slug}`,
      meta: `Bài viết · cập nhật ${formatDate(row.contentUpdatedAt)}`,
    })),
  };

  return {
    ...groups,
    total: groups.guides.length + groups.articles.length,
  };
}

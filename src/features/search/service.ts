import "server-only";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { articles, guides, materials, skills } from "@/db/schema";
import { formatDate } from "@/lib/format";
import type { SearchGroups } from "./types";

function pattern(q: string) {
  return `%${q.replace(/[%_\\]/g, "\\$&")}%`;
}

export async function searchContent(q: string): Promise<SearchGroups> {
  const p = pattern(q);
  const [skillRows, guideRows, materialRows, articleRows] = await Promise.all([
    db
      .select({
        id: skills.id,
        slug: skills.slug,
        title: skills.title,
        summary: skills.summary,
        updatedAt: skills.updatedAt,
      })
      .from(skills)
      .where(
        and(
          eq(skills.status, "published"),
          isNull(skills.deletedAt),
          or(ilike(skills.title, p), ilike(skills.summary, p))!,
        ),
      )
      .orderBy(desc(skills.publishedAt))
      .limit(8),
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
        id: materials.id,
        title: materials.title,
        description: materials.description,
        updatedAt: materials.updatedAt,
      })
      .from(materials)
      .where(
        and(
          eq(materials.status, "published"),
          isNull(materials.deletedAt),
          or(ilike(materials.title, p), ilike(materials.description, p))!,
        ),
      )
      .orderBy(desc(materials.isPinned), desc(materials.publishedAt))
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
    skills: skillRows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.summary,
      href: `/learn/${row.slug}`,
      meta: `Bài học · cập nhật ${formatDate(row.updatedAt)}`,
    })),
    guides: guideRows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.description,
      href: `/guides/${row.id}`,
      meta: `Hướng dẫn Edit · cập nhật ${formatDate(row.updatedAt)}`,
    })),
    materials: materialRows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.description,
      href: `/materials/${row.id}`,
      meta: `Tư liệu 9:16 · cập nhật ${formatDate(row.updatedAt)}`,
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
    total: groups.skills.length + groups.guides.length + groups.materials.length + groups.articles.length,
  };
}

import "server-only";
import { toDateInputValue } from "@/lib/format";
import { getArticleForEditor } from "./service";

/** Loads an article in the shape the admin editor form expects. */
export async function loadArticleEditorInitial(id: string) {
  const { article, attachments, coverName } = await getArticleForEditor(id);
  return {
    id: article.id,
    slug: article.slug,
    status: article.status,
    coverName,
    attachmentNames: Object.fromEntries(attachments.map((attachment) => [attachment.fileId, attachment.name])),
    attachmentKinds: Object.fromEntries(attachments.map((attachment) => [attachment.fileId, attachment.kind])),
    values: {
      title: article.title,
      summary: article.summary,
      body: article.body,
      categoryId: article.categoryId,
      source: article.source,
      contentUpdatedAt: toDateInputValue(article.contentUpdatedAt),
      coverFileId: article.coverFileId,
      attachments: attachments.map((attachment) => ({ fileId: attachment.fileId, name: attachment.name })),
      isPinned: article.isPinned,
    },
  };
}

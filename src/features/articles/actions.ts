"use server";
import { z } from "zod";
import { action } from "@/lib/action";
import { listCategories } from "@/lib/categories-server";
import {
  deleteArticle,
  getArticleForEditor,
  getPublishedArticleBySlug,
  listArticlesForAdmin,
  listPublishedArticles,
  saveArticle,
  setArticlePinned,
  setArticleStatus,
} from "./service";
import {
  articleIdSchema,
  articleInputSchema,
  articleListSchema,
  articlePinSchema,
  articleSlugSchema,
  articleStatusSchema,
} from "./schemas";

export const saveArticleAction = action({
  schema: articleInputSchema,
  permission: "article:write",
  handler: (input, { user }) => saveArticle(user, input),
});

export const setArticleStatusAction = action({
  schema: articleStatusSchema,
  permission: "article:write",
  handler: (input, { user }) => setArticleStatus(user, input.id, input.status),
});

export const setArticlePinnedAction = action({
  schema: articlePinSchema,
  permission: "article:write",
  handler: (input, { user }) => setArticlePinned(user, input.id, input.pinned),
});

export const deleteArticleAction = action({
  schema: articleIdSchema,
  permission: "article:write",
  handler: (input, { user }) => deleteArticle(user, input.id),
});

export const getArticleEditorAction = action({
  schema: articleIdSchema,
  permission: "article:write",
  handler: (input) => getArticleForEditor(input.id),
});

export const listAdminArticlesAction = action({
  schema: articleListSchema,
  permission: "article:write",
  handler: () => listArticlesForAdmin(),
});

export const listArticleCategoriesAction = action({
  schema: z.object({}),
  permission: "article:read",
  handler: () => listCategories("article"),
});

export const listArticlesAction = action({
  schema: articleListSchema,
  permission: "article:read",
  handler: (input) => listPublishedArticles(input),
});

export const getArticleBySlugAction = action({
  schema: articleSlugSchema,
  permission: "article:read",
  handler: (input) => getPublishedArticleBySlug(input.slug),
});

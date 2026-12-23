import { desc, eq } from "drizzle-orm"

import { getDb } from "../../db"
import { helpArticles, helpArticleRelated, helpCategories } from "../../db/schema"
import { ApiError } from "../platform/errors"
import type { HelpArticleUpsert } from "./help-admin.schemas"

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ""
  return trimmed.length > 0 ? trimmed : null
}

export async function listCategoriesForAdmin() {
  return getDb().select().from(helpCategories).orderBy(helpCategories.sortOrder, helpCategories.title)
}

export async function listArticlesForAdmin() {
  const rows = await getDb()
    .select({
      id: helpArticles.id,
      slug: helpArticles.slug,
      title: helpArticles.title,
      status: helpArticles.status,
      audiences: helpArticles.audiences,
      platforms: helpArticles.platforms,
      isFaq: helpArticles.isFaq,
      updatedAt: helpArticles.updatedAt,
      categoryId: helpArticles.categoryId,
      categoryTitle: helpCategories.title,
    })
    .from(helpArticles)
    .innerJoin(helpCategories, eq(helpCategories.id, helpArticles.categoryId))
    .orderBy(desc(helpArticles.updatedAt))

  return rows.map((row) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  }))
}

export async function getArticleForAdmin(id: string) {
  const [row] = await getDb().select().from(helpArticles).where(eq(helpArticles.id, id)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Article not found.")
  }
  const related = await getDb()
    .select({ relatedArticleId: helpArticleRelated.relatedArticleId })
    .from(helpArticleRelated)
    .where(eq(helpArticleRelated.articleId, id))
  return {
    ...row,
    relatedArticleIds: related.map((r) => r.relatedArticleId),
    updatedAt: row.updatedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
  }
}

async function syncRelated(articleId: string, relatedIds: string[]) {
  const db = getDb()
  await db.delete(helpArticleRelated).where(eq(helpArticleRelated.articleId, articleId))
  const unique = [...new Set(relatedIds.filter((id) => id !== articleId))]
  if (unique.length === 0) return
  await db.insert(helpArticleRelated).values(unique.map((relatedArticleId) => ({ articleId, relatedArticleId })))
}

export async function createArticle(actorId: string, body: HelpArticleUpsert) {
  const db = getDb()
  const [category] = await db.select().from(helpCategories).where(eq(helpCategories.id, body.categoryId)).limit(1)
  if (!category) {
    throw new ApiError(400, "VALIDATION_ERROR", "Category not found.")
  }

  const [row] = await db
    .insert(helpArticles)
    .values({
      categoryId: body.categoryId,
      slug: body.slug,
      title: body.title,
      summary: body.summary,
      bodyMarkdown: body.bodyMarkdown,
      audiences: body.audiences,
      platforms: body.platforms,
      readingMinutes: body.readingMinutes,
      moduleKey: blankToNull(body.moduleKey),
      keywords: body.keywords,
      prerequisites: blankToNull(body.prerequisites),
      isFaq: body.isFaq,
      updatedByPlatformAdminId: actorId,
      updatedAt: new Date(),
    })
    .returning()

  await syncRelated(row!.id, body.relatedArticleIds)
  return getArticleForAdmin(row!.id)
}

export async function updateArticle(actorId: string, id: string, body: HelpArticleUpsert) {
  const db = getDb()
  await getArticleForAdmin(id)
  const [category] = await db.select().from(helpCategories).where(eq(helpCategories.id, body.categoryId)).limit(1)
  if (!category) {
    throw new ApiError(400, "VALIDATION_ERROR", "Category not found.")
  }

  await db
    .update(helpArticles)
    .set({
      categoryId: body.categoryId,
      slug: body.slug,
      title: body.title,
      summary: body.summary,
      bodyMarkdown: body.bodyMarkdown,
      audiences: body.audiences,
      platforms: body.platforms,
      readingMinutes: body.readingMinutes,
      moduleKey: blankToNull(body.moduleKey),
      keywords: body.keywords,
      prerequisites: blankToNull(body.prerequisites),
      isFaq: body.isFaq,
      updatedByPlatformAdminId: actorId,
      updatedAt: new Date(),
    })
    .where(eq(helpArticles.id, id))

  await syncRelated(id, body.relatedArticleIds)
  return getArticleForAdmin(id)
}

export async function setArticlePublished(actorId: string, id: string, published: boolean) {
  const db = getDb()
  await getArticleForAdmin(id)
  await db
    .update(helpArticles)
    .set({
      status: published ? "published" : "draft",
      publishedAt: published ? new Date() : null,
      updatedByPlatformAdminId: actorId,
      updatedAt: new Date(),
    })
    .where(eq(helpArticles.id, id))
  return getArticleForAdmin(id)
}
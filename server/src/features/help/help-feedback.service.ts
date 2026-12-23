import { eq } from "drizzle-orm"

import { getDb } from "../../db"
import { helpArticleFeedback, helpArticles } from "../../db/schema"
import { ApiError } from "../platform/errors"

export async function submitArticleFeedback(params: {
  articleId: string
  schoolId: string | null
  helpful: boolean
  comment: string | null
  actorKind: "school_admin" | "portal_user"
  actorId: string
}) {
  const db = getDb()
  const [article] = await db
    .select({ id: helpArticles.id, status: helpArticles.status })
    .from(helpArticles)
    .where(eq(helpArticles.id, params.articleId))
    .limit(1)
  if (!article || article.status !== "published") {
    throw new ApiError(404, "NOT_FOUND", "Article not found.")
  }

  const [row] = await db
    .insert(helpArticleFeedback)
    .values({
      articleId: params.articleId,
      schoolId: params.schoolId,
      helpful: params.helpful,
      comment: params.comment,
      actorKind: params.actorKind,
      actorId: params.actorId,
    })
    .returning({ id: helpArticleFeedback.id })

  return { id: row!.id }
}
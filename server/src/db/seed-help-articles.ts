import { eq, sql } from "drizzle-orm"

import type { Database } from "./index"
import { ADMIN_HELP_ARTICLES } from "./help-content/admin-articles"
import { HELP_CATEGORIES } from "./help-content/categories"
import { PORTAL_HELP_ARTICLES } from "./help-content/portal-articles"
import type { ArticleSeed } from "./help-content/types"
import { helpArticles, helpCategories } from "./schema"

const ALL_ARTICLES: ArticleSeed[] = [...PORTAL_HELP_ARTICLES, ...ADMIN_HELP_ARTICLES]

async function upsertCategories(db: Database) {
  const categoryIds = new Map<string, string>()
  for (const cat of HELP_CATEGORIES) {
    const [existing] = await db.select().from(helpCategories).where(eq(helpCategories.slug, cat.slug)).limit(1)
    if (existing) {
      await db
        .update(helpCategories)
        .set({
          title: cat.title,
          description: cat.description,
          sortOrder: cat.sortOrder,
          audiences: cat.audiences,
          updatedAt: new Date(),
        })
        .where(eq(helpCategories.id, existing.id))
      categoryIds.set(cat.slug, existing.id)
    } else {
      const [row] = await db
        .insert(helpCategories)
        .values({
          slug: cat.slug,
          title: cat.title,
          description: cat.description,
          sortOrder: cat.sortOrder,
          audiences: cat.audiences,
        })
        .returning({ id: helpCategories.id })
      categoryIds.set(cat.slug, row!.id)
    }
  }
  return categoryIds
}

function articleValues(categoryId: string, article: ArticleSeed, now: Date) {
  return {
    categoryId,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    bodyMarkdown: article.bodyMarkdown,
    status: article.published ? ("published" as const) : ("draft" as const),
    audiences: article.audiences,
    platforms: article.platforms,
    readingMinutes: article.readingMinutes,
    keywords: article.keywords ?? [],
    prerequisites: article.prerequisites ?? null,
    moduleKey: article.moduleKey ?? null,
    isFaq: article.isFaq ?? false,
    publishedAt: article.published ? now : null,
    updatedAt: now,
  }
}

async function upsertArticles(db: Database, categoryIds: Map<string, string>) {
  const now = new Date()
  for (const article of ALL_ARTICLES) {
    const categoryId = categoryIds.get(article.categorySlug)
    if (!categoryId) continue

    const [existing] = await db.select().from(helpArticles).where(eq(helpArticles.slug, article.slug)).limit(1)
    const values = articleValues(categoryId, article, now)
    if (existing) {
      await db
        .update(helpArticles)
        .set({
          ...values,
          publishedAt:
            article.published && !existing.publishedAt ? now : existing.publishedAt ?? (article.published ? now : null),
        })
        .where(eq(helpArticles.id, existing.id))
    } else {
      await db.insert(helpArticles).values(values)
    }
  }
}

/** Older seeds stored audiences as a JSON string inside jsonb; normalize to arrays. */
async function repairAudienceJsonb(db: Database) {
  await db.execute(sql.raw(`
    UPDATE help_articles
    SET audiences = (audiences #>> '{}')::jsonb
    WHERE jsonb_typeof(audiences) = 'string';
  `))
  await db.execute(sql.raw(`
    UPDATE help_categories
    SET audiences = (audiences #>> '{}')::jsonb
    WHERE jsonb_typeof(audiences) = 'string';
  `))
}

export async function seedHelpArticles(db: Database) {
  const categoryIds = await upsertCategories(db)
  await upsertArticles(db, categoryIds)
  await repairAudienceJsonb(db)
}
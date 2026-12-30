import { and, desc, eq, or, sql } from "drizzle-orm"

import { getDb } from "../../db"
import { helpArticles, helpArticleRelated, helpCategories, type HelpAudience } from "../../db/schema"
import { ApiError } from "../platform/errors"
import type {
  HelpClientPlatform,
  PublicHelpArticleDetail,
  PublicHelpArticleSummary,
  PortalHelpRole,
} from "./help.types"
import { portalRoleToAudience } from "./help.types"

function platformMatches(client: HelpClientPlatform, articlePlatform: "web" | "mobile" | "both") {
  if (articlePlatform === "both") return true
  return articlePlatform === client
}

function audiencesMatch(audiences: HelpAudience[], target: HelpAudience) {
  return audiences.includes(target)
}

function summaryFromRow(row: {
  id: string
  slug: string
  title: string
  summary: string
  readingMinutes: number
  isFaq: boolean
  updatedAt: Date
  categorySlug: string
  categoryTitle: string
  moduleKey: string | null
}): PublicHelpArticleSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    readingMinutes: row.readingMinutes,
    categorySlug: row.categorySlug,
    categoryTitle: row.categoryTitle,
    isFaq: row.isFaq,
    updatedAt: row.updatedAt.toISOString(),
    appHref: row.moduleKey,
  }
}

const articleListSelect = {
  id: helpArticles.id,
  slug: helpArticles.slug,
  title: helpArticles.title,
  summary: helpArticles.summary,
  readingMinutes: helpArticles.readingMinutes,
  isFaq: helpArticles.isFaq,
  updatedAt: helpArticles.updatedAt,
  categorySlug: helpCategories.slug,
  categoryTitle: helpCategories.title,
  moduleKey: helpArticles.moduleKey,
  audiences: helpArticles.audiences,
  platforms: helpArticles.platforms,
}

/** Drizzle binds jsonb literals poorly for `@>`; use jsonb_build_array with a typed audience. */
function audienceContainsFilter(audience: HelpAudience) {
  return sql`${helpArticles.audiences} @> jsonb_build_array(${audience}::text)`
}

function basePublishedFilters(audience: HelpAudience, client: HelpClientPlatform) {
  return and(
    eq(helpArticles.status, "published"),
    audienceContainsFilter(audience),
    or(
      eq(helpArticles.platforms, "both"),
      eq(helpArticles.platforms, client),
    ),
  )
}

export async function listHelpCategories(audience: HelpAudience) {
  const db = getDb()
  const categories = await db
    .select()
    .from(helpCategories)
    .orderBy(helpCategories.sortOrder, helpCategories.title)

  return categories
    .filter((cat) => {
      const audiences = (cat.audiences ?? []) as HelpAudience[]
      return audiences.length === 0 || audiences.includes(audience)
    })
    .map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      title: cat.title,
      description: cat.description,
      sortOrder: cat.sortOrder,
    }))
}

export async function listPublishedArticles(params: {
  audience: HelpAudience
  client: HelpClientPlatform
  categorySlug?: string
  faqOnly?: boolean
  limit?: number
}) {
  const db = getDb()
  const limit = params.limit ?? 50
  const conditions = [basePublishedFilters(params.audience, params.client)]
  if (params.categorySlug) {
    conditions.push(eq(helpCategories.slug, params.categorySlug))
  }
  if (params.faqOnly) {
    conditions.push(eq(helpArticles.isFaq, true))
  }

  const rows = await db
    .select(articleListSelect)
    .from(helpArticles)
    .innerJoin(helpCategories, eq(helpCategories.id, helpArticles.categoryId))
    .where(and(...conditions))
    .orderBy(desc(helpArticles.publishedAt), helpArticles.title)
    .limit(limit)

  return rows
    .filter((row) => audiencesMatch((row.audiences ?? []) as HelpAudience[], params.audience))
    .filter((row) => platformMatches(params.client, row.platforms))
    .map((row) => summaryFromRow(row))
}

export async function searchPublishedArticles(params: {
  audience: HelpAudience
  client: HelpClientPlatform
  query: string
  limit?: number
}) {
  const q = params.query.trim()
  if (!q) {
    return []
  }
  const db = getDb()
  const limit = params.limit ?? 20
  const tsQuery = sql`plainto_tsquery('english', ${q})`

  const rows = await db
    .select({
      ...articleListSelect,
      rank: sql<number>`ts_rank(${helpArticles.searchVector}, ${tsQuery})`.as("rank"),
    })
    .from(helpArticles)
    .innerJoin(helpCategories, eq(helpCategories.id, helpArticles.categoryId))
    .where(
      and(
        basePublishedFilters(params.audience, params.client),
        sql`${helpArticles.searchVector} @@ ${tsQuery}`,
      ),
    )
    .orderBy(sql`rank DESC`, desc(helpArticles.publishedAt))
    .limit(limit)

  return rows
    .filter((row) => audiencesMatch((row.audiences ?? []) as HelpAudience[], params.audience))
    .filter((row) => platformMatches(params.client, row.platforms))
    .map((row) => summaryFromRow(row))
}

export async function getPublishedArticleBySlug(params: {
  audience: HelpAudience
  client: HelpClientPlatform
  slug: string
}): Promise<PublicHelpArticleDetail> {
  const db = getDb()
  const [row] = await db
    .select({
      id: helpArticles.id,
      slug: helpArticles.slug,
      title: helpArticles.title,
      summary: helpArticles.summary,
      bodyMarkdown: helpArticles.bodyMarkdown,
      readingMinutes: helpArticles.readingMinutes,
      isFaq: helpArticles.isFaq,
      updatedAt: helpArticles.updatedAt,
      prerequisites: helpArticles.prerequisites,
      moduleKey: helpArticles.moduleKey,
      audiences: helpArticles.audiences,
      platforms: helpArticles.platforms,
      categorySlug: helpCategories.slug,
      categoryTitle: helpCategories.title,
    })
    .from(helpArticles)
    .innerJoin(helpCategories, eq(helpCategories.id, helpArticles.categoryId))
    .where(and(eq(helpArticles.slug, params.slug), eq(helpArticles.status, "published")))
    .limit(1)

  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Article not found.")
  }
  const audiences = (row.audiences ?? []) as HelpAudience[]
  if (!audiencesMatch(audiences, params.audience)) {
    throw new ApiError(404, "NOT_FOUND", "Article not found.")
  }
  if (!platformMatches(params.client, row.platforms)) {
    throw new ApiError(404, "NOT_FOUND", "Article not found.")
  }

  const relatedRows = await db
    .select(articleListSelect)
    .from(helpArticleRelated)
    .innerJoin(helpArticles, eq(helpArticles.id, helpArticleRelated.relatedArticleId))
    .innerJoin(helpCategories, eq(helpCategories.id, helpArticles.categoryId))
    .where(
      and(
        eq(helpArticleRelated.articleId, row.id),
        eq(helpArticles.status, "published"),
        basePublishedFilters(params.audience, params.client),
      ),
    )
    .limit(6)

  const summary = summaryFromRow(row)
  return {
    ...summary,
    bodyMarkdown: row.bodyMarkdown,
    prerequisites: row.prerequisites,
    related: relatedRows.map((r) => summaryFromRow(r)),
  }
}

export async function getPortalHelpSummary(role: PortalHelpRole, client: HelpClientPlatform) {
  const audience = portalRoleToAudience(role)
  const categories = await listHelpCategories(audience)
  const portalCategorySlugs = new Set([
    "getting-started",
    "academics-examinations",
    "attendance",
    "account-profile",
    "technical-help",
  ])
  const quickCategories = categories.filter((c) => portalCategorySlugs.has(c.slug))
  const categoryArticles = await Promise.all(
    quickCategories.map(async (cat) => ({
      ...cat,
      articles: await listPublishedArticles({
        audience,
        client,
        categorySlug: cat.slug,
        limit: 5,
      }),
    })),
  )
  const faqs = await listPublishedArticles({ audience, client, faqOnly: true, limit: 5 })
  return { categories: categoryArticles, faqs }
}

export async function listRecentlyUpdated(audience: HelpAudience, client: HelpClientPlatform, limit = 6) {
  return listPublishedArticles({ audience, client, limit })
}
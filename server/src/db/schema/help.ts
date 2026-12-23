import {
  boolean,
  customType,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { platformAdminUsers, schoolAdminAccounts, schools } from "./platform"

export const helpArticleStatus = pgEnum("help_article_status", ["draft", "published"])
export const helpArticlePlatform = pgEnum("help_article_platform", ["web", "mobile", "both"])
export const helpFeedbackActorKind = pgEnum("help_feedback_actor_kind", ["school_admin", "portal_user"])

export type HelpAudience =
  | "school_admin"
  | "portal_teacher"
  | "portal_student"
  | "portal_parent"

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector"
  },
})

export const schoolPortalSupportSettings = pgTable("school_portal_support_settings", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  supportEmail: text("support_email"),
  supportPhone: text("support_phone"),
  emailEnabled: boolean("email_enabled").notNull().default(false),
  phoneEnabled: boolean("phone_enabled").notNull().default(false),
  supportAvailability: text("support_availability"),
  supportMessage: text("support_message"),
  updatedBy: uuid("updated_by").references(() => schoolAdminAccounts.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const helpCategories = pgTable(
  "help_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    audiences: jsonb("audiences").$type<HelpAudience[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("help_categories_slug_key").on(table.slug)],
)

export const helpArticles = pgTable(
  "help_articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => helpCategories.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    bodyMarkdown: text("body_markdown").notNull(),
    status: helpArticleStatus("status").notNull().default("draft"),
    audiences: jsonb("audiences").$type<HelpAudience[]>().notNull().default([]),
    platforms: helpArticlePlatform("platforms").notNull().default("both"),
    readingMinutes: integer("reading_minutes").notNull().default(3),
    moduleKey: text("module_key"),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    prerequisites: text("prerequisites"),
    isFaq: boolean("is_faq").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    updatedByPlatformAdminId: uuid("updated_by_platform_admin_id").references(() => platformAdminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    searchVector: tsvector("search_vector"),
  },
  (table) => [uniqueIndex("help_articles_slug_key").on(table.slug)],
)

export const helpArticleRelated = pgTable(
  "help_article_related",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => helpArticles.id, { onDelete: "cascade" }),
    relatedArticleId: uuid("related_article_id")
      .notNull()
      .references(() => helpArticles.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.articleId, table.relatedArticleId] })],
)

export const helpArticleFeedback = pgTable("help_article_feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id")
    .notNull()
    .references(() => helpArticles.id, { onDelete: "cascade" }),
  schoolId: uuid("school_id").references(() => schools.id, { onDelete: "set null" }),
  helpful: boolean("helpful").notNull(),
  comment: text("comment"),
  actorKind: helpFeedbackActorKind("actor_kind").notNull(),
  actorId: uuid("actor_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
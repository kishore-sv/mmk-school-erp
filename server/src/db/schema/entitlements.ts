import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import { platformAdminUsers, schools } from "./platform"

export const productFeatures = pgTable(
  "product_features",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull(),
    parentFeatureId: uuid("parent_feature_id"),
    isCore: boolean("is_core").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
    dependsOnKeys: jsonb("depends_on_keys").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("product_features_key_key").on(table.key),
    index("product_features_parent_feature_id_idx").on(table.parentFeatureId),
    index("product_features_category_idx").on(table.category),
  ],
)

export const schoolFeatureEntitlements = pgTable(
  "school_feature_entitlements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    featureId: uuid("feature_id")
      .notNull()
      .references(() => productFeatures.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(true),
    enabledAt: timestamp("enabled_at", { withTimezone: true }),
    enabledBy: uuid("enabled_by").references(() => platformAdminUsers.id),
    updatedBy: uuid("updated_by").references(() => platformAdminUsers.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_feature_entitlements_school_feature_key").on(table.schoolId, table.featureId),
    index("school_feature_entitlements_school_id_idx").on(table.schoolId),
  ],
)

export const schoolFeatureEntitlementEvents = pgTable(
  "school_feature_entitlement_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    featureId: uuid("feature_id")
      .notNull()
      .references(() => productFeatures.id, { onDelete: "cascade" }),
    previousEnabled: boolean("previous_enabled"),
    newEnabled: boolean("new_enabled").notNull(),
    actorPlatformAdminId: uuid("actor_platform_admin_id").references(() => platformAdminUsers.id),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("school_feature_entitlement_events_school_id_idx").on(table.schoolId),
    index("school_feature_entitlement_events_created_at_idx").on(table.createdAt),
  ],
)
import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import { schoolAdminAccounts, schools } from "./platform"

export const schoolAdminRoleStatus = pgEnum("school_admin_role_status", ["active", "inactive"])

export const schoolAdminRoles = pgTable(
  "school_admin_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    status: schoolAdminRoleStatus("status").notNull().default("active"),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("school_admin_roles_school_name_key").on(table.schoolId, table.name)],
)

export const schoolAdminRolePermissions = pgTable(
  "school_admin_role_permissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => schoolAdminRoles.id, { onDelete: "cascade" }),
    resourceKey: text("resource_key").notNull(),
    canRead: boolean("can_read").notNull().default(false),
    canWrite: boolean("can_write").notNull().default(false),
  },
  (table) => [
    uniqueIndex("school_admin_role_permissions_role_resource_key").on(table.roleId, table.resourceKey),
  ],
)

export const schoolAdminRoleActions = pgTable(
  "school_admin_role_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => schoolAdminRoles.id, { onDelete: "cascade" }),
    resourceKey: text("resource_key").notNull(),
    actionKey: text("action_key").notNull(),
  },
  (table) => [
    uniqueIndex("school_admin_role_actions_unique").on(table.roleId, table.resourceKey, table.actionKey),
  ],
)
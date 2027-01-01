import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import { parentAccounts, staffAccounts } from "./people-management"
import { schools, studentAccounts, students } from "./platform"
import { driverAccounts } from "./transport"

export const portalRole = pgEnum("portal_role", ["teacher", "student", "parent", "driver"])

export const portalSessions = pgTable(
  "portal_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    role: portalRole("role").notNull(),
    staffAccountId: uuid("staff_account_id").references(() => staffAccounts.id, { onDelete: "cascade" }),
    studentAccountId: uuid("student_account_id").references(() => studentAccounts.id, { onDelete: "cascade" }),
    parentAccountId: uuid("parent_account_id").references(() => parentAccounts.id, { onDelete: "cascade" }),
    driverAccountId: uuid("driver_account_id").references(() => driverAccounts.id, { onDelete: "cascade" }),
    selectedStudentId: uuid("selected_student_id").references(() => students.id, { onDelete: "set null" }),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    tokenFamilyId: uuid("token_family_id").notNull(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    absoluteExpiresAt: timestamp("absolute_expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("portal_sessions_refresh_hash_key").on(table.refreshTokenHash),
    index("portal_sessions_family_idx").on(table.tokenFamilyId),
  ],
)

export const portalLoginAttempts = pgTable(
  "portal_login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    loginUsername: text("login_username").notNull(),
    ipAddress: text("ip_address").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("portal_login_attempts_lookup_idx").on(table.schoolId, table.loginUsername, table.ipAddress, table.createdAt)],
)

export const portalTeacherPasswordResets = pgTable("portal_teacher_password_resets", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  staffAccountId: uuid("staff_account_id")
    .notNull()
    .references(() => staffAccounts.id, { onDelete: "cascade" }),
  otpHash: text("otp_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  resetTokenHash: text("reset_token_hash"),
  resetTokenExpiresAt: timestamp("reset_token_expires_at", { withTimezone: true }),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
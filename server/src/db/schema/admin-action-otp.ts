import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

import { schoolAdminAccounts, schools } from "./platform"

export const schoolAdminActionOtps = pgTable(
  "school_admin_action_otps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    actorAdminId: uuid("actor_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    otpHash: text("otp_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("school_admin_action_otps_actor_action_idx").on(table.actorAdminId, table.action, table.createdAt)],
)
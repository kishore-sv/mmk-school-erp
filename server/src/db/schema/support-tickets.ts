import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { platformAdminUsers, schoolAdminAccounts, schools, storageUploads } from "./platform"

export const supportTicketStatus = pgEnum("support_ticket_status", [
  "open",
  "in_progress",
  "waiting_for_school",
  "resolved",
  "closed",
])

export const supportTicketHistoryAction = pgEnum("support_ticket_history_action", [
  "created",
  "status_changed",
  "message_posted",
])

export const supportTicketActorRole = pgEnum("support_ticket_actor_role", [
  "school_admin",
  "platform_admin",
])

export const supportTicketMessageVisibility = pgEnum("support_ticket_message_visibility", [
  "public",
  "internal",
])

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketNumber: text("ticket_number").notNull(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    createdByAdminId: uuid("created_by_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    subject: text("subject").notNull(),
    description: text("description").notNull(),
    status: supportTicketStatus("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("support_tickets_ticket_number_key").on(table.ticketNumber),
    index("support_tickets_school_idx").on(table.schoolId, table.createdAt),
    index("support_tickets_status_idx").on(table.status, table.createdAt),
  ],
)

export const supportTicketAttachments = pgTable(
  "support_ticket_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    storageUploadId: uuid("storage_upload_id")
      .notNull()
      .references(() => storageUploads.id, { onDelete: "restrict" }),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: text("file_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("support_ticket_attachments_ticket_idx").on(table.ticketId),
    uniqueIndex("support_ticket_attachments_upload_key").on(table.storageUploadId),
  ],
)

export const supportTicketHistory = pgTable(
  "support_ticket_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").notNull(),
    actorRole: supportTicketActorRole("actor_role").notNull(),
    action: supportTicketHistoryAction("action").notNull(),
    previousValue: text("previous_value"),
    newValue: text("new_value"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("support_ticket_history_ticket_idx").on(table.ticketId, table.createdAt)],
)

export const supportTicketMessages = pgTable(
  "support_ticket_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id").notNull(),
    senderRole: supportTicketActorRole("sender_role").notNull(),
    message: text("message").notNull(),
    visibility: supportTicketMessageVisibility("visibility").notNull().default("public"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("support_ticket_messages_ticket_idx").on(table.ticketId, table.createdAt)],
)
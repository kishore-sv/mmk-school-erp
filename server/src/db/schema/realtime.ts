import { sql } from "drizzle-orm"
import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import {
  academicYears,
  grades,
  platformAdminUsers,
  schoolAdminAccounts,
  schools,
  sections,
  storageUploads,
  students,
  tenants,
} from "./platform"
import { parentAccounts } from "./people-management"

export const realtimeRecipientKind = pgEnum("realtime_recipient_kind", [
  "platform_admin",
  "school_admin",
  "portal_teacher",
  "portal_student",
  "portal_parent",
])

export const pushPlatform = pgEnum("push_platform", ["ios", "android", "web"])

export const announcementStatus = pgEnum("announcement_status", ["draft", "scheduled", "published", "archived"])

export const announcementScope = pgEnum("announcement_scope", ["school", "platform"])

export const notificationPriority = pgEnum("notification_priority", ["critical", "high", "normal", "low"])

export const notificationDeliveryChannel = pgEnum("notification_delivery_channel", ["in_app", "push"])

export const notificationDeliveryStatus = pgEnum("notification_delivery_status", [
  "queued",
  "processing",
  "sent",
  "acknowledged",
  "failed",
  "dead",
  "skipped",
])

export const notificationOutboxStatus = pgEnum("notification_outbox_status", [
  "pending",
  "processing",
  "completed",
  "failed",
  "dead",
])

export const chatConversationType = pgEnum("chat_conversation_type", ["PRIVATE", "CLASS_GROUP"])

export const chatParticipantRole = pgEnum("chat_participant_role", ["member", "admin", "read_only"])

export const chatMembershipStatus = pgEnum("chat_membership_status", ["active", "left", "revoked"])

export const chatConversationStatus = pgEnum("chat_conversation_status", ["active", "archived"])

export const chatConversations = pgTable(
  "chat_conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    title: text("title"),
    conversationType: chatConversationType("conversation_type"),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
    parentAccountId: uuid("parent_account_id").references(() => parentAccounts.id, { onDelete: "set null" }),
    academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
    gradeId: uuid("grade_id").references(() => grades.id, { onDelete: "set null" }),
    sectionId: uuid("section_id").references(() => sections.id, { onDelete: "set null" }),
    status: chatConversationStatus("status").notNull().default("active"),
    messagingEnabled: boolean("messaging_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chat_conversations_school_idx").on(table.schoolId, table.updatedAt),
    index("chat_conversations_tenant_idx").on(table.tenantId),
    index("chat_conversations_group_scope_idx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
    ),
    uniqueIndex("chat_conversations_private_unique")
      .on(table.schoolId, table.studentId, table.parentAccountId)
      .where(sql`${table.conversationType} = 'PRIVATE' and ${table.studentId} is not null and ${table.parentAccountId} is not null`),
    uniqueIndex("chat_conversations_group_unique")
      .on(table.schoolId, table.academicYearId, table.gradeId, table.sectionId)
      .where(sql`${table.conversationType} = 'CLASS_GROUP'`),
  ],
)

export const chatConversationParticipants = pgTable(
  "chat_conversation_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => chatConversations.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    recipientKind: realtimeRecipientKind("recipient_kind").notNull(),
    recipientId: uuid("recipient_id").notNull(),
    participantRole: chatParticipantRole("participant_role").notNull().default("member"),
    membershipStatus: chatMembershipStatus("membership_status").notNull().default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    lastReadAt: timestamp("last_read_at", { withTimezone: true }),
    /** When set, auto-provisioning must not re-add this parent until a class teacher adds them back. */
    adminExcludedAt: timestamp("admin_excluded_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("chat_participants_unique").on(table.conversationId, table.recipientKind, table.recipientId),
    index("chat_participants_recipient_idx").on(table.schoolId, table.recipientKind, table.recipientId),
    index("chat_participants_conversation_status_idx").on(table.conversationId, table.membershipStatus),
    index("chat_participants_last_read_idx").on(
      table.schoolId,
      table.recipientKind,
      table.recipientId,
      table.lastReadAt,
    ),
  ],
)

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => chatConversations.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    senderKind: realtimeRecipientKind("sender_kind").notNull(),
    senderId: uuid("sender_id").notNull(),
    body: text("body").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("chat_messages_idempotency_key").on(table.conversationId, table.idempotencyKey),
    index("chat_messages_conversation_created_idx").on(table.conversationId, table.createdAt),
  ],
)

export const chatMessageReads = pgTable(
  "chat_message_reads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    readerKind: realtimeRecipientKind("reader_kind").notNull(),
    readerId: uuid("reader_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("chat_message_reads_unique").on(table.messageId, table.readerKind, table.readerId),
    index("chat_message_reads_reader_idx").on(table.schoolId, table.readerKind, table.readerId),
  ],
)

/** @deprecated Writes migrated to `notifications` + `notification_recipients`. Table retained for migration 0024 compatibility. */
export const inAppNotifications = pgTable(
  "in_app_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").references(() => schools.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    recipientKind: realtimeRecipientKind("recipient_kind").notNull(),
    recipientId: uuid("recipient_id").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("in_app_notifications_recipient_idx").on(
      table.recipientKind,
      table.recipientId,
      table.createdAt,
    ),
    index("in_app_notifications_school_recipient_idx").on(
      table.schoolId,
      table.recipientKind,
      table.recipientId,
      table.readAt,
    ),
  ],
)

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").references(() => schools.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    notificationType: text("notification_type").notNull(),
    category: text("category").notNull(),
    priority: notificationPriority("priority").notNull().default("normal"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    iconKey: text("icon_key").notNull().default("bell"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    actionKey: text("action_key"),
    actionParams: jsonb("action_params").$type<Record<string, unknown>>().notNull().default({}),
    sourceModule: text("source_module"),
    sourceEntityId: uuid("source_entity_id"),
    idempotencyKey: text("idempotency_key"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("notifications_idempotency_key").on(table.idempotencyKey),
    index("notifications_school_created_idx").on(table.schoolId, table.createdAt),
    index("notifications_tenant_idx").on(table.tenantId),
    index("notifications_type_idx").on(table.notificationType),
    index("notifications_priority_idx").on(table.priority),
  ],
)

export const notificationRecipients = pgTable(
  "notification_recipients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    recipientKind: realtimeRecipientKind("recipient_kind").notNull(),
    recipientId: uuid("recipient_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("notification_recipients_unique").on(table.notificationId, table.recipientKind, table.recipientId),
    index("notification_recipients_inbox_idx").on(table.recipientKind, table.recipientId, table.createdAt),
    index("notification_recipients_unread_idx").on(table.recipientKind, table.recipientId, table.readAt),
  ],
)

export type AnnouncementTargetingJson = {
  schoolMode?: "all_active" | "selected"
  schoolIds?: string[]
  audiences?: Array<"school_admin" | "portal_teacher" | "portal_parent" | "portal_student">
  classSections?: Array<{ gradeId: string; sectionId: string }>
}

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").references(() => schools.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    scope: announcementScope("scope").notNull().default("school"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    status: announcementStatus("status").notNull().default("draft"),
    targeting: jsonb("targeting").$type<AnnouncementTargetingJson>().notNull().default({}),
    scheduledPublishAt: timestamp("scheduled_publish_at", { withTimezone: true }),
    createdBySchoolAdminId: uuid("created_by_school_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdByPlatformAdminId: uuid("created_by_platform_admin_id").references(() => platformAdminUsers.id, {
      onDelete: "set null",
    }),
    publishedBySchoolAdminId: uuid("published_by_school_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    publishedByPlatformAdminId: uuid("published_by_platform_admin_id").references(() => platformAdminUsers.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    publishIdempotencyKey: text("publish_idempotency_key"),
    notificationId: uuid("notification_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("announcements_school_status_idx").on(table.schoolId, table.status, table.updatedAt),
    index("announcements_scope_status_idx").on(table.scope, table.status, table.updatedAt),
    index("announcements_scheduled_publish_idx").on(table.status, table.scheduledPublishAt),
    uniqueIndex("announcements_publish_idempotency_key").on(table.publishIdempotencyKey),
  ],
)

export const announcementRecipients = pgTable(
  "announcement_recipients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    announcementId: uuid("announcement_id")
      .notNull()
      .references(() => announcements.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    recipientKind: realtimeRecipientKind("recipient_kind").notNull(),
    recipientId: uuid("recipient_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("announcement_recipients_unique").on(
      table.announcementId,
      table.recipientKind,
      table.recipientId,
    ),
    index("announcement_recipients_inbox_idx").on(
      table.recipientKind,
      table.recipientId,
      table.readAt,
      table.createdAt,
    ),
    index("announcement_recipients_school_inbox_idx").on(
      table.schoolId,
      table.recipientKind,
      table.recipientId,
      table.readAt,
    ),
    index("announcement_recipients_announcement_idx").on(table.announcementId),
  ],
)

export const platformAnnouncementFooter = pgTable("platform_announcement_footer", {
  id: uuid("id").primaryKey().defaultRandom(),
  enabled: boolean("enabled").notNull().default(false),
  bodyText: text("body_text"),
  imageStorageUploadId: uuid("image_storage_upload_id").references(() => storageUploads.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedByPlatformAdminId: uuid("updated_by_platform_admin_id").references(() => platformAdminUsers.id, {
    onDelete: "set null",
  }),
})

export const schoolAnnouncementFooter = pgTable("school_announcement_footer", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  bodyText: text("body_text"),
  imageStorageUploadId: uuid("image_storage_upload_id").references(() => storageUploads.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBySchoolAdminId: uuid("updated_by_school_admin_id").references(() => schoolAdminAccounts.id, {
    onDelete: "set null",
  }),
})

export const announcementAttachments = pgTable(
  "announcement_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    announcementId: uuid("announcement_id")
      .notNull()
      .references(() => announcements.id, { onDelete: "cascade" }),
    storageUploadId: uuid("storage_upload_id")
      .notNull()
      .references(() => storageUploads.id, { onDelete: "restrict" }),
    displayName: text("display_name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("announcement_attachments_announcement_idx").on(table.announcementId)],
)

export const userDevicePushTokens = pgTable(
  "user_device_push_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").references(() => schools.id, { onDelete: "cascade" }),
    recipientKind: realtimeRecipientKind("recipient_kind").notNull(),
    recipientId: uuid("recipient_id").notNull(),
    platform: pushPlatform("platform").notNull(),
    token: text("token").notNull(),
    deviceLabel: text("device_label"),
    deviceId: text("device_id"),
    active: boolean("active").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("user_device_push_tokens_token_key").on(table.token),
    index("user_device_push_tokens_recipient_idx").on(
      table.recipientKind,
      table.recipientId,
      table.active,
    ),
  ],
)

export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    notificationRecipientId: uuid("notification_recipient_id")
      .notNull()
      .references(() => notificationRecipients.id, { onDelete: "cascade" }),
    channel: notificationDeliveryChannel("channel").notNull(),
    pushTokenId: uuid("push_token_id").references(() => userDevicePushTokens.id, { onDelete: "set null" }),
    status: notificationDeliveryStatus("status").notNull().default("queued"),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastAttemptedAt: timestamp("last_attempted_at", { withTimezone: true }),
    nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),
    providerReference: text("provider_reference"),
    errorCode: text("error_code"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("notification_deliveries_recipient_idx").on(table.notificationRecipientId, table.channel),
    index("notification_deliveries_status_idx").on(table.status, table.nextRetryAt),
  ],
)

export const notificationOutbox = pgTable(
  "notification_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    notificationRecipientId: uuid("notification_recipient_id")
      .notNull()
      .references(() => notificationRecipients.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    priority: notificationPriority("priority").notNull().default("normal"),
    status: notificationOutboxStatus("status").notNull().default("pending"),
    attemptCount: integer("attempt_count").notNull().default(0),
    idempotencyKey: text("idempotency_key").notNull(),
    lastError: text("last_error"),
    processingStartedAt: timestamp("processing_started_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("notification_outbox_idempotency_key").on(table.idempotencyKey),
    index("notification_outbox_status_idx").on(table.status, table.priority, table.createdAt),
    index("notification_outbox_event_status_idx").on(table.eventType, table.status, table.createdAt),
  ],
)

export const pushDeliveryJobs = pgTable(
  "push_delivery_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").references(() => schools.id, { onDelete: "cascade" }),
    notificationRecipientId: uuid("notification_recipient_id").references(() => notificationRecipients.id, {
      onDelete: "set null",
    }),
    pushTokenId: uuid("push_token_id")
      .notNull()
      .references(() => userDevicePushTokens.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("queued"),
    priority: notificationPriority("priority").notNull().default("normal"),
    idempotencyKey: text("idempotency_key").notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    lastError: text("last_error"),
    providerMessageId: text("provider_message_id"),
    providerAcceptedAt: timestamp("provider_accepted_at", { withTimezone: true }),
    correlationId: text("correlation_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("push_delivery_jobs_idempotency_key").on(table.idempotencyKey),
    index("push_delivery_jobs_status_idx").on(table.status, table.updatedAt),
  ],
)

export const platformPushTokens = pgTable(
  "platform_push_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    platformAdminId: uuid("platform_admin_id")
      .notNull()
      .references(() => platformAdminUsers.id, { onDelete: "cascade" }),
    platform: pushPlatform("platform").notNull(),
    token: text("token").notNull(),
    deviceLabel: text("device_label"),
    active: boolean("active").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("platform_push_tokens_token_key").on(table.token),
    index("platform_push_tokens_admin_idx").on(table.platformAdminId, table.active),
  ],
)
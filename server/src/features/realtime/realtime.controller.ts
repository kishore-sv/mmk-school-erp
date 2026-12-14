import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../platform/errors"
import * as chat from "./chat.service"
import { searchTeacherEligibleContacts } from "./chat/chat-eligibility.service"
import {
  addClassGroupMembers,
  getClassGroupInfo,
  removeClassGroupMember,
  searchEligibleParentsForClassGroup,
} from "./chat/chat-group-members.service"
import { assertTeacherMayOpenPrivate } from "./chat/chat-provisioning.service"
import * as notifications from "./notifications.service"
import * as pushTokens from "./push-tokens.service"
import { recipientKindForPrincipal } from "./recipient"
import type { RecipientKind } from "./recipient"

function schoolRecipient(req: Parameters<RequestHandler>[0]): {
  kind: RecipientKind
  recipientId: string
  schoolId: string
  tenantId: string
} {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  if (req.schoolAdmin) {
    return {
      kind: "school_admin",
      recipientId: req.schoolAdmin.id,
      schoolId: req.school.id,
      tenantId: req.school.tenantId,
    }
  }
  if (req.portalUser && req.portalClaims) {
    const kind = recipientKindForPrincipal({
      app: "portal",
      userId: req.portalClaims.sub,
      sessionId: req.portalClaims.sid,
      schoolId: req.school.id,
      tenantId: req.school.tenantId,
      portalRole: req.portalClaims.rol,
      portalEntityId: req.portalClaims.eid,
    })
    if (!kind || kind === "platform_admin" || kind === "school_admin") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access.")
    }
    return {
      kind,
      recipientId: req.portalClaims.sub,
      schoolId: req.school.id,
      tenantId: req.school.tenantId,
    }
  }
  throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
}

function portalChatScope(req: Parameters<RequestHandler>[0]): {
  kind: "portal_teacher" | "portal_parent"
  recipientId: string
  schoolId: string
  tenantId: string
  staffId: string | null
  parentProfileId: string | null
} {
  const scope = schoolRecipient(req)
  if (scope.kind !== "portal_teacher" && scope.kind !== "portal_parent") {
    throw new ApiError(403, "FORBIDDEN", "Chat is only available to teachers and parents.")
  }
  const entityId = req.portalClaims?.eid ?? null
  return {
    kind: scope.kind,
    recipientId: scope.recipientId,
    schoolId: scope.schoolId,
    tenantId: scope.tenantId,
    staffId: scope.kind === "portal_teacher" ? entityId : null,
    parentProfileId: scope.kind === "portal_parent" ? entityId : null,
  }
}

function platformRecipient(req: Parameters<RequestHandler>[0]) {
  if (!req.platformAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { kind: "platform_admin" as const, recipientId: req.platformAdmin.id }
}

function parseReadFilter(value: unknown): "all" | "read" | "unread" | undefined {
  if (value === "read" || value === "unread" || value === "all") {
    return value
  }
  return undefined
}

export const listNotificationsHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = req.baseUrl.includes("/platform") ? platformRecipient(req) : schoolRecipient(req)
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : null
    const since = typeof req.query.since === "string" ? req.query.since : null
    const limit =
      typeof req.query.limit === "string" && Number.isFinite(Number(req.query.limit))
        ? Number(req.query.limit)
        : undefined
    const result = await notifications.listNotifications({
      ...scope,
      schoolId: "schoolId" in scope ? scope.schoolId : null,
      cursor,
      since,
      limit,
      read: parseReadFilter(req.query.read),
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const unreadNotificationsHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = req.baseUrl.includes("/platform") ? platformRecipient(req) : schoolRecipient(req)
    const count = await notifications.unreadCount({
      ...scope,
      schoolId: "schoolId" in scope ? scope.schoolId : null,
    })
    res.json({ count })
  } catch (error) {
    next(error)
  }
}

export const markNotificationReadHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = req.baseUrl.includes("/platform") ? platformRecipient(req) : schoolRecipient(req)
    const notificationId = z.string().uuid().parse(req.params.id)
    const row = await notifications.markRead({
      ...scope,
      notificationId,
      schoolId: "schoolId" in scope ? scope.schoolId : null,
    })
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "Notification not found.")
    }
    res.json({ notification: row })
  } catch (error) {
    next(error)
  }
}

export const markAllNotificationsReadHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = req.baseUrl.includes("/platform") ? platformRecipient(req) : schoolRecipient(req)
    const result = await notifications.markAllRead({
      ...scope,
      schoolId: "schoolId" in scope ? scope.schoolId : null,
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const listConversationsHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const items = await chat.listConversations(scope)
    res.json({ items })
  } catch (error) {
    next(error)
  }
}

export const chatUnreadCountHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const count = await chat.unreadMessageCount(scope)
    res.json({ count })
  } catch (error) {
    next(error)
  }
}

export const getClassGroupInfoHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const group = await getClassGroupInfo({
      schoolId: scope.schoolId,
      conversationId,
      viewerKind: scope.kind,
      viewerId: scope.recipientId,
      staffId: scope.staffId,
    })
    res.json({ group })
  } catch (error) {
    next(error)
  }
}

export const searchClassGroupEligibleMembersHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    if (scope.kind !== "portal_teacher" || !scope.staffId) {
      throw new ApiError(403, "FORBIDDEN", "Only class teachers can add group members.")
    }
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const query = typeof req.query.q === "string" ? req.query.q : undefined
    const items = await searchEligibleParentsForClassGroup({
      schoolId: scope.schoolId,
      conversationId,
      teacherAccountId: scope.recipientId,
      staffId: scope.staffId,
      query,
    })
    res.json({ items })
  } catch (error) {
    next(error)
  }
}

const addGroupMembersSchema = z.object({
  parentAccountIds: z.array(z.string().uuid()).min(1).max(50),
})

export const addClassGroupMembersHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    if (scope.kind !== "portal_teacher" || !scope.staffId) {
      throw new ApiError(403, "FORBIDDEN", "Only class teachers can add group members.")
    }
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const body = addGroupMembersSchema.parse(req.body)
    const group = await addClassGroupMembers({
      schoolId: scope.schoolId,
      tenantId: scope.tenantId,
      conversationId,
      teacherAccountId: scope.recipientId,
      staffId: scope.staffId,
      parentAccountIds: body.parentAccountIds,
    })
    res.status(200).json({ group })
  } catch (error) {
    next(error)
  }
}

export const removeClassGroupMemberHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    if (scope.kind !== "portal_teacher" || !scope.staffId) {
      throw new ApiError(403, "FORBIDDEN", "Only class teachers can remove group members.")
    }
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const parentAccountId = z.string().uuid().parse(req.params.parentAccountId)
    const group = await removeClassGroupMember({
      schoolId: scope.schoolId,
      tenantId: scope.tenantId,
      conversationId,
      teacherAccountId: scope.recipientId,
      staffId: scope.staffId,
      parentAccountId,
    })
    res.json({ group })
  } catch (error) {
    next(error)
  }
}

export const getConversationHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const conversation = await chat.getConversationMeta({
      schoolId: scope.schoolId,
      conversationId,
      kind: scope.kind,
      recipientId: scope.recipientId,
    })
    res.json({ conversation })
  } catch (error) {
    next(error)
  }
}

export const listMessagesHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const before = typeof req.query.before === "string" ? req.query.before : null
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const result = await chat.listMessages({
      schoolId: scope.schoolId,
      kind: scope.kind,
      recipientId: scope.recipientId,
      conversationId,
      before,
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const markConversationReadHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const result = await chat.markConversationRead({
      schoolId: scope.schoolId,
      tenantId: scope.tenantId,
      conversationId,
      readerKind: scope.kind,
      readerId: scope.recipientId,
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const searchTeacherChatContactsHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    if (scope.kind !== "portal_teacher" || !scope.staffId) {
      throw new ApiError(403, "FORBIDDEN", "Only class teachers can search parent contacts.")
    }
    const query = typeof req.query.q === "string" ? req.query.q : undefined
    const items = await searchTeacherEligibleContacts({
      schoolId: scope.schoolId,
      teacherAccountId: scope.recipientId,
      staffId: scope.staffId,
      query,
    })
    res.json({ items })
  } catch (error) {
    next(error)
  }
}

const openPrivateSchema = z.object({
  studentId: z.string().uuid(),
  parentAccountId: z.string().uuid(),
})

export const openPrivateConversationHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    if (scope.kind !== "portal_teacher" || !scope.staffId) {
      throw new ApiError(403, "FORBIDDEN", "Only class teachers can start private conversations.")
    }
    const body = openPrivateSchema.parse(req.body)
    const conversationId = await assertTeacherMayOpenPrivate({
      schoolId: scope.schoolId,
      tenantId: scope.tenantId,
      teacherAccountId: scope.recipientId,
      studentId: body.studentId,
      parentAccountId: body.parentAccountId,
    })
    const conversation = await chat.getConversationMeta({
      schoolId: scope.schoolId,
      conversationId,
      kind: scope.kind,
      recipientId: scope.recipientId,
    })
    res.status(200).json({ conversation })
  } catch (error) {
    next(error)
  }
}

const sendSchema = z.object({
  body: z.string().min(1).max(8000),
  idempotencyKey: z.string().min(8).max(128),
  clientMessageId: z.string().max(128).optional(),
})

export const sendMessageHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = portalChatScope(req)
    const input = sendSchema.parse(req.body)
    const conversationId = z.string().uuid().parse(req.params.conversationId)
    const result = await chat.sendMessage({
      schoolId: scope.schoolId,
      tenantId: scope.tenantId,
      conversationId,
      senderKind: scope.kind,
      senderId: scope.recipientId,
      body: input.body,
      idempotencyKey: input.idempotencyKey,
      clientMessageId: input.clientMessageId,
    })
    res.status(result.duplicate ? 200 : 201).json(result)
  } catch (error) {
    next(error)
  }
}

export const listAnnouncementsHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    if (req.schoolAdmin != null) {
      const { listSchoolManagement } = await import("../announcements/announcement-management.service")
      const items = await listSchoolManagement(req.school.id)
      res.json({ items })
      return
    }
    const scope = schoolRecipient(req)
    const { listInbox } = await import("../announcements/announcement-inbox.service")
    const result = await listInbox({
      kind: scope.kind,
      recipientId: scope.recipientId,
      schoolId: scope.schoolId,
    })
    res.json({ items: result.items, nextCursor: result.nextCursor })
  } catch (error) {
    next(error)
  }
}

export const registerPushTokenHandler: RequestHandler = async (req, res, next) => {
  try {
    if (req.baseUrl.includes("/platform")) {
      const scope = platformRecipient(req)
      const row = await pushTokens.registerPlatformPushToken(scope.recipientId, req.body)
      res.status(201).json({ token: row })
      return
    }
    const scope = schoolRecipient(req)
    const row = await pushTokens.registerSchoolPushToken({
      schoolId: scope.schoolId,
      kind: scope.kind,
      recipientId: scope.recipientId,
      body: req.body,
    })
    res.status(201).json({ token: row })
  } catch (error) {
    next(error)
  }
}

export const deactivatePushTokenHandler: RequestHandler = async (req, res, next) => {
  try {
    const token = z.object({ token: z.string().min(8) }).parse(req.body).token
    if (req.baseUrl.includes("/platform")) {
      res.status(204).end()
      return
    }
    const scope = schoolRecipient(req)
    await pushTokens.deactivateSchoolPushToken({
      kind: scope.kind,
      recipientId: scope.recipientId,
      token,
    })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}
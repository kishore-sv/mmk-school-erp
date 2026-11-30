import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { getDb } from "../../db"
import { platformPushTokens, userDevicePushTokens } from "../../db/schema"
import { ApiError } from "../platform/errors"
import type { RecipientKind } from "./recipient"

const registerSchema = z.object({
  token: z.string().min(8).max(4096),
  platform: z.enum(["ios", "android", "web"]),
  deviceLabel: z.string().max(120).optional(),
  deviceId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9._:-]+$/).optional(),
})

export async function registerSchoolPushToken(input: {
  schoolId: string
  kind: RecipientKind
  recipientId: string
  body: unknown
}) {
  if (input.kind === "platform_admin") {
    throw new ApiError(400, "VALIDATION_ERROR", "Use the platform push token endpoint.")
  }
  const parsed = registerSchema.parse(input.body)
  const db = getDb()
  const now = new Date()
  const existing = await db
    .select()
    .from(userDevicePushTokens)
    .where(eq(userDevicePushTokens.token, parsed.token))
    .limit(1)
  if (existing[0]) {
    const [row] = await db
      .update(userDevicePushTokens)
      .set({
        schoolId: input.schoolId,
        recipientKind: input.kind,
        recipientId: input.recipientId,
        platform: parsed.platform,
        deviceLabel: parsed.deviceLabel ?? null,
        deviceId: parsed.deviceId ?? existing[0].deviceId ?? null,
        active: true,
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(eq(userDevicePushTokens.id, existing[0].id))
      .returning()
    return row
  }
  const [row] = await db
    .insert(userDevicePushTokens)
    .values({
      schoolId: input.schoolId,
      recipientKind: input.kind,
      recipientId: input.recipientId,
      platform: parsed.platform,
      token: parsed.token,
      deviceLabel: parsed.deviceLabel ?? null,
      deviceId: parsed.deviceId ?? null,
      active: true,
      lastSeenAt: now,
    })
    .returning()
  return row
}

export async function deactivateSchoolPushToken(input: {
  kind: RecipientKind
  recipientId: string
  token: string
}) {
  const db = getDb()
  await db
    .update(userDevicePushTokens)
    .set({ active: false, updatedAt: new Date() })
    .where(
      and(
        eq(userDevicePushTokens.token, input.token),
        eq(userDevicePushTokens.recipientKind, input.kind),
        eq(userDevicePushTokens.recipientId, input.recipientId),
      ),
    )
}

export async function registerPlatformPushToken(platformAdminId: string, body: unknown) {
  const parsed = registerSchema.parse(body)
  const db = getDb()
  const now = new Date()
  const existing = await db
    .select()
    .from(platformPushTokens)
    .where(eq(platformPushTokens.token, parsed.token))
    .limit(1)
  if (existing[0]) {
    const [row] = await db
      .update(platformPushTokens)
      .set({
        platformAdminId,
        platform: parsed.platform,
        deviceLabel: parsed.deviceLabel ?? null,
        active: true,
        lastSeenAt: now,
        updatedAt: now,
      })
      .where(eq(platformPushTokens.id, existing[0].id))
      .returning()
    return row
  }
  const [row] = await db
    .insert(platformPushTokens)
    .values({
      platformAdminId,
      platform: parsed.platform,
      token: parsed.token,
      deviceLabel: parsed.deviceLabel ?? null,
      active: true,
      lastSeenAt: now,
    })
    .returning()
  return row
}

export async function listActiveTokensForRecipient(kind: RecipientKind, recipientId: string, schoolId?: string | null) {
  const db = getDb()
  if (kind === "platform_admin") {
    return db
      .select()
      .from(platformPushTokens)
      .where(and(eq(platformPushTokens.platformAdminId, recipientId), eq(platformPushTokens.active, true)))
  }
  const conditions = [
    eq(userDevicePushTokens.recipientKind, kind),
    eq(userDevicePushTokens.recipientId, recipientId),
    eq(userDevicePushTokens.active, true),
  ]
  if (schoolId) {
    conditions.push(eq(userDevicePushTokens.schoolId, schoolId))
  }
  return db.select().from(userDevicePushTokens).where(and(...conditions))
}
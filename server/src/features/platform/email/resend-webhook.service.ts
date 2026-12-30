import { eq } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { adminComposedEmails, emailJobs, emailWebhookEvents } from "../../../db/schema"
import { resendEventToStatus, shouldApplyEmailStatusUpdate, verifyResendWebhook, type EmailJobStatus } from "../../../email"

export class ResendWebhookError extends Error {
  readonly statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.name = "ResendWebhookError"
    this.statusCode = statusCode
  }
}

export async function processResendWebhook(input: {
  rawBody: string
  svixId: string | null
  svixTimestamp: string | null
  svixSignature: string | null
}): Promise<void> {
  let event
  try {
    event = verifyResendWebhook({
      payload: input.rawBody,
      svixId: input.svixId,
      svixTimestamp: input.svixTimestamp,
      svixSignature: input.svixSignature,
      secret: env.RESEND_WEBHOOK_SECRET,
    })
  } catch {
    throw new ResendWebhookError(401, "Invalid webhook signature.")
  }

  const eventId = input.svixId?.trim()
  if (!eventId) {
    throw new ResendWebhookError(400, "Missing Svix event id.")
  }

  const providerMessageId = typeof event.data.email_id === "string" ? event.data.email_id : null
  const nextStatus = resendEventToStatus(event.type)
  const db = getDb()

  const existingEvent = await db
    .select({ id: emailWebhookEvents.id })
    .from(emailWebhookEvents)
    .where(eq(emailWebhookEvents.eventId, eventId))
    .limit(1)
  if (existingEvent[0]) {
    return
  }

  let emailJobId: string | null = null
  let processError: string | null = null

  if (providerMessageId && nextStatus) {
    const jobs = await db
      .select({
        id: emailJobs.id,
        status: emailJobs.status,
      })
      .from(emailJobs)
      .where(eq(emailJobs.providerMessageId, providerMessageId))
      .limit(1)
    const job = jobs[0]
    if (job) {
      emailJobId = job.id
      const current = job.status as EmailJobStatus
      if (shouldApplyEmailStatusUpdate(current, nextStatus)) {
        const deliveredAt = nextStatus === "delivered" ? new Date() : null
        const bounceReason =
          nextStatus === "bounced" || nextStatus === "failed"
            ? (typeof event.data.bounce?.message === "string" ? event.data.bounce.message : "Delivery failed").slice(0, 500)
            : null
        await db
          .update(emailJobs)
          .set({
            status: nextStatus,
            deliveredAt,
            lastError: bounceReason,
            updatedAt: new Date(),
          })
          .where(eq(emailJobs.id, job.id))
        const composedStatus = nextStatus as (typeof adminComposedEmails.$inferSelect)["status"]
        await db
          .update(adminComposedEmails)
          .set({
            status: composedStatus,
            deliveredAt: deliveredAt ?? undefined,
            updatedAt: new Date(),
          })
          .where(eq(adminComposedEmails.emailJobId, job.id))
      }
    } else {
      processError = "No matching email_jobs row for provider message id."
    }
  } else if (!nextStatus) {
    processError = null
  } else {
    processError = "Webhook missing provider message id."
  }

  await db.insert(emailWebhookEvents).values({
    provider: "resend",
    eventId,
    eventType: event.type,
    providerMessageId,
    emailJobId,
    processError,
  })
}
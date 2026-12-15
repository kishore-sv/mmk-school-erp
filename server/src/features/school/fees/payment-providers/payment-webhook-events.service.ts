import { and, eq } from "drizzle-orm"

import { getDb } from "../../../../db"
import { paymentWebhookEvents } from "../../../../db/schema"

export async function recordPaymentWebhookEvent(input: {
  schoolId: string
  provider: string
  providerEventId: string
  eventType?: string | null
  internalPaymentId?: string | null
  payload: unknown
}): Promise<{ duplicate: boolean }> {
  const db = getDb()
  const [existing] = await db
    .select({ id: paymentWebhookEvents.id })
    .from(paymentWebhookEvents)
    .where(
      and(
        eq(paymentWebhookEvents.provider, input.provider),
        eq(paymentWebhookEvents.providerEventId, input.providerEventId),
      ),
    )
    .limit(1)
  if (existing) {
    return { duplicate: true }
  }
  try {
    await db.insert(paymentWebhookEvents).values({
      schoolId: input.schoolId,
      provider: input.provider,
      providerEventId: input.providerEventId,
      eventType: input.eventType ?? null,
      internalPaymentId: input.internalPaymentId ?? null,
      payload: input.payload,
    })
    return { duplicate: false }
  } catch {
    return { duplicate: true }
  }
}
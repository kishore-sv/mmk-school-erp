import { resolveFcmCredentials } from "../config/fcm-env"
import { getFcmMessaging } from "./fcm-admin"

export type PushJobPayload = {
  id: string
  pushJobId: string
  pushTokenId: string
  token: string
  platform: "ios" | "android" | "web"
  title: string
  body: string
  idempotencyKey: string
  attempt: number
  maxAttempts: number
  priority?: "critical" | "high" | "normal" | "low"
  correlationId?: string | null
  data?: Record<string, string>
}

export type PushSendResult = {
  ok: boolean
  invalidToken?: boolean
  permanentError?: boolean
  error?: string
  providerMessageId?: string
}

export type PushProvider = {
  send(job: PushJobPayload): Promise<PushSendResult>
}

export function createPushProvider(name: "console" | "fcm"): PushProvider {
  if (name === "fcm") {
    const credentials = resolveFcmCredentials(process.env)
    if (!credentials.configured) {
      const reason = credentials.configurationError ?? "FCM credentials are not configured."
      return {
        async send() {
          return { ok: false, error: reason, permanentError: true }
        },
      }
    }
    const fcm = getFcmMessaging({
      projectId: credentials.projectId,
      clientEmail: credentials.clientEmail,
      privateKey: credentials.privateKey,
    })
    return {
      async send(job) {
        if (!fcm.configured) {
          return { ok: false, error: fcm.reason, permanentError: true }
        }
        try {
          const messageId = await fcm.messaging.send({
            token: job.token,
            notification: { title: job.title, body: job.body },
            data: {
              ...(job.data ?? {}),
              notificationRecipientId: job.correlationId ?? "",
            },
            android: {
              priority: "high",
              notification: {
                channelId: "default",
              },
            },
            apns: { payload: { aps: { sound: "default" } } },
          })
          return { ok: true, providerMessageId: messageId }
        } catch (error) {
          const message = error instanceof Error ? error.message : "FCM send failed"
          const invalid =
            message.includes("registration-token-not-registered") ||
            message.includes("NotRegistered") ||
            message.includes("InvalidRegistration")
          return { ok: false, invalidToken: invalid, error: message.slice(0, 500) }
        }
      },
    }
  }
  return {
    async send(job) {
      console.log("[push:console]", {
        to: job.token.slice(0, 12) + "…",
        platform: job.platform,
        title: job.title,
      })
      return { ok: true, providerMessageId: "console" }
    },
  }
}
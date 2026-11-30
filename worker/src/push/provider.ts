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
  correlationId?: string | null
  data?: Record<string, string>
}

export type PushSendResult = {
  ok: boolean
  invalidToken?: boolean
  error?: string
}

export type PushProvider = {
  send(job: PushJobPayload): Promise<PushSendResult>
}

export function createPushProvider(name: "console" | "fcm"): PushProvider {
  if (name === "fcm") {
    return {
      async send(job) {
        const projectId = process.env.FCM_PROJECT_ID ?? ""
        if (!projectId) {
          return { ok: false, error: "FCM is not configured." }
        }
        return { ok: false, error: "FCM provider integration pending credentials wiring." }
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
      return { ok: true }
    },
  }
}
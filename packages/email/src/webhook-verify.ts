import { Resend } from "resend"

export type VerifiedResendWebhook = {
  type: string
  created_at: string
  data: {
    email_id?: string
    from?: string
    to?: string[]
    subject?: string
    bounce?: { message?: string }
    [key: string]: unknown
  }
}

export function verifyResendWebhook(input: {
  payload: string
  svixId: string | null
  svixTimestamp: string | null
  svixSignature: string | null
  secret: string
}): VerifiedResendWebhook {
  const secret = input.secret.trim()
  if (!secret) {
    throw new Error("RESEND_WEBHOOK_SECRET is not configured.")
  }
  const resend = new Resend("re_dummy_for_verify_only")
  const event = resend.webhooks.verify({
    payload: input.payload,
    headers: {
      id: input.svixId ?? "",
      timestamp: input.svixTimestamp ?? "",
      signature: input.svixSignature ?? "",
    },
    webhookSecret: secret,
  })
  return event as unknown as VerifiedResendWebhook
}
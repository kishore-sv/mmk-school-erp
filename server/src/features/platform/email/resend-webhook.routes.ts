import { Router } from "express"
import type { RequestHandler } from "express"

import { processResendWebhook, ResendWebhookError } from "./resend-webhook.service"

export const resendWebhookRouter = Router()

const receiveResendWebhook: RequestHandler = async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : ""
  if (!rawBody) {
    res.status(400).json({ error: { code: "INVALID_BODY", message: "Empty body." } })
    return
  }
  try {
    await processResendWebhook({
      rawBody,
      svixId: typeof req.header("svix-id") === "string" ? req.header("svix-id") : null,
      svixTimestamp: typeof req.header("svix-timestamp") === "string" ? req.header("svix-timestamp") : null,
      svixSignature: typeof req.header("svix-signature") === "string" ? req.header("svix-signature") : null,
    })
    res.status(200).json({ ok: true })
  } catch (error) {
    if (error instanceof ResendWebhookError) {
      res.status(error.statusCode).json({ error: { code: "WEBHOOK_REJECTED", message: error.message } })
      return
    }
    res.status(500).json({ error: { code: "WEBHOOK_FAILED", message: "Webhook processing failed." } })
  }
}

resendWebhookRouter.post("/resend", receiveResendWebhook)
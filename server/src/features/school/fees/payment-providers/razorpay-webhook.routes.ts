import { Router } from "express"

import { requireSchoolAvailable, requireSchoolHost } from "../../../../middleware/tenant-host"
import { handleRazorpayFeeWebhook } from "./razorpay-webhook.service"

export const razorpayFeeWebhookRouter = Router()

razorpayFeeWebhookRouter.post(
  "/callback",
  requireSchoolHost("school-admin"),
  requireSchoolAvailable(),
  async (req, res, next) => {
    try {
      if (!req.school) {
        res.status(404).json({ ok: false })
        return
      }
      const signature = req.header("x-razorpay-signature") ?? ""
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}))
      const result = await handleRazorpayFeeWebhook(req.school, rawBody, signature)
      res.status(200).json(result)
    } catch (error) {
      next(error)
    }
  },
)
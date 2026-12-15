import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../errors"
import * as service from "./platform-payment-gateways.service"

const updateSchema = z.object({
  enabled: z.boolean(),
})

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listPaymentGateways: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json(await service.listPlatformPaymentGateways())
  } catch (error) {
    next(error)
  }
}

export const updatePaymentGateway: RequestHandler = async (req, res, next) => {
  try {
    if (!req.platformAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const provider = String(req.params.provider ?? "")
    if (provider !== "paytm" && provider !== "razorpay") {
      throw new ApiError(400, "VALIDATION_ERROR", "Unsupported payment gateway.")
    }
    const body = updateSchema.parse(req.body)
    res.status(200).json(
      await service.updatePlatformPaymentGateway(provider, body.enabled, req.platformAdmin.id, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}
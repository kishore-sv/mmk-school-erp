import type { RequestHandler } from "express"

import { getAnalytics } from "./analytics.service"

export const show: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json(await getAnalytics())
  } catch (error) {
    next(error)
  }
}
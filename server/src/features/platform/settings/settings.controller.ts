import type { RequestHandler } from "express"

import { getPlatformSettings } from "./settings.service"

export const show: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json(await getPlatformSettings())
  } catch (error) {
    next(error)
  }
}
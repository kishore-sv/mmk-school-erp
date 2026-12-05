import type { RequestHandler } from "express"

import { getQueueMonitoring, getSystemHealth } from "./monitoring.service"

export const health: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json(await getSystemHealth())
  } catch (error) {
    next(error)
  }
}

export const queues: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json(await getQueueMonitoring())
  } catch (error) {
    next(error)
  }
}
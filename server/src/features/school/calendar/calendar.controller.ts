import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  calendarDefaultOverrideSchema,
  calendarEntryCreateSchema,
  calendarEntryUpdateSchema,
  calendarMonthQuerySchema,
  calendarSettingsSchema,
} from "./calendar.schemas"
import * as calendar from "./calendar.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const getCalendarSettings: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ settings: await calendar.getCalendarSettings(req.school) })
  } catch (error) {
    next(error)
  }
}

export const patchCalendarSettings: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = calendarSettingsSchema.parse(req.body)
    res.status(200).json({
      settings: await calendar.updateCalendarSettings(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const getCalendarMonth: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = calendarMonthQuerySchema.parse(req.query)
    res.status(200).json(await calendar.listCalendarMonth(req.school, query.year, query.month))
  } catch (error) {
    next(error)
  }
}

export const createCalendarEntry: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = calendarEntryCreateSchema.parse(req.body)
    res.status(201).json({
      entry: await calendar.createCalendarEntry(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateCalendarEntry: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = calendarEntryUpdateSchema.parse(req.body)
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The entry id is required.")
    }
    res.status(200).json({
      entry: await calendar.updateCalendarEntry(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const deleteCalendarEntry: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The entry id is required.")
    }
    const confirmRestore = [req.query.confirmRestore].flat()[0] === "true"
    await calendar.deleteCalendarEntry(req.school, req.schoolAdmin.id, id, meta(req), { confirmRestore })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const upsertDefaultOverride: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = calendarDefaultOverrideSchema.parse(req.body)
    res.status(200).json({
      override: await calendar.upsertDefaultOverride(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}
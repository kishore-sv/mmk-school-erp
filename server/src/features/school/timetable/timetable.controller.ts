import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as bell from "./timetable.bell"
import * as ops from "./timetable.operations"
import {
  archiveEntrySchema,
  bellApplySchema,
  bellPreviewSchema,
  effectiveQuerySchema,
  entryUpdateSchema,
  entryWriteSchema,
  moveSchema,
  periodCreateSchema,
  periodDateSuspensionSchema,
  periodReorderSchema,
  periodRestoreDateSchema,
  periodUpdateSchema,
  restoreEntrySchema,
  roomCreateSchema,
  roomUpdateSchema,
  suspendEntrySchema,
  timetableOptionsQuerySchema,
  holidayImpactQuerySchema,
} from "./timetable.schemas"
import { holidayTimetableImpact } from "./holiday-impact"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function requireActor(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { school: req.school, actorId: req.schoolAdmin.id }
}

function idParam(req: Parameters<RequestHandler>[0]) {
  const id = [req.params.id].flat()[0]
  if (!id) {
    throw new ApiError(400, "VALIDATION_ERROR", "The record id is required.")
  }
  return id
}

export const options: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = timetableOptionsQuerySchema.parse(req.query)
    res.status(200).json(await bell.timetableOptions(req.school, query.academicYearId))
  } catch (error) {
    next(error)
  }
}

export const holidayImpact: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = holidayImpactQuerySchema.parse(req.query)
    const { eachDate } = await import("../../../lib/school-dates")
    res.status(200).json(await holidayTimetableImpact(req.school.id, eachDate(query.from, query.to)))
  } catch (error) {
    next(error)
  }
}

export const effective: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = effectiveQuerySchema.parse(req.query)
    res.status(200).json(await ops.effectiveTimetable(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const previewBellSchedule: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await bell.previewBell(school, bellPreviewSchema.parse(req.body)))
  } catch (error) {
    next(error)
  }
}

export const applyBellSchedule: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json(await bell.applyBell(school, actorId, bellApplySchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const periods: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const academicYearId = [req.query.academicYearId].flat()[0]
    if (!academicYearId || typeof academicYearId !== "string") {
      throw new ApiError(400, "VALIDATION_ERROR", "Choose an academic year.")
    }
    res.status(200).json({ periods: await ops.listPeriods(req.school, academicYearId) })
  } catch (error) {
    next(error)
  }
}

export const createPeriod: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(201).json({ period: await ops.createPeriod(school, actorId, periodCreateSchema.parse(req.body), meta(req)) })
  } catch (error) {
    next(error)
  }
}

export const updatePeriod: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json(await ops.updatePeriod(school, actorId, idParam(req), periodUpdateSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const reorderPeriods: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = periodReorderSchema.parse(req.body)
    res.status(200).json({ periods: await ops.reorderPeriods(school, actorId, body.academicYearId, body.periodIds, meta(req)) })
  } catch (error) {
    next(error)
  }
}

export const archivePeriod: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    await ops.archivePeriod(school, actorId, idParam(req), meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const suspendPeriod: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    await ops.setPeriodStatus(school, actorId, idParam(req), "suspended", meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const restorePeriod: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    await ops.setPeriodStatus(school, actorId, idParam(req), "active", meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const suspendPeriodDate: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = periodDateSuspensionSchema.parse(req.body)
    res.status(200).json(
      await ops.suspendClasses(
        school,
        actorId,
        { ...body, fromPeriodId: idParam(req) },
        meta(req),
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const restorePeriodDate: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    await ops.restorePeriodDate(school, actorId, idParam(req), periodRestoreDateSchema.parse(req.body), meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const rooms: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ rooms: await ops.listRooms(req.school) })
  } catch (error) {
    next(error)
  }
}

export const createRoom: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const row = await ops.createRoom(school, actorId, roomCreateSchema.parse(req.body), meta(req))
    res.status(201).json({
      room: { id: row.id, name: row.name, code: row.code, capacity: row.capacity, roomType: row.roomType, status: row.status },
    })
  } catch (error) {
    next(error)
  }
}

export const updateRoom: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const row = await ops.updateRoom(school, actorId, idParam(req), roomUpdateSchema.parse(req.body), meta(req))
    res.status(200).json({
      room: { id: row.id, name: row.name, code: row.code, capacity: row.capacity, roomType: row.roomType, status: row.status },
    })
  } catch (error) {
    next(error)
  }
}

export const archiveRoom: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    await ops.archiveRoom(school, actorId, idParam(req), meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const createEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(201).json({ entry: await ops.createEntry(school, actorId, entryWriteSchema.parse(req.body), meta(req)) })
  } catch (error) {
    next(error)
  }
}

export const updateEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json({ entry: await ops.updateEntry(school, actorId, idParam(req), entryUpdateSchema.parse(req.body), meta(req)) })
  } catch (error) {
    next(error)
  }
}

export const archiveEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = archiveEntrySchema.parse(req.body)
    await ops.archiveEntry(school, actorId, idParam(req), body.revision, meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const moveEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json(await ops.moveEntry(school, actorId, idParam(req), moveSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const suspendEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = suspendEntrySchema.parse(req.body)
    res.status(200).json(await ops.suspendClasses(school, actorId, { ...body, entryId: idParam(req) }, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const restoreEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    await ops.restoreEntry(school, actorId, idParam(req), restoreEntrySchema.parse(req.body), meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const history: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ events: await ops.entryHistory(req.school, idParam(req)) })
  } catch (error) {
    next(error)
  }
}

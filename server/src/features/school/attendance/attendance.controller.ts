import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  attendanceDayContextQuerySchema,
  saveStudentRegisterSchema,
  saveTeacherRegisterSchema,
  studentRegisterQuerySchema,
  submitRegisterSchema,
  teacherRegisterQuerySchema,
} from "./attendance.schemas"
import * as attendance from "./attendance.service"
import {
  studentAttendanceExportRequestSchema,
  teacherAttendanceExportRequestSchema,
} from "./attendance-export.schemas"
import * as attendanceExport from "./attendance-export.service"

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

export const dayContext: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = attendanceDayContextQuerySchema.parse(req.query)
    res.status(200).json({ context: await attendance.getDayContext(req.school, query.academicYearId, query.date) })
  } catch (error) {
    next(error)
  }
}

export const getStudentRegister: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const query = studentRegisterQuerySchema.parse(req.query)
    res.status(200).json(
      await attendance.getStudentRegister(school, actorId, query.academicYearId, query.sectionId, query.date),
    )
  } catch (error) {
    next(error)
  }
}

export const saveStudentRegister: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = saveStudentRegisterSchema.parse(req.body)
    res.status(200).json(await attendance.saveStudentRegister(school, actorId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const submitStudentRegister: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = submitRegisterSchema.parse(req.body)
    if (!body.sectionId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The section is required.")
    }
    res.status(200).json(
      await attendance.submitStudentRegister(school, actorId, body.academicYearId, body.sectionId, body.date, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const getTeacherRegister: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const query = teacherRegisterQuerySchema.parse(req.query)
    res.status(200).json(await attendance.getTeacherRegister(school, actorId, query.academicYearId, query.date))
  } catch (error) {
    next(error)
  }
}

export const saveTeacherRegister: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = saveTeacherRegisterSchema.parse(req.body)
    res.status(200).json(await attendance.saveTeacherRegister(school, actorId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const submitTeacherRegister: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = submitRegisterSchema.parse(req.body)
    res.status(200).json(await attendance.submitTeacherRegister(school, actorId, body.academicYearId, body.date, meta(req)))
  } catch (error) {
    next(error)
  }
}

function sendExportFile(res: Parameters<RequestHandler>[1], buffer: Buffer, filename: string, contentType: string) {
  res.setHeader("Content-Type", contentType)
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
  res.status(200).send(buffer)
}

export const previewStudentAttendanceExport: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const body = studentAttendanceExportRequestSchema.parse(req.body)
    res.status(200).json(await attendanceExport.previewStudentAttendanceExport(school, body))
  } catch (error) {
    next(error)
  }
}

export const previewTeacherAttendanceExport: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const body = teacherAttendanceExportRequestSchema.parse(req.body)
    res.status(200).json(await attendanceExport.previewTeacherAttendanceExport(school, body))
  } catch (error) {
    next(error)
  }
}

export const downloadStudentAttendanceExport: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = studentAttendanceExportRequestSchema.parse(req.body)
    const file = await attendanceExport.exportStudentAttendance(school, actorId, body, meta(req))
    sendExportFile(res, file.buffer, file.filename, file.contentType)
  } catch (error) {
    next(error)
  }
}

export const downloadTeacherAttendanceExport: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = teacherAttendanceExportRequestSchema.parse(req.body)
    const file = await attendanceExport.exportTeacherAttendance(school, actorId, body, meta(req))
    sendExportFile(res, file.buffer, file.filename, file.contentType)
  } catch (error) {
    next(error)
  }
}
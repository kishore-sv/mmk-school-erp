import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { analyticsQuerySchema } from "./analytics.schemas"
import * as analytics from "./analytics.service"

function requireAdmin(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  if (!req.schoolAdminPermissions) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this resource.")
  }
  return {
    school: req.school,
    permissions: req.schoolAdminPermissions,
  }
}

function parseQuery(req: Parameters<RequestHandler>[0]) {
  return analyticsQuerySchema.parse(req.query)
}

export const overview: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    res.status(200).json(await analytics.getAnalyticsOverview(school, permissions, parseQuery(req)))
  } catch (error) {
    next(error)
  }
}

export const students: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    res.status(200).json(await analytics.getAnalyticsStudents(school, permissions, parseQuery(req)))
  } catch (error) {
    next(error)
  }
}

export const attendance: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    res.status(200).json(await analytics.getAnalyticsAttendance(school, permissions, parseQuery(req)))
  } catch (error) {
    next(error)
  }
}

export const teachers: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    res.status(200).json(await analytics.getAnalyticsTeachers(school, permissions, parseQuery(req)))
  } catch (error) {
    next(error)
  }
}

export const admissions: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    res.status(200).json(await analytics.getAnalyticsAdmissions(school, permissions, parseQuery(req)))
  } catch (error) {
    next(error)
  }
}

export const examinations: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    res.status(200).json(await analytics.getAnalyticsExaminations(school, permissions, parseQuery(req)))
  } catch (error) {
    next(error)
  }
}
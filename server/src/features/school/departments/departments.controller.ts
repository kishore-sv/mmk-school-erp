import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { departmentCreateSchema, departmentUpdateSchema } from "./departments.schemas"
import * as departments from "./departments.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listDepartments: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json(await departments.listDepartments(req.school))
  } catch (error) {
    next(error)
  }
}

export const createDepartment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = departmentCreateSchema.parse(req.body)
    res.status(201).json(await departments.createDepartment(req.school, req.schoolAdmin.id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateDepartment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The department id is required.")
    }
    const body = departmentUpdateSchema.parse(req.body)
    res.status(200).json(await departments.updateDepartment(req.school, req.schoolAdmin.id, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const archiveDepartment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The department id is required.")
    }
    res.status(200).json(await departments.archiveDepartment(req.school, req.schoolAdmin.id, id, meta(req)))
  } catch (error) {
    next(error)
  }
}
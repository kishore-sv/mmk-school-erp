import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  adminListQuerySchema,
  createAdminSchema,
  createRoleSchema,
  resetAdminPasswordSchema,
  roleListQuerySchema,
  updateAdminSchema,
  updateRoleSchema,
} from "./admins.schemas"
import { sendAdminCreationOtp } from "./admin-creation-otp"
import * as admins from "./admins.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? req.socket.remoteAddress ?? "unknown",
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function schoolOf(req: Parameters<RequestHandler>[0]) {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  return req.school
}

function actorOf(req: Parameters<RequestHandler>[0]) {
  if (!req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.schoolAdmin.id
}

function paramId(value: string | string[] | undefined, label: string): string {
  const id = Array.isArray(value) ? value[0] : value
  if (!id) {
    throw new ApiError(400, "VALIDATION_ERROR", `The ${label} is required.`)
  }
  return id
}

export const permissionCatalog: RequestHandler = (_req, res) => {
  res.status(200).json(admins.permissionCatalog())
}

export const listAdmins: RequestHandler = async (req, res, next) => {
  try {
    const query = adminListQuerySchema.parse(req.query)
    res.status(200).json(await admins.listAdmins(schoolOf(req), query))
  } catch (error) {
    next(error)
  }
}

export const getAdmin: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await admins.getAdmin(schoolOf(req), paramId(req.params.id, "administrator id")))
  } catch (error) {
    next(error)
  }
}

export const requestAdminCreationOtp: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await sendAdminCreationOtp(schoolOf(req), actorOf(req), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const createAdmin: RequestHandler = async (req, res, next) => {
  try {
    const body = createAdminSchema.parse(req.body)
    res.status(201).json(await admins.createAdmin(schoolOf(req), actorOf(req), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateAdmin: RequestHandler = async (req, res, next) => {
  try {
    const body = updateAdminSchema.parse(req.body)
    res.status(200).json(await admins.updateAdmin(schoolOf(req), actorOf(req), paramId(req.params.id, "administrator id"), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const resetAdminPassword: RequestHandler = async (req, res, next) => {
  try {
    const body = resetAdminPasswordSchema.parse(req.body ?? {})
    res.status(200).json(await admins.resetAdminPassword(schoolOf(req), actorOf(req), paramId(req.params.id, "administrator id"), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const listRoles: RequestHandler = async (req, res, next) => {
  try {
    const query = roleListQuerySchema.parse(req.query)
    res.status(200).json(await admins.listRoles(schoolOf(req), query))
  } catch (error) {
    next(error)
  }
}

export const getRole: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await admins.getRole(schoolOf(req), paramId(req.params.id, "role id")))
  } catch (error) {
    next(error)
  }
}

export const createRole: RequestHandler = async (req, res, next) => {
  try {
    const body = createRoleSchema.parse(req.body)
    res.status(201).json(await admins.createRole(schoolOf(req), actorOf(req), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateRole: RequestHandler = async (req, res, next) => {
  try {
    const body = updateRoleSchema.parse(req.body)
    res.status(200).json(await admins.updateRole(schoolOf(req), actorOf(req), paramId(req.params.id, "role id"), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const duplicateRole: RequestHandler = async (req, res, next) => {
  try {
    res.status(201).json(await admins.duplicateRole(schoolOf(req), actorOf(req), paramId(req.params.id, "role id"), meta(req)))
  } catch (error) {
    next(error)
  }
}
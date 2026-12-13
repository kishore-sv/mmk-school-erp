import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  addCustomDomain,
  getPortalBuilderState,
  patchPortalBuilderDraft,
  publishPortalBuilder,
  removeCustomDomain,
  setPrimaryDomain,
  upsertAdmissionCycle,
  verifyCustomDomain,
} from "./admission-portal-builder.service"
import { admissionCycleBodySchema, customDomainBodySchema, patchDraftSchema } from "./admission-portal-builder.schemas"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function requireAdmin(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { school: req.school, adminId: req.schoolAdmin.id }
}

export const getState: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await getPortalBuilderState(school))
  } catch (error) {
    next(error)
  }
}

export const patchDraft: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const body = patchDraftSchema.parse(req.body ?? {})
    res.status(200).json(await patchPortalBuilderDraft(school, body))
  } catch (error) {
    next(error)
  }
}

export const publish: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    res.status(200).json(await publishPortalBuilder(school, adminId, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const upsertCycle: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const body = admissionCycleBodySchema.parse(req.body ?? {})
    res.status(200).json(await upsertAdmissionCycle(school, body))
  } catch (error) {
    next(error)
  }
}

export const createDomain: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const body = customDomainBodySchema.parse(req.body ?? {})
    res.status(201).json(await addCustomDomain(school, body))
  } catch (error) {
    next(error)
  }
}

export const verifyDomain: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await verifyCustomDomain(school, id))
  } catch (error) {
    next(error)
  }
}

export const makeDomainPrimary: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await setPrimaryDomain(school, id))
  } catch (error) {
    next(error)
  }
}

export const deleteDomain: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await removeCustomDomain(school, id))
  } catch (error) {
    next(error)
  }
}
import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../../platform/errors"
import * as drafts from "./teacher-drafts.service"
import * as photos from "./teacher-photos.service"
import {
  teacherCreateSchema,
  teacherDirectoryQuerySchema,
  teacherDraftSaveSchema,
  teacherUpdateSchema,
} from "./teachers.schemas"
import * as teachers from "./teachers.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listTeachers: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = teacherDirectoryQuerySchema.parse(req.query)
    res.status(200).json(await teachers.listTeachers(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getTeacher: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The teacher id is required.")
    }
    res.status(200).json(await teachers.getTeacherDetail(req.school, id, true))
  } catch (error) {
    next(error)
  }
}

export const createTeacher: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = teacherCreateSchema.parse(req.body)
    res.status(201).json(await teachers.createTeacher(req.school, req.schoolAdmin.id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateTeacher: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The teacher id is required.")
    }
    const body = teacherUpdateSchema.parse(req.body)
    res.status(200).json(await teachers.updateTeacher(req.school, req.schoolAdmin.id, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const archiveTeacher: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The teacher id is required.")
    }
    res.status(200).json(await teachers.archiveTeacher(req.school, req.schoolAdmin.id, id, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const getDraft: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json({ draft: await drafts.getOrCreateDraft(req.school, req.schoolAdmin.id) })
  } catch (error) {
    next(error)
  }
}

export const saveDraft: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The draft id is required.")
    }
    const body = teacherDraftSaveSchema.parse(req.body)
    res.status(200).json({ draft: await drafts.saveDraft(req.school, req.schoolAdmin.id, id, body.payload) })
  } catch (error) {
    next(error)
  }
}

export const discardDraft: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The draft id is required.")
    }
    await drafts.discardDraft(req.school, req.schoolAdmin.id, id)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const initiatePhoto: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = photos.teacherPhotoIntentSchema.parse(req.body)
    res.status(201).json(
      await photos.initiateTeacherPhotoUpload(req.school.id, req.schoolAdmin.id, body),
    )
  } catch (error) {
    next(error)
  }
}

const partsSchema = z.object({
  parts: z.array(z.object({ partNumber: z.number().int().positive(), eTag: z.string().min(1) })).optional(),
})

const partSchema = z.object({ partNumber: z.number().int().positive() })

export const photoPart: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const uploadId = [req.params.uploadId].flat()[0]
    if (!uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The upload id is required.")
    }
    const body = partSchema.parse(req.body)
    res.status(200).json(await photos.teacherPhotoPartUrl(req.school.id, uploadId, body.partNumber))
  } catch (error) {
    next(error)
  }
}

export const completePhoto: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const uploadId = [req.params.uploadId].flat()[0]
    if (!uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The upload id is required.")
    }
    const body = partsSchema.parse(req.body ?? {})
    res.status(200).json(
      await photos.completeTeacherPhotoUpload(
        req.school.id,
        uploadId,
        req.schoolAdmin.id,
        body.parts,
        meta(req),
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const abortPhoto: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const uploadId = [req.params.uploadId].flat()[0]
    if (!uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The upload id is required.")
    }
    await photos.abortTeacherPhotoUpload(req.school.id, uploadId)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

const accountStatusSchema = z.object({ status: z.enum(["active", "disabled"]) })

export const provisionAccount: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The teacher id is required.")
    }
    res.status(201).json(
      await teachers.provisionPortalAccount(req.school, req.schoolAdmin.id, id, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const patchAccountStatus: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The teacher id is required.")
    }
    const body = accountStatusSchema.parse(req.body)
    res.status(200).json(
      await teachers.setPortalAccountStatus(req.school, req.schoolAdmin.id, id, body.status, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const resetAccount: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The teacher id is required.")
    }
    res.status(200).json(
      await teachers.resetPortalCredentials(req.school, req.schoolAdmin.id, id, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}
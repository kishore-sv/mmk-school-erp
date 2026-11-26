import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../../platform/errors"
import * as drafts from "./parent-drafts.service"
import * as photos from "./parent-photos.service"
import {
  parentCreateSchema,
  parentDirectoryQuerySchema,
  parentDraftSaveSchema,
  parentLinkUpdateSchema,
  parentStudentSearchQuerySchema,
  parentUpdateSchema,
} from "./parents.schemas"
import * as parents from "./parents.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listParents: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = parentDirectoryQuerySchema.parse(req.query)
    res.status(200).json(await parents.listParents(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const searchStudents: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = parentStudentSearchQuerySchema.parse(req.query)
    res.status(200).json(await parents.searchStudentsForParentLink(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getParent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id is required.")
    }
    res.status(200).json(await parents.getParentDetail(req.school, id))
  } catch (error) {
    next(error)
  }
}

export const createParent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = parentCreateSchema.parse(req.body)
    res.status(201).json(await parents.createParent(req.school, req.schoolAdmin.id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateParent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id is required.")
    }
    const body = parentUpdateSchema.parse(req.body)
    res.status(200).json(await parents.updateParent(req.school, req.schoolAdmin.id, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const archiveParent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id is required.")
    }
    res.status(200).json(await parents.archiveParent(req.school, req.schoolAdmin.id, id, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateStudentLink: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    const relationshipId = [req.params.relationshipId].flat()[0]
    if (!id || !relationshipId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id and relationship id are required.")
    }
    const body = parentLinkUpdateSchema.parse(req.body)
    res.status(200).json(
      await parents.updateStudentLink(req.school, req.schoolAdmin.id, id, relationshipId, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const unlinkStudent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    const relationshipId = [req.params.relationshipId].flat()[0]
    if (!id || !relationshipId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id and relationship id are required.")
    }
    res.status(200).json(
      await parents.unlinkStudent(req.school, req.schoolAdmin.id, id, relationshipId, meta(req)),
    )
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
    const body = parentDraftSaveSchema.parse(req.body)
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
    const body = photos.parentPhotoIntentSchema.parse(req.body)
    res.status(201).json(
      await photos.initiateParentPhotoUpload(req.school.id, req.schoolAdmin.id, body),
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
    res.status(200).json(await photos.parentPhotoPartUrl(req.school.id, uploadId, body.partNumber))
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
      await photos.completeParentPhotoUpload(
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
    await photos.abortParentPhotoUpload(req.school.id, uploadId)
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
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id is required.")
    }
    res.status(201).json(
      await parents.provisionPortalAccount(req.school, req.schoolAdmin.id, id, meta(req)),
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
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id is required.")
    }
    const body = accountStatusSchema.parse(req.body)
    res.status(200).json(
      await parents.setPortalAccountStatus(req.school, req.schoolAdmin.id, id, body.status, meta(req)),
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
      throw new ApiError(400, "VALIDATION_ERROR", "The parent id is required.")
    }
    res.status(200).json(
      await parents.resetPortalCredentials(req.school, req.schoolAdmin.id, id, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}
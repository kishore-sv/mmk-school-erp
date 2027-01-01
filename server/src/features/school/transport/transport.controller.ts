import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../../platform/errors"
import {
  routeCreateSchema,
  routeListQuerySchema,
  routeUpdateSchema,
  suggestRouteCodeQuerySchema,
  vehicleCreateSchema,
  vehicleListQuerySchema,
  vehicleUpdateSchema,
  trackingTripListQuerySchema,
  tripResolveSchema,
} from "./transport.schemas"
import * as trips from "./transport-trips.service"
import * as assignments from "./student-transport-assignments.service"
import {
  studentTransportAssignSchema,
  studentTransportBulkRemoveSchema,
  studentTransportConflictCheckSchema,
  studentTransportListQuerySchema,
  studentTransportRouteOptionsQuerySchema,
  studentTransportSummaryQuerySchema,
  studentTransportUpdateSchema,
} from "./student-transport-assignments.schemas"
import * as driverPhotos from "./transport-driver-photos.service"
import * as routes from "./transport-routes.service"
import * as vehicles from "./transport-vehicles.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function idParam(req: Parameters<RequestHandler>[0]) {
  return [req.params.id].flat()[0]
}

function uploadIdParam(req: Parameters<RequestHandler>[0]) {
  return [req.params.uploadId].flat()[0]
}

export const listVehicles: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = vehicleListQuerySchema.parse(req.query)
    res.status(200).json(await vehicles.listVehicles(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getVehicle: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The vehicle id is required.")
    }
    res.status(200).json(await vehicles.getVehicle(req.school, id))
  } catch (error) {
    next(error)
  }
}

export const createVehicle: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = vehicleCreateSchema.parse(req.body)
    res.status(201).json(await vehicles.createVehicle(req.school, req.schoolAdmin.id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateVehicle: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The vehicle id is required.")
    }
    const body = vehicleUpdateSchema.parse(req.body)
    res.status(200).json(await vehicles.updateVehicle(req.school, req.schoolAdmin.id, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const archiveVehicle: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The vehicle id is required.")
    }
    res.status(200).json(await vehicles.archiveVehicle(req.school, req.schoolAdmin.id, id, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const listRoutes: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = routeListQuerySchema.parse(req.query)
    res.status(200).json(await routes.listRoutes(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getRoute: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The route id is required.")
    }
    res.status(200).json(await routes.getRoute(req.school, id))
  } catch (error) {
    next(error)
  }
}

export const suggestRouteCode: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = suggestRouteCodeQuerySchema.parse(req.query)
    res.status(200).json(await routes.suggestRouteCodeForSchool(req.school, query.routeName))
  } catch (error) {
    next(error)
  }
}

export const createRoute: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = routeCreateSchema.parse(req.body)
    res.status(201).json(await routes.createRoute(req.school, req.schoolAdmin.id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateRoute: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The route id is required.")
    }
    const body = routeUpdateSchema.parse(req.body)
    res.status(200).json(await routes.updateRoute(req.school, req.schoolAdmin.id, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const listStudentTransportAssignments: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = studentTransportListQuerySchema.parse(req.query)
    res.status(200).json(await assignments.listGradeWiseStudents(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const studentTransportSummary: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = studentTransportSummaryQuerySchema.parse(req.query)
    res.status(200).json(await assignments.gradeWiseSummary(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const studentTransportRouteOptions: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = studentTransportRouteOptionsQuerySchema.parse(req.query)
    res.status(200).json(await assignments.routeOptionsForAssignment(req.school, query.routeId))
  } catch (error) {
    next(error)
  }
}

export const checkStudentTransportConflicts: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = studentTransportConflictCheckSchema.parse(req.body)
    res.status(200).json(
      await assignments.checkAssignmentConflicts(req.school, body.academicYearId, body.studentEnrollmentIds),
    )
  } catch (error) {
    next(error)
  }
}

export const assignStudentTransport: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = studentTransportAssignSchema.parse(req.body)
    res
      .status(201)
      .json(await assignments.assignTransport(req.school, req.schoolAdmin.id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateStudentTransportAssignment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The assignment id is required.")
    }
    const body = studentTransportUpdateSchema.parse(req.body)
    res
      .status(200)
      .json(await assignments.updateAssignment(req.school, req.schoolAdmin.id, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const removeStudentTransportAssignment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The assignment id is required.")
    }
    res
      .status(200)
      .json(await assignments.removeAssignment(req.school, req.schoolAdmin.id, id, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const bulkRemoveStudentTransportAssignments: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = studentTransportBulkRemoveSchema.parse(req.body)
    res
      .status(200)
      .json(await assignments.bulkRemoveAssignments(req.school, req.schoolAdmin.id, body.assignmentIds, meta(req)))
  } catch (error) {
    next(error)
  }
}

const driverPhotoPartsSchema = z.object({
  parts: z.array(z.object({ partNumber: z.number().int().positive(), eTag: z.string().min(1) })).optional(),
})

const driverPhotoPartSchema = z.object({ partNumber: z.number().int().positive() })

export const initiateDriverPhoto: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = driverPhotos.transportDriverPhotoIntentSchema.parse(req.body)
    res.status(201).json(
      await driverPhotos.initiateTransportDriverPhotoUpload(req.school.id, req.schoolAdmin.id, body),
    )
  } catch (error) {
    next(error)
  }
}

export const driverPhotoPart: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const uploadId = uploadIdParam(req)
    if (!uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The upload id is required.")
    }
    const body = driverPhotoPartSchema.parse(req.body)
    res.status(200).json(await driverPhotos.transportDriverPhotoPartUrl(req.school.id, uploadId, body.partNumber))
  } catch (error) {
    next(error)
  }
}

export const completeDriverPhoto: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const uploadId = uploadIdParam(req)
    if (!uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The upload id is required.")
    }
    const body = driverPhotoPartsSchema.parse(req.body ?? {})
    res.status(200).json(
      await driverPhotos.completeTransportDriverPhotoUpload(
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

export const abortDriverPhoto: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const uploadId = uploadIdParam(req)
    if (!uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The upload id is required.")
    }
    await driverPhotos.abortTransportDriverPhotoUpload(req.school.id, uploadId)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const listTrackingTrips: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = trackingTripListQuerySchema.parse(req.query)
    res.status(200).json(await trips.listTrackingTrips(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getTrackingTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The trip id is required.")
    }
    res.status(200).json(await trips.getTrackingTripDetail(req.school, id))
  } catch (error) {
    next(error)
  }
}

export const resolveTrackingTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The trip id is required.")
    }
    const body = tripResolveSchema.parse(req.body)
    res.status(200).json(await trips.resolveInterruptedTrip(req.school, req.schoolAdmin.id, id, body))
  } catch (error) {
    next(error)
  }
}

export const archiveRoute: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = idParam(req)
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The route id is required.")
    }
    res.status(200).json(await routes.archiveRoute(req.school, req.schoolAdmin.id, id, meta(req)))
  } catch (error) {
    next(error)
  }
}
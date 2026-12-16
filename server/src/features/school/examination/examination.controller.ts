import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as hallTickets from "./hall-tickets.service"
import * as instances from "./instances.service"
import * as marks from "./marks.service"
import * as publications from "./publications.service"
import * as reportCards from "./report-cards.service"
import * as structures from "./structures.service"
import * as timetable from "./timetable.service"
import {
  adminMarksCorrectionSchema,
  examinationCreateSchema,
  examinationDocumentPdfSettingsSchema,
  examinationIdQuerySchema,
  examinationListQuerySchema,
  examinationSubjectScheduleSchema,
  examinationUpdateSchema,
  hallTicketPreviewQuerySchema,
  hallTicketGenerateSchema,
  timetableDraftSaveSchema,
  marksDraftSaveSchema,
  marksSubmissionActionSchema,
  marksWindowSchema,
  publicationPreviewQuerySchema,
  reportCardQuerySchema,
  reportCardSettingsSchema,
  structureCopySchema,
  structureEntryCreateSchema,
  structureEntrySubjectUpsertSchema,
  structureEntryUpdateSchema,
  structureScopeQuerySchema,
} from "./examination.schemas"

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

function paramId(req: Parameters<RequestHandler>[0], name: string): string {
  const value = [req.params[name]].flat()[0]
  if (!value) {
    throw new ApiError(400, "VALIDATION_ERROR", "The resource id is required.")
  }
  return value
}

export const listStructureEntries: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = structureScopeQuerySchema.parse(req.query)
    res.status(200).json(await structures.listStructureEntries(school, query.academicYearId, query.gradeId, query.sectionId))
  } catch (error) {
    next(error)
  }
}

export const getStructureEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await structures.getStructureEntryDetail(school, paramId(req, "entryId")))
  } catch (error) {
    next(error)
  }
}

export const createStructureEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = structureEntryCreateSchema.parse(req.body)
    res.status(201).json(await structures.createStructureEntry(school, actorId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateStructureEntry: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = structureEntryUpdateSchema.parse(req.body)
    res.status(200).json(await structures.updateStructureEntry(school, actorId, paramId(req, "entryId"), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const upsertStructureSubjects: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = structureEntrySubjectUpsertSchema.parse(req.body)
    res.status(200).json(
      await structures.upsertStructureEntrySubjects(school, actorId, paramId(req, "entryId"), body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const copyStructure: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = structureCopySchema.parse(req.body)
    res.status(200).json(await structures.copyExamStructure(school, actorId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const listExaminations: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = examinationListQuerySchema.parse(req.query)
    res.status(200).json(await instances.listExaminations(school, query))
  } catch (error) {
    next(error)
  }
}

export const getExamination: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await instances.getExaminationDetail(school, paramId(req, "examinationId")))
  } catch (error) {
    next(error)
  }
}

export const createExamination: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = examinationCreateSchema.parse(req.body)
    res.status(201).json(await instances.createExamination(school, actorId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateExamination: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = examinationUpdateSchema.parse(req.body)
    res.status(200).json(
      await instances.updateExamination(school, actorId, paramId(req, "examinationId"), body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const updateExaminationSchedule: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = examinationSubjectScheduleSchema.parse(req.body)
    res.status(200).json(
      await instances.updateExaminationSchedule(school, actorId, paramId(req, "examinationId"), body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const updateMarksWindow: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = marksWindowSchema.parse(req.body)
    res.status(200).json(
      await instances.updateMarksEntryWindow(school, actorId, paramId(req, "examinationId"), body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const listMarksProgress: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await marks.listMarksProgress(school, paramId(req, "examinationId")))
  } catch (error) {
    next(error)
  }
}

export const getMarksSubmission: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await marks.getMarksSubmissionDetail(school, paramId(req, "submissionId")))
  } catch (error) {
    next(error)
  }
}

export const saveMarksDraft: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = marksDraftSaveSchema.parse(req.body)
    res.status(200).json(await marks.saveMarksDraft(school, actorId, paramId(req, "submissionId"), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const submitMarks: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    marksSubmissionActionSchema.parse(req.body ?? {})
    res.status(200).json(await marks.submitMarks(school, actorId, paramId(req, "submissionId"), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const approveMarks: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json(await marks.approveMarksSubmission(school, actorId, paramId(req, "submissionId"), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const returnMarks: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = marksSubmissionActionSchema.parse(req.body)
    if (!body.reason) {
      throw new ApiError(400, "VALIDATION_ERROR", "A correction reason is required.")
    }
    res.status(200).json(
      await marks.returnMarksForCorrection(school, actorId, paramId(req, "submissionId"), body.reason, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const adminCorrectMark: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = adminMarksCorrectionSchema.parse(req.body)
    res.status(200).json(await marks.adminCorrectMark(school, actorId, paramId(req, "submissionId"), body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const publicationPreviewHandler: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = publicationPreviewQuerySchema.parse(req.query)
    res.status(200).json(await publications.publicationPreview(school, query.examinationId))
  } catch (error) {
    next(error)
  }
}

export const publishExamination: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json(
      await publications.publishExaminationResults(school, actorId, paramId(req, "examinationId"), meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const listPublished: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(
      await publications.listPublishedExaminations(school, {
        academicYearId: typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
        gradeId: typeof req.query.gradeId === "string" ? req.query.gradeId : undefined,
        sectionId: typeof req.query.sectionId === "string" ? req.query.sectionId : undefined,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export const getReportCardSettings: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json({ settings: await reportCards.getReportCardSettings(school) })
  } catch (error) {
    next(error)
  }
}

export const updateReportCardSettings: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = reportCardSettingsSchema.parse(req.body)
    res.status(200).json({ settings: await reportCards.updateReportCardSettings(school, actorId, body, meta(req)) })
  } catch (error) {
    next(error)
  }
}

export const getStudentReportCard: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = reportCardQuerySchema.parse(req.query)
    if (!query.studentEnrollmentId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Choose a student to preview the report card.")
    }
    res.status(200).json(
      await reportCards.getStudentReportCard(school, query.examinationId, query.studentEnrollmentId),
    )
  } catch (error) {
    next(error)
  }
}

export const listClassResults: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = reportCardQuerySchema.parse(req.query)
    res.status(200).json(await reportCards.listClassResults(school, query.examinationId, query))
  } catch (error) {
    next(error)
  }
}

export const getTimetable: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = examinationIdQuerySchema.parse(req.query)
    res.status(200).json(await timetable.getAdminTimetable(school, query.examinationId))
  } catch (error) {
    next(error)
  }
}

export const saveTimetableDraft: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = timetableDraftSaveSchema.parse(req.body)
    const examinationId = paramId(req, "examinationId")
    res.status(200).json(await timetable.saveTimetableDraft(school, actorId, examinationId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const publishTimetable: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const examinationId = paramId(req, "examinationId")
    res.status(200).json(await timetable.publishTimetable(school, actorId, examinationId, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const downloadTimetablePdf: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = examinationIdQuerySchema.parse(req.query)
    const bytes = await timetable.renderTimetablePdf(school, query.examinationId)
    res.setHeader("content-type", "application/pdf")
    res.setHeader("content-disposition", 'attachment; filename="exam-timetable.pdf"')
    res.status(200).send(Buffer.from(bytes))
  } catch (error) {
    next(error)
  }
}

export const getHallTicketState: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = examinationIdQuerySchema.parse(req.query)
    res.status(200).json(await hallTickets.getAdminHallTicketState(school, query.examinationId))
  } catch (error) {
    next(error)
  }
}

export const getExaminationPdfSettings: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json({ settings: await hallTickets.getOrCreatePdfSettings(school.id) })
  } catch (error) {
    next(error)
  }
}

export const updateExaminationPdfSettings: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const body = examinationDocumentPdfSettingsSchema.parse(req.body)
    const settings = await hallTickets.updatePdfSettings(school, actorId, body, meta(req))
    res.status(200).json({ settings })
  } catch (error) {
    next(error)
  }
}

export const generateHallTickets: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const examinationId = paramId(req, "examinationId")
    const body = hallTicketGenerateSchema.parse(req.body ?? {})
    res.status(200).json(
      await hallTickets.generateHallTickets(school, actorId, examinationId, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const publishHallTickets: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const examinationId = paramId(req, "examinationId")
    res.status(200).json(await hallTickets.publishHallTickets(school, actorId, examinationId, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const previewHallTicketPdf: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = hallTicketPreviewQuerySchema.parse(req.query)
    const bytes = await hallTickets.previewHallTicketPdf(school, query.examinationId, query.studentEnrollmentId)
    res.setHeader("content-type", "application/pdf")
    res.setHeader("content-disposition", 'inline; filename="hall-ticket-preview.pdf"')
    res.status(200).send(Buffer.from(bytes))
  } catch (error) {
    next(error)
  }
}

export const downloadHallTicketZip: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = examinationIdQuerySchema.parse(req.query)
    const bytes = await hallTickets.streamHallTicketZip(school, query.examinationId)
    res.setHeader("content-type", "application/zip")
    res.setHeader("content-disposition", 'attachment; filename="hall-tickets.zip"')
    res.status(200).send(Buffer.from(bytes))
  } catch (error) {
    next(error)
  }
}
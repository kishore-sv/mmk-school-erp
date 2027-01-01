import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as service from "./service"
import type { PortalFeaturesUser } from "./service"
import { saveStudentRegisterSchema } from "../attendance/attendance.schemas"
import * as portalAttendance from "./attendance.service"
import * as portalExams from "./exams.service"
import * as portalTeacherMarks from "./teacher-marks.service"
import {
  portalAttendanceMonthSchema,
  portalCalendarMonthSchema,
  portalClassTeacherRegisterQuerySchema,
  portalClassTeacherSubmitSchema,
  portalExamReportCardQuerySchema,
  portalMarksDraftSaveSchema,
  portalMarksSubmissionParamsSchema,
  portalTransportRoutesListSchema,
  portalTimetableWeekSchema,
} from "./schemas"
import * as portalTransport from "../transport/portal-transport.service"
import * as portalTransportTracking from "../transport/portal-transport-tracking.service"
import * as portalFees from "../fees/portal-fees.service"
import { onlinePaymentCreateSchema, razorpayPaymentConfirmSchema } from "../fees/fee.schemas"
import { resolveFeePaymentCallbackBase } from "../fees/payment-callback-base"
import * as onlinePayments from "../fees/payment-providers/payments-online.service"
import * as portalTeacherClasses from "./teacher-classes.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function sessionSlice(req: Parameters<RequestHandler>[0]) {
  return {
    selectedStudentId:
      req.portalSession?.selectedStudentId ?? req.portalUser?.selectedStudent?.studentId ?? null,
  }
}

function portalActor(req: Parameters<RequestHandler>[0]): PortalFeaturesUser {
  const user = req.portalUser!
  return {
    role: user.role,
    entityId: user.entityId,
    loginUsername: user.loginUsername,
    displayName: user.displayName,
    subtitle: user.subtitle,
    selectedStudent: user.selectedStudent,
    linkedChildren: user.linkedChildren,
  }
}

export const dashboard: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json({ dashboard: await service.portalDashboard(req.school, portalActor(req), sessionSlice(req)) })
  } catch (error) {
    next(error)
  }
}

export const calendarMonth: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const query = portalCalendarMonthSchema.parse(req.query)
    res.status(200).json(await service.portalCalendarMonth(req.school, query.year, query.month))
  } catch (error) {
    next(error)
  }
}

export const timetableWeek: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const query = portalTimetableWeekSchema.parse(req.query)
    res.status(200).json(await service.portalTimetableWeek(req.school, portalActor(req), sessionSlice(req), query.from))
  } catch (error) {
    next(error)
  }
}

export const profile: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json({ profile: await service.portalProfile(req.school, portalActor(req), sessionSlice(req)) })
  } catch (error) {
    next(error)
  }
}

export const attendanceMonth: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const query = portalAttendanceMonthSchema.parse(req.query)
    res.status(200).json(
      await portalAttendance.portalStudentAttendanceMonth(
        req.school,
        portalActor(req),
        sessionSlice(req),
        query.year,
        query.month,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const teacherClasses: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can view class assignments.")
    }
    res.status(200).json(await portalTeacherClasses.portalTeacherClasses(req.school, req.portalUser.entityId))
  } catch (error) {
    next(error)
  }
}

export const classTeacherSections: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can mark class attendance.")
    }
    res.status(200).json(await portalAttendance.portalClassTeacherSections(req.school, req.portalUser.entityId))
  } catch (error) {
    next(error)
  }
}

export const classTeacherRegister: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can mark class attendance.")
    }
    const query = portalClassTeacherRegisterQuerySchema.parse(req.query)
    res.status(200).json(
      await portalAttendance.portalClassTeacherRegister(req.school, req.portalUser.entityId, query.sectionId, query.date),
    )
  } catch (error) {
    next(error)
  }
}

export const classTeacherSaveRegister: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can mark class attendance.")
    }
    const body = saveStudentRegisterSchema.parse(req.body)
    res.status(200).json(
      await portalAttendance.portalClassTeacherSave(req.school, req.portalUser.entityId, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const feesObligations: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to fee balances.")
    }
    res.status(200).json(await portalFees.listPortalFeeObligations(req.school, portalActor(req), sessionSlice(req)))
  } catch (error) {
    next(error)
  }
}

export const feesConfirmRazorpayPayment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to online fee payments.")
    }
    const body = razorpayPaymentConfirmSchema.parse(req.body)
    res.status(200).json(await onlinePayments.confirmRazorpayFeePayment(req.school, body))
  } catch (error) {
    next(error)
  }
}

export const feesCreateOnlinePayment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to online fee payments.")
    }
    const body = onlinePaymentCreateSchema.parse(req.body)
    res.status(201).json(
      await portalFees.createPortalOnlinePayment(
        req.school,
        portalActor(req),
        sessionSlice(req),
        body,
        resolveFeePaymentCallbackBase(req),
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const feesPayments: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to fee payments.")
    }
    res.status(200).json(await portalFees.listPortalFeePayments(req.school, portalActor(req), sessionSlice(req)))
  } catch (error) {
    next(error)
  }
}

export const feesReceipt: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to fee receipts.")
    }
    const receiptId = String(req.params.receiptId ?? "").trim()
    if (!receiptId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Receipt id is required.")
    }
    res.status(200).json(
      await portalFees.getPortalFeeReceipt(req.school, portalActor(req), sessionSlice(req), receiptId),
    )
  } catch (error) {
    next(error)
  }
}

export const transportRoutes: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Use your assigned transport view instead of the school route catalogue.")
    }
    const query = portalTransportRoutesListSchema.parse(req.query)
    res.status(200).json(await portalTransport.listPortalTransportRoutes(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const transportRoute: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this route.")
    }
    const routeId = [req.params.routeId].flat()[0]
    if (!routeId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The route id is required.")
    }
    res.status(200).json(await portalTransport.getPortalTransportRoute(req.school, routeId))
  } catch (error) {
    next(error)
  }
}

export const transportTracking: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "This view is not available for your role.")
    }
    const scheduleType =
      req.query.scheduleType === "afternoon_drop" ? ("afternoon_drop" as const) : ("morning_pickup" as const)
    res.status(200).json(
      await portalTransportTracking.getPortalTransportTracking(
        req.school,
        portalActor(req),
        sessionSlice(req),
        { scheduleType },
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const transportAssignment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "This view is not available for your role.")
    }
    res.status(200).json(
      await portalTransport.getPortalStudentTransportAssignment(req.school, portalActor(req), sessionSlice(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const teacherMarksQueue: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can enter marks.")
    }
    res.status(200).json(await portalTeacherMarks.portalTeacherMarksQueue(req.school, req.portalUser.entityId))
  } catch (error) {
    next(error)
  }
}

export const teacherMarksSubmission: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can enter marks.")
    }
    const params = portalMarksSubmissionParamsSchema.parse({ submissionId: req.params.submissionId })
    res.status(200).json(
      await portalTeacherMarks.portalTeacherMarksSubmission(req.school, req.portalUser.entityId, params.submissionId),
    )
  } catch (error) {
    next(error)
  }
}

export const teacherMarksSaveDraft: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can enter marks.")
    }
    const params = portalMarksSubmissionParamsSchema.parse({ submissionId: req.params.submissionId })
    const body = portalMarksDraftSaveSchema.parse(req.body)
    res.status(200).json(
      await portalTeacherMarks.portalTeacherSaveMarksDraft(
        req.school,
        req.portalUser.entityId,
        params.submissionId,
        body,
        meta(req),
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const teacherMarksSubmit: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can enter marks.")
    }
    const params = portalMarksSubmissionParamsSchema.parse({ submissionId: req.params.submissionId })
    res.status(200).json(
      await portalTeacherMarks.portalTeacherSubmitMarks(req.school, req.portalUser.entityId, params.submissionId, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const examResults: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to examination results.")
    }
    res.status(200).json(
      await portalExams.portalStudentExamResults(req.school, portalActor(req), sessionSlice(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const examReportCard: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (!["student", "parent"].includes(req.portalUser.role)) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to examination results.")
    }
    const query = portalExamReportCardQuerySchema.parse(req.query)
    res.status(200).json(
      await portalExams.portalStudentExamReportCard(
        req.school,
        portalActor(req),
        sessionSlice(req),
        query.examinationId,
      ),
    )
  } catch (error) {
    next(error)
  }
}

function assertPortalExamAccess(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.portalUser) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  if (!["student", "parent"].includes(req.portalUser.role)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to examinations.")
  }
  return { school: req.school, actor: portalActor(req) }
}

export const examTimetableList: RequestHandler = async (req, res, next) => {
  try {
    const { school, actor } = assertPortalExamAccess(req)
    res.status(200).json(await portalExams.portalExamTimetableList(school, actor, sessionSlice(req)))
  } catch (error) {
    next(error)
  }
}

export const examTimetableDetail: RequestHandler = async (req, res, next) => {
  try {
    const { school, actor } = assertPortalExamAccess(req)
    const query = portalExamReportCardQuerySchema.parse(req.query)
    res.status(200).json(
      await portalExams.portalExamTimetableDetail(school, actor, sessionSlice(req), query.examinationId),
    )
  } catch (error) {
    next(error)
  }
}

export const examTimetablePdf: RequestHandler = async (req, res, next) => {
  try {
    const { school, actor } = assertPortalExamAccess(req)
    const query = portalExamReportCardQuerySchema.parse(req.query)
    const bytes = await portalExams.portalExamTimetablePdf(school, actor, sessionSlice(req), query.examinationId)
    res.setHeader("content-type", "application/pdf")
    res.setHeader("content-length", String(bytes.byteLength))
    res.setHeader("content-disposition", 'inline; filename="exam-timetable.pdf"')
    res.status(200).send(Buffer.from(bytes))
  } catch (error) {
    next(error)
  }
}

export const examHallTicketList: RequestHandler = async (req, res, next) => {
  try {
    const { school, actor } = assertPortalExamAccess(req)
    res.status(200).json(await portalExams.portalExamHallTicketList(school, actor, sessionSlice(req)))
  } catch (error) {
    next(error)
  }
}

export const examHallTicketPdf: RequestHandler = async (req, res, next) => {
  try {
    const { school, actor } = assertPortalExamAccess(req)
    const query = portalExamReportCardQuerySchema.parse(req.query)
    const bytes = await portalExams.portalExamHallTicketPdf(school, actor, sessionSlice(req), query.examinationId)
    res.setHeader("content-type", "application/pdf")
    res.setHeader("content-length", String(bytes.byteLength))
    res.setHeader("content-disposition", 'inline; filename="hall-ticket.pdf"')
    res.status(200).send(Buffer.from(bytes))
  } catch (error) {
    next(error)
  }
}

export const classTeacherSubmitRegister: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    if (req.portalUser.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can mark class attendance.")
    }
    const body = portalClassTeacherSubmitSchema.parse(req.body)
    res.status(200).json(
      await portalAttendance.portalClassTeacherSubmit(
        req.school,
        req.portalUser.entityId,
        body.academicYearId,
        body.sectionId,
        body.date,
        meta(req),
      ),
    )
  } catch (error) {
    next(error)
  }
}
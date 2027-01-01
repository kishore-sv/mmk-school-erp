import { Router } from "express"

import * as helpPortal from "../../help/help-portal.controller"

import { requireSchoolAvailable, requireSchoolHost } from "../../../middleware/tenant-host"
import { requirePortalPasswordChanged, requirePortalUser } from "../portal-auth/middleware"
import * as controller from "./controller"
import * as homework from "../../homework/portal-homework.controller"
import { portalRealtimeRouter } from "../../realtime/realtime.routes"
import { schoolFeatures } from "../../entitlements/entitlements.controller"
import { enforceFeatureEntitlement } from "../../entitlements/entitlements.middleware"
import { requirePortalCsrf, requirePortalOrigin } from "../portal-auth/middleware"

export const portalFeaturesRouter = Router()

portalFeaturesRouter.use(
  requireSchoolHost("portal"),
  requireSchoolAvailable(),
  requirePortalUser(),
  requirePortalPasswordChanged,
  enforceFeatureEntitlement("portal"),
)

portalFeaturesRouter.get("/features", schoolFeatures)
portalFeaturesRouter.get("/dashboard", controller.dashboard)
portalFeaturesRouter.get("/calendar/month", controller.calendarMonth)
portalFeaturesRouter.get("/timetable/week", controller.timetableWeek)
portalFeaturesRouter.get("/profile", controller.profile)
portalFeaturesRouter.get("/attendance/month", controller.attendanceMonth)
portalFeaturesRouter.get("/classes", controller.teacherClasses)
portalFeaturesRouter.get("/attendance/class-teacher/sections", controller.classTeacherSections)
portalFeaturesRouter.get("/attendance/class-teacher/register", controller.classTeacherRegister)
portalFeaturesRouter.put("/attendance/class-teacher/register", controller.classTeacherSaveRegister)
portalFeaturesRouter.post("/attendance/class-teacher/register/submit", controller.classTeacherSubmitRegister)
portalFeaturesRouter.get("/transport/routes", controller.transportRoutes)
portalFeaturesRouter.get("/transport/routes/:routeId", controller.transportRoute)
portalFeaturesRouter.get("/transport/assignment", controller.transportAssignment)
portalFeaturesRouter.get("/transport/tracking", controller.transportTracking)
portalFeaturesRouter.get("/fees/obligations", controller.feesObligations)
portalFeaturesRouter.get("/fees/payments", controller.feesPayments)
portalFeaturesRouter.get("/fees/receipts/:receiptId", controller.feesReceipt)
portalFeaturesRouter.post(
  "/fees/payments/online",
  requirePortalOrigin,
  requirePortalCsrf,
  controller.feesCreateOnlinePayment,
)
portalFeaturesRouter.post(
  "/fees/payments/online/confirm",
  requirePortalOrigin,
  requirePortalCsrf,
  controller.feesConfirmRazorpayPayment,
)
portalFeaturesRouter.get("/exams/results", controller.examResults)
portalFeaturesRouter.get("/exams/report-card", controller.examReportCard)
portalFeaturesRouter.get("/exams/timetables", controller.examTimetableList)
portalFeaturesRouter.get("/exams/timetable", controller.examTimetableDetail)
portalFeaturesRouter.get("/exams/timetable/pdf", controller.examTimetablePdf)
portalFeaturesRouter.get("/exams/hall-tickets", controller.examHallTicketList)
portalFeaturesRouter.get("/exams/hall-ticket/pdf", controller.examHallTicketPdf)
portalFeaturesRouter.get("/marks/queue", controller.teacherMarksQueue)
portalFeaturesRouter.get("/marks/submissions/:submissionId", controller.teacherMarksSubmission)
portalFeaturesRouter.put("/marks/submissions/:submissionId/draft", controller.teacherMarksSaveDraft)
portalFeaturesRouter.post("/marks/submissions/:submissionId/submit", controller.teacherMarksSubmit)
portalFeaturesRouter.get("/homework/daily", homework.portalDailyHomework)
portalFeaturesRouter.get(
  "/homework/attachments/:homeworkId/:attachmentId/download",
  homework.portalHomeworkAttachmentDownload,
)
portalFeaturesRouter.get("/homework/teacher/active-year", homework.portalTeacherActiveYear)
portalFeaturesRouter.get("/homework/teacher/scopes", homework.portalTeacherScopes)
portalFeaturesRouter.get("/homework/teacher/daily", homework.portalTeacherDailyHomework)
portalFeaturesRouter.post("/homework/teacher", requirePortalOrigin, requirePortalCsrf, homework.portalTeacherCreateHomework)
portalFeaturesRouter.patch(
  "/homework/teacher/:id",
  requirePortalOrigin,
  requirePortalCsrf,
  homework.portalTeacherUpdateHomework,
)
portalFeaturesRouter.post(
  "/homework/teacher/:id/publish",
  requirePortalOrigin,
  requirePortalCsrf,
  homework.portalTeacherPublishHomework,
)
portalFeaturesRouter.post(
  "/homework/teacher/:id/attachments/intent",
  requirePortalOrigin,
  requirePortalCsrf,
  homework.portalTeacherAttachmentIntent,
)
portalFeaturesRouter.post(
  "/homework/teacher/:id/attachments/uploads/:uploadId/complete",
  requirePortalOrigin,
  requirePortalCsrf,
  homework.portalTeacherCompleteAttachment,
)
portalFeaturesRouter.get("/help/support-contact", helpPortal.portalSupportContact)
portalFeaturesRouter.get("/help/summary", helpPortal.portalHelpSummary)
portalFeaturesRouter.get("/help/search", helpPortal.portalSearchArticles)
portalFeaturesRouter.get("/help/articles", helpPortal.portalListArticles)
portalFeaturesRouter.get("/help/articles/:slug", helpPortal.portalGetArticle)
portalFeaturesRouter.post(
  "/help/articles/:id/feedback",
  requirePortalOrigin,
  requirePortalCsrf,
  helpPortal.portalSubmitFeedback,
)
portalFeaturesRouter.use("/realtime", portalRealtimeRouter)
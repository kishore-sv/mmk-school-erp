import { Router } from "express"

import { requireSchoolAvailable } from "../../middleware/tenant-host"
import { requireMobileClient } from "./client"
import * as controller from "./mobile-portal-auth.controller"
import {
  requireMobileParentPortalUser,
  requireMobilePortalUser,
  requireMobileSchoolFromHeader,
} from "./middleware"
import { requirePortalPasswordChanged } from "../school/portal-auth/middleware"
import * as portalFeaturesController from "../school/portal-features/controller"
import * as helpPortal from "../help/help-portal.controller"
import * as homework from "../homework/portal-homework.controller"
import { mobileRealtimeRouter } from "../realtime/realtime.routes"
import * as driver from "./driver-mobile.controller"
import {
  requireMobileDriverUser,
} from "./middleware"
import { schoolFeatures } from "../entitlements/entitlements.controller"
import { enforceFeatureEntitlement } from "../entitlements/entitlements.middleware"

export const mobileRouter = Router()

/** Opened in the system WebView without mobile client headers. */
mobileRouter.get("/portal/auth/payment-handoff/:token", controller.mobilePaymentHandoffRedirect)

mobileRouter.use(requireMobileClient)

mobileRouter.get("/schools/:schoolCode", controller.lookupSchool)

const portalAuth = Router()
portalAuth.post("/login", controller.mobileLogin)
portalAuth.post("/refresh", controller.mobileRefresh)
portalAuth.post("/logout", controller.mobileLogout)

portalAuth.get("/me", requireMobileSchoolFromHeader, requireSchoolAvailable(), requireMobilePortalUser, controller.mobileMe)

portalAuth.post(
  "/change-password",
  requireMobileSchoolFromHeader,
  requireSchoolAvailable(),
  requireMobilePortalUser,
  controller.mobileChangePassword,
)

portalAuth.post("/teacher/forgot-password", controller.mobileForgotTeacherPassword)
portalAuth.post("/teacher/verify-reset-otp", controller.mobileVerifyTeacherResetOtp)
portalAuth.post("/teacher/reset-password", controller.mobileResetTeacherPassword)

portalAuth.post(
  "/select-child",
  requireMobileSchoolFromHeader,
  requireSchoolAvailable(),
  requireMobileParentPortalUser,
  requirePortalPasswordChanged,
  controller.mobileSelectChild,
)

portalAuth.post(
  "/payment-handoff",
  requireMobileSchoolFromHeader,
  requireSchoolAvailable(),
  requireMobilePortalUser,
  requirePortalPasswordChanged,
  controller.mobilePaymentHandoff,
)
mobileRouter.use("/portal/auth", portalAuth)

const driverAuth = Router()
driverAuth.use(requireMobileSchoolFromHeader, requireSchoolAvailable())
driverAuth.post("/login", driver.driverLogin)
driverAuth.post("/refresh", driver.driverRefresh)
driverAuth.post("/logout", requireMobileDriverUser, driver.driverLogout)
driverAuth.get("/me", requireMobileDriverUser, driver.driverMe)
driverAuth.post("/change-password", requireMobileDriverUser, driver.driverChangePassword)

const driverApp = Router()
driverApp.use(
  requireMobileSchoolFromHeader,
  requireSchoolAvailable(),
  requireMobileDriverUser,
  requirePortalPasswordChanged,
  enforceFeatureEntitlement("portal"),
)
driverApp.get("/assignment", driver.driverAssignment)
driverApp.get("/students", driver.driverStudents)
driverApp.get("/trips", driver.driverListTrips)
driverApp.get("/trips/active", driver.driverActiveTrip)
driverApp.get("/trips/:tripId/tracking", driver.driverTripTracking)
driverApp.post("/trips/prepare", driver.driverPrepareTrip)
driverApp.post("/trips/:tripId/start", driver.driverStartTrip)
driverApp.post("/trips/:tripId/pause", driver.driverPauseTrip)
driverApp.post("/trips/:tripId/resume", driver.driverResumeTrip)
driverApp.post("/trips/:tripId/end", driver.driverEndTrip)
driverApp.post("/trips/:tripId/locations", driver.driverPostLocations)

mobileRouter.use("/driver/auth", driverAuth)
mobileRouter.use("/driver", driverApp)

const portalFeatures = Router()
portalFeatures.use(
  requireMobileSchoolFromHeader,
  requireSchoolAvailable(),
  requireMobilePortalUser,
  requirePortalPasswordChanged,
  enforceFeatureEntitlement("portal"),
)
portalFeatures.get("/features", schoolFeatures)
portalFeatures.get("/dashboard", portalFeaturesController.dashboard)
portalFeatures.get("/calendar/month", portalFeaturesController.calendarMonth)
portalFeatures.get("/profile", portalFeaturesController.profile)
portalFeatures.get("/timetable/week", portalFeaturesController.timetableWeek)
portalFeatures.get("/attendance/month", portalFeaturesController.attendanceMonth)
portalFeatures.get("/classes", portalFeaturesController.teacherClasses)
portalFeatures.get("/attendance/class-teacher/sections", portalFeaturesController.classTeacherSections)
portalFeatures.get("/attendance/class-teacher/register", portalFeaturesController.classTeacherRegister)
portalFeatures.put("/attendance/class-teacher/register", portalFeaturesController.classTeacherSaveRegister)
portalFeatures.post("/attendance/class-teacher/register/submit", portalFeaturesController.classTeacherSubmitRegister)
portalFeatures.get("/fees/obligations", portalFeaturesController.feesObligations)
portalFeatures.get("/fees/payments", portalFeaturesController.feesPayments)
portalFeatures.get("/fees/receipts/:receiptId", portalFeaturesController.feesReceipt)
portalFeatures.post("/fees/payments/online", portalFeaturesController.feesCreateOnlinePayment)
portalFeatures.post("/fees/payments/online/confirm", portalFeaturesController.feesConfirmRazorpayPayment)
portalFeatures.get("/transport/routes", portalFeaturesController.transportRoutes)
portalFeatures.get("/transport/routes/:routeId", portalFeaturesController.transportRoute)
portalFeatures.get("/transport/assignment", portalFeaturesController.transportAssignment)
portalFeatures.get("/transport/tracking", portalFeaturesController.transportTracking)
portalFeatures.get("/exams/results", portalFeaturesController.examResults)
portalFeatures.get("/exams/report-card", portalFeaturesController.examReportCard)
portalFeatures.get("/exams/timetables", portalFeaturesController.examTimetableList)
portalFeatures.get("/exams/timetable", portalFeaturesController.examTimetableDetail)
portalFeatures.get("/exams/timetable/pdf", portalFeaturesController.examTimetablePdf)
portalFeatures.get("/exams/hall-tickets", portalFeaturesController.examHallTicketList)
portalFeatures.get("/exams/hall-ticket/pdf", portalFeaturesController.examHallTicketPdf)
portalFeatures.get("/marks/queue", portalFeaturesController.teacherMarksQueue)
portalFeatures.get("/marks/submissions/:submissionId", portalFeaturesController.teacherMarksSubmission)
portalFeatures.put("/marks/submissions/:submissionId/draft", portalFeaturesController.teacherMarksSaveDraft)
portalFeatures.post("/marks/submissions/:submissionId/submit", portalFeaturesController.teacherMarksSubmit)
portalFeatures.get("/homework/daily", homework.portalDailyHomework)
portalFeatures.get(
  "/homework/attachments/:homeworkId/:attachmentId/download",
  homework.portalHomeworkAttachmentDownload,
)
portalFeatures.get("/homework/teacher/active-year", homework.portalTeacherActiveYear)
portalFeatures.get("/homework/teacher/scopes", homework.portalTeacherScopes)
portalFeatures.get("/homework/teacher/daily", homework.portalTeacherDailyHomework)
portalFeatures.post("/homework/teacher", homework.portalTeacherCreateHomework)
portalFeatures.patch("/homework/teacher/:id", homework.portalTeacherUpdateHomework)
portalFeatures.post("/homework/teacher/:id/publish", homework.portalTeacherPublishHomework)
portalFeatures.post("/homework/teacher/:id/attachments/intent", homework.portalTeacherAttachmentIntent)
portalFeatures.post(
  "/homework/teacher/:id/attachments/uploads/:uploadId/complete",
  homework.portalTeacherCompleteAttachment,
)
portalFeatures.get("/help/support-contact", helpPortal.portalSupportContact)
portalFeatures.get("/help/summary", helpPortal.portalHelpSummary)
portalFeatures.get("/help/search", helpPortal.portalSearchArticles)
portalFeatures.get("/help/articles", helpPortal.portalListArticles)
portalFeatures.get("/help/articles/:slug", helpPortal.portalGetArticle)
portalFeatures.post("/help/articles/:id/feedback", helpPortal.portalSubmitFeedback)
portalFeatures.use("/realtime", mobileRealtimeRouter)
mobileRouter.use("/portal", portalFeatures)
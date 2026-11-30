import { Router } from "express"

import { requireSchoolAvailable, requireSchoolHost } from "../../../middleware/tenant-host"
import { requirePortalPasswordChanged, requirePortalUser } from "../portal-auth/middleware"
import * as controller from "./controller"
import { portalRealtimeRouter } from "../../realtime/realtime.routes"

export const portalFeaturesRouter = Router()

portalFeaturesRouter.use(requireSchoolHost("portal"), requireSchoolAvailable(), requirePortalUser(), requirePortalPasswordChanged)

portalFeaturesRouter.get("/dashboard", controller.dashboard)
portalFeaturesRouter.get("/calendar/month", controller.calendarMonth)
portalFeaturesRouter.get("/timetable/week", controller.timetableWeek)
portalFeaturesRouter.get("/profile", controller.profile)
portalFeaturesRouter.get("/attendance/month", controller.attendanceMonth)
portalFeaturesRouter.get("/attendance/class-teacher/sections", controller.classTeacherSections)
portalFeaturesRouter.get("/attendance/class-teacher/register", controller.classTeacherRegister)
portalFeaturesRouter.put("/attendance/class-teacher/register", controller.classTeacherSaveRegister)
portalFeaturesRouter.post("/attendance/class-teacher/register/submit", controller.classTeacherSubmitRegister)
portalFeaturesRouter.get("/transport/routes", controller.transportRoutes)
portalFeaturesRouter.get("/transport/routes/:routeId", controller.transportRoute)
portalFeaturesRouter.get("/exams/results", controller.examResults)
portalFeaturesRouter.get("/exams/report-card", controller.examReportCard)
portalFeaturesRouter.get("/marks/queue", controller.teacherMarksQueue)
portalFeaturesRouter.get("/marks/submissions/:submissionId", controller.teacherMarksSubmission)
portalFeaturesRouter.put("/marks/submissions/:submissionId/draft", controller.teacherMarksSaveDraft)
portalFeaturesRouter.post("/marks/submissions/:submissionId/submit", controller.teacherMarksSubmit)
portalFeaturesRouter.use("/realtime", portalRealtimeRouter)
import { Router } from "express"

import {
  requireAdmissionsTenant,
  requirePortalTenant,
  requireSchoolAvailable,
  requireSchoolHost,
  requireTenantHost,
} from "../../middleware/tenant-host"
import { ApiError } from "../platform/errors"
import { schoolAuthRouter } from "./auth/auth.routes"
import { portalAuthRouter } from "./portal-auth/routes"
import { portalFeaturesRouter } from "./portal-features/routes"
import { tenantContext } from "./auth/auth.controller"
import { requireSchoolAdmin, requireSchoolCsrf, requireSchoolOrigin, requireSchoolPasswordChanged } from "./auth/auth.middleware"
import { enforceSchoolApiAuthorization, loadSchoolAdminPermissions } from "./authorization/authorization.middleware"
import * as schoolAdmins from "./admins/admins.controller"
import { brandingHandlers } from "./files/branding.controller"
import * as academicYears from "./academic-years/academic-years.controller"
import * as calendar from "./calendar/calendar.controller"
import * as profile from "./profile/profile.controller"
import * as workingDays from "./working-days/working-days.controller"
import * as grades from "./grades/grades.controller"
import * as sections from "./sections/sections.controller"
import * as subjects from "./subjects/subjects.controller"
import * as grading from "./grading/grading.controller"
import * as studentHandlers from "./students/students.controller"
import * as peopleImportExport from "./people-import-export/people-import-export.controller"
import { importUpload } from "../../middleware/import-upload"
import * as promotionHandlers from "./students/promotion.controller"
import * as departmentHandlers from "./departments/departments.controller"
import * as teacherHandlers from "./teachers/teachers.controller"
import * as parentHandlers from "./parents/parents.controller"
import * as timetable from "./timetable/timetable.controller"
import * as attendance from "./attendance/attendance.controller"
import * as examination from "./examination/examination.controller"
import * as fees from "./fees/fee.controller"
import * as transport from "./transport/transport.controller"
import * as homework from "../homework/homework.controller"
import * as admissionEnquiries from "./admissions/admission-enquiries.controller"
import * as admissions from "./admissions/admissions.controller"
import * as admissionApplicant from "./admissions/admission-applicant.controller"
import * as admissionPublic from "./admissions/admission-public.controller"
import * as admissionPortalBuilder from "./admissions/admission-portal-builder.controller"
import * as admissionDashboard from "./admissions/admission-dashboard.controller"
import * as portalPublic from "./portal-public/portal-public.controller"
import * as help from "../help/help.controller"
import * as supportTickets from "../support-tickets/support-tickets.controller"
import { requireAdmissionApplicant } from "./admissions/admission-applicant.middleware"
import * as audit from "./audit/audit.controller"
import * as dashboard from "./dashboard/dashboard.controller"
import * as analytics from "./analytics/analytics.controller"
import { schoolAdminRealtimeRouter } from "../realtime/realtime.routes"
import { schoolFeatures } from "../entitlements/entitlements.controller"
import { enforceFeatureEntitlement } from "../entitlements/entitlements.middleware"

export const schoolRouter = Router()

schoolRouter.get("/tenant/context", requireTenantHost(), tenantContext)
schoolRouter.use("/auth", schoolAuthRouter)
schoolRouter.use("/portal/auth", portalAuthRouter)
schoolRouter.use("/portal", portalFeaturesRouter)

const admissionPublicRouter = Router()
admissionPublicRouter.use(
  requireAdmissionsTenant(),
  requireSchoolAvailable(),
  enforceFeatureEntitlement("admission_public"),
)
admissionPublicRouter.get("/website", admissionPublic.publishedWebsite)
admissionPublicRouter.get("/context", admissionPublic.portalContext)
admissionPublicRouter.post("/contact/uploads/intent", admissionPublic.publicContactUploadIntent)
admissionPublicRouter.post("/contact/uploads/complete", admissionPublic.publicContactUploadComplete)
admissionPublicRouter.post("/contact", admissionPublic.submitPublicContact)
schoolRouter.use("/admissions/public", admissionPublicRouter)

const portalPublicRouter = Router()
portalPublicRouter.use(requirePortalTenant(), requireSchoolAvailable())
portalPublicRouter.get("/site", portalPublic.publicSite)
schoolRouter.use("/portal/public", portalPublicRouter)

const admissionApplicantRouter = Router()
admissionApplicantRouter.use(
  requireAdmissionsTenant(),
  requireSchoolAvailable(),
  enforceFeatureEntitlement("admission_applicant"),
)
admissionApplicantRouter.post("/auth/signup/request-otp", admissionApplicant.requestSignupOtp)
admissionApplicantRouter.post("/auth/register", admissionApplicant.register)
admissionApplicantRouter.post("/auth/login", admissionApplicant.login)
admissionApplicantRouter.get("/me", requireAdmissionApplicant, admissionApplicant.me)
admissionApplicantRouter.get("/applications", requireAdmissionApplicant, admissionApplicant.listApplications)
admissionApplicantRouter.get("/applications/:id", requireAdmissionApplicant, admissionApplicant.getApplication)
admissionApplicantRouter.post("/applications", requireAdmissionApplicant, admissionApplicant.createApplication)
admissionApplicantRouter.patch("/applications/:id", requireAdmissionApplicant, admissionApplicant.updateApplication)
admissionApplicantRouter.post(
  "/applications/:id/submit",
  requireAdmissionApplicant,
  admissionApplicant.submitApplication,
)
admissionApplicantRouter.post(
  "/applications/:id/resubmit-corrections",
  requireAdmissionApplicant,
  admissionApplicant.resubmitCorrections,
)
admissionApplicantRouter.get(
  "/applications/:id/pdf",
  requireAdmissionApplicant,
  admissionApplicant.applicationPdf,
)
admissionApplicantRouter.post(
  "/applications/:id/documents/intent",
  requireAdmissionApplicant,
  admissionApplicant.documentUploadIntent,
)
admissionApplicantRouter.post(
  "/applications/:id/documents/complete",
  requireAdmissionApplicant,
  admissionApplicant.documentUploadComplete,
)
admissionApplicantRouter.get(
  "/applications/:id/documents/:documentId/download",
  requireAdmissionApplicant,
  admissionApplicant.downloadDocument,
)
admissionApplicantRouter.get("/payments", requireAdmissionApplicant, admissionApplicant.listPayments)
admissionApplicantRouter.post(
  "/applications/:id/payments/initiate",
  requireAdmissionApplicant,
  admissionApplicant.initiatePayment,
)
admissionApplicantRouter.post(
  "/payments/razorpay/confirm",
  requireAdmissionApplicant,
  admissionApplicant.confirmRazorpayPayment,
)
admissionApplicantRouter.post("/payments/webhooks/paytm/callback", admissionApplicant.paytmWebhook)
admissionApplicantRouter.get("/enquiries", requireAdmissionApplicant, admissionApplicant.listEnquiries)
admissionApplicantRouter.get("/enquiries/:id", requireAdmissionApplicant, admissionApplicant.getEnquiry)
admissionApplicantRouter.post("/enquiries", requireAdmissionApplicant, admissionApplicant.createEnquiry)
admissionApplicantRouter.post("/enquiries/:id/replies", requireAdmissionApplicant, admissionApplicant.replyEnquiry)
admissionApplicantRouter.post("/enquiries/uploads/intent", requireAdmissionApplicant, admissionApplicant.enquiryUploadIntent)
admissionApplicantRouter.post(
  "/enquiries/uploads/complete",
  requireAdmissionApplicant,
  admissionApplicant.enquiryUploadComplete,
)
admissionApplicantRouter.get(
  "/enquiries/:id/messages/:messageId/download",
  requireAdmissionApplicant,
  admissionApplicant.downloadEnquiryAttachment,
)
schoolRouter.use("/admissions/applicant", admissionApplicantRouter)

const protectedRouter = Router()
protectedRouter.use(
  requireSchoolHost("school-admin"),
  requireSchoolAvailable(),
  requireSchoolAdmin,
  requireSchoolPasswordChanged,
  enforceFeatureEntitlement("school_admin"),
  loadSchoolAdminPermissions,
  enforceSchoolApiAuthorization,
)
protectedRouter.get("/features", schoolFeatures)
protectedRouter.get("/authorization/catalog", schoolAdmins.permissionCatalog)
protectedRouter.get("/dashboard/summary", dashboard.getDashboardSummary)
protectedRouter.get("/analytics/overview", analytics.overview)
protectedRouter.get("/analytics/students", analytics.students)
protectedRouter.get("/analytics/attendance", analytics.attendance)
protectedRouter.get("/analytics/teachers", analytics.teachers)
protectedRouter.get("/analytics/admissions", analytics.admissions)
protectedRouter.get("/analytics/examinations", analytics.examinations)
protectedRouter.use("/realtime", schoolAdminRealtimeRouter)

const adminWrite = [requireSchoolOrigin, requireSchoolCsrf] as const
protectedRouter.get("/admins", schoolAdmins.listAdmins)
protectedRouter.get("/admins/:id", schoolAdmins.getAdmin)
protectedRouter.post("/admins/creation-otp", ...adminWrite, schoolAdmins.requestAdminCreationOtp)
protectedRouter.post("/admins", ...adminWrite, schoolAdmins.createAdmin)
protectedRouter.patch("/admins/:id", ...adminWrite, schoolAdmins.updateAdmin)
protectedRouter.post("/admins/:id/reset-password", ...adminWrite, schoolAdmins.resetAdminPassword)
protectedRouter.get("/admin-roles", schoolAdmins.listRoles)
protectedRouter.get("/admin-roles/:id", schoolAdmins.getRole)
protectedRouter.post("/admin-roles", ...adminWrite, schoolAdmins.createRole)
protectedRouter.patch("/admin-roles/:id", ...adminWrite, schoolAdmins.updateRole)
protectedRouter.post("/admin-roles/:id/duplicate", ...adminWrite, schoolAdmins.duplicateRole)
protectedRouter.get("/audit-events", audit.listAuditEvents)
protectedRouter.get("/audit-events/:id", audit.getAuditEvent)
protectedRouter.get("/profile", profile.getProfile)
protectedRouter.patch("/profile", requireSchoolOrigin, requireSchoolCsrf, profile.updateProfile)
protectedRouter.get("/portal-public/settings", portalPublic.adminSettings)
protectedRouter.patch(
  "/portal-public/settings",
  requireSchoolOrigin,
  requireSchoolCsrf,
  portalPublic.updateAdminSettings,
)
protectedRouter.get("/help-support/settings", help.getSupportSettings)
protectedRouter.patch("/help-support/settings", ...adminWrite, help.patchSupportSettings)
protectedRouter.get("/help/platform-support", help.getPlatformSupport)
protectedRouter.get("/help/categories", help.listSchoolAdminCategories)
protectedRouter.get("/help/articles", help.listSchoolAdminArticles)
protectedRouter.get("/help/articles/recent", help.recentSchoolAdminArticles)
protectedRouter.get("/help/search", help.searchSchoolAdminArticles)
protectedRouter.get("/help/tutorial-videos/:fileName", help.streamSchoolAdminTutorialVideo)
protectedRouter.get("/help/articles/:slug", help.getSchoolAdminArticle)
protectedRouter.post("/help/articles/:id/feedback", ...adminWrite, help.submitSchoolAdminFeedback)
protectedRouter.post("/support-tickets/uploads/intent", ...adminWrite, supportTickets.schoolUploadIntent)
protectedRouter.post("/support-tickets/uploads/complete", ...adminWrite, supportTickets.schoolUploadComplete)
protectedRouter.get("/support-tickets", supportTickets.schoolListTickets)
protectedRouter.post("/support-tickets", ...adminWrite, supportTickets.schoolCreateTicket)
protectedRouter.get("/support-tickets/:id", supportTickets.schoolGetTicket)
protectedRouter.post("/support-tickets/:id/messages", ...adminWrite, supportTickets.schoolPostMessage)
protectedRouter.get("/support-tickets/:id/attachment/download", supportTickets.schoolAttachmentDownload)
protectedRouter.get("/academic-years", academicYears.listAcademicYears)
protectedRouter.post("/academic-years", requireSchoolOrigin, requireSchoolCsrf, academicYears.createAcademicYear)
protectedRouter.patch("/academic-years/:id", requireSchoolOrigin, requireSchoolCsrf, academicYears.updateAcademicYear)
protectedRouter.post(
  "/academic-years/:id/activate",
  requireSchoolOrigin,
  requireSchoolCsrf,
  academicYears.activateAcademicYear,
)
protectedRouter.post(
  "/academic-years/:id/deactivate",
  requireSchoolOrigin,
  requireSchoolCsrf,
  academicYears.deactivateAcademicYear,
)
protectedRouter.get("/working-days", workingDays.getWorkingDays)
protectedRouter.patch("/working-days", requireSchoolOrigin, requireSchoolCsrf, workingDays.updateWorkingDays)
protectedRouter.get("/calendar/settings", calendar.getCalendarSettings)
protectedRouter.patch("/calendar/settings", requireSchoolOrigin, requireSchoolCsrf, calendar.patchCalendarSettings)
protectedRouter.get("/calendar/month", calendar.getCalendarMonth)
protectedRouter.post("/calendar/entries", requireSchoolOrigin, requireSchoolCsrf, calendar.createCalendarEntry)
protectedRouter.patch("/calendar/entries/:id", requireSchoolOrigin, requireSchoolCsrf, calendar.updateCalendarEntry)
protectedRouter.delete("/calendar/entries/:id", requireSchoolOrigin, requireSchoolCsrf, calendar.deleteCalendarEntry)
protectedRouter.post(
  "/calendar/default-overrides",
  requireSchoolOrigin,
  requireSchoolCsrf,
  calendar.upsertDefaultOverride,
)
protectedRouter.get("/grades", grades.listGrades)
protectedRouter.post("/grades", requireSchoolOrigin, requireSchoolCsrf, grades.createGrade)
protectedRouter.patch("/grades/:id", requireSchoolOrigin, requireSchoolCsrf, grades.updateGrade)
protectedRouter.get("/sections", sections.listSections)
protectedRouter.post(
  "/sections/copy-from-year",
  requireSchoolOrigin,
  requireSchoolCsrf,
  sections.copySectionsFromYear,
)
protectedRouter.post("/sections", requireSchoolOrigin, requireSchoolCsrf, sections.createSection)
protectedRouter.patch("/sections/:id", requireSchoolOrigin, requireSchoolCsrf, sections.updateSection)
protectedRouter.delete("/sections/:id", requireSchoolOrigin, requireSchoolCsrf, sections.deleteSection)
protectedRouter.get("/subjects", subjects.listSubjects)
protectedRouter.post("/subjects", requireSchoolOrigin, requireSchoolCsrf, subjects.createSubject)
protectedRouter.patch("/subjects/:id", requireSchoolOrigin, requireSchoolCsrf, subjects.updateSubject)
protectedRouter.delete("/subjects/:id", requireSchoolOrigin, requireSchoolCsrf, subjects.deleteSubject)
protectedRouter.get("/grading", grading.getGrading)
protectedRouter.patch("/grading/settings", requireSchoolOrigin, requireSchoolCsrf, grading.updateGradingSettings)
protectedRouter.post("/grading/bands", requireSchoolOrigin, requireSchoolCsrf, grading.createBand)
protectedRouter.patch("/grading/bands/:id", requireSchoolOrigin, requireSchoolCsrf, grading.updateBand)
protectedRouter.delete("/grading/bands/:id", requireSchoolOrigin, requireSchoolCsrf, grading.deleteBand)
protectedRouter.get("/students", studentHandlers.listStudents)
protectedRouter.post("/students", requireSchoolOrigin, requireSchoolCsrf, studentHandlers.createStudent)
protectedRouter.get("/students/import/templates/csv", peopleImportExport.studentTemplateCsvHandler)
protectedRouter.get("/students/import/templates/xlsx", peopleImportExport.studentTemplateXlsxHandler)
protectedRouter.post(
  "/students/import/preview",
  requireSchoolOrigin,
  requireSchoolCsrf,
  importUpload.single("file"),
  peopleImportExport.previewStudentImportHandler,
)
protectedRouter.get("/students/import/:batchId", peopleImportExport.listStudentImportRows)
protectedRouter.get("/students/import/:batchId/status", peopleImportExport.studentImportStatus)
protectedRouter.post(
  "/students/import/:batchId/confirm",
  requireSchoolOrigin,
  requireSchoolCsrf,
  peopleImportExport.confirmStudentImportHandler,
)
protectedRouter.get("/students/import/:batchId/errors.csv", peopleImportExport.studentImportErrorsCsv)
protectedRouter.get("/students/export/fields", peopleImportExport.studentExportFields)
protectedRouter.post("/students/export/count", peopleImportExport.studentExportCount)
protectedRouter.post(
  "/students/export",
  requireSchoolOrigin,
  requireSchoolCsrf,
  peopleImportExport.studentExportDownload,
)
protectedRouter.get("/students/drafts/current", studentHandlers.getDraft)
protectedRouter.patch("/students/drafts/:id", requireSchoolOrigin, requireSchoolCsrf, studentHandlers.saveDraft)
protectedRouter.delete("/students/drafts/:id", requireSchoolOrigin, requireSchoolCsrf, studentHandlers.discardDraft)
protectedRouter.post(
  "/students/photo-uploads",
  requireSchoolOrigin,
  requireSchoolCsrf,
  studentHandlers.initiatePhoto,
)
protectedRouter.post("/students/photo-uploads/:uploadId/parts", requireSchoolOrigin, requireSchoolCsrf, studentHandlers.photoPart)
protectedRouter.post(
  "/students/photo-uploads/:uploadId/complete",
  requireSchoolOrigin,
  requireSchoolCsrf,
  studentHandlers.completePhoto,
)
protectedRouter.post(
  "/students/photo-uploads/:uploadId/abort",
  requireSchoolOrigin,
  requireSchoolCsrf,
  studentHandlers.abortPhoto,
)
protectedRouter.get("/students/:id", studentHandlers.getStudent)
protectedRouter.patch("/students/:id", requireSchoolOrigin, requireSchoolCsrf, studentHandlers.updateStudent)
protectedRouter.post("/students/:id/archive", requireSchoolOrigin, requireSchoolCsrf, studentHandlers.archiveStudent)
protectedRouter.post(
  "/students/:id/portal-account",
  requireSchoolOrigin,
  requireSchoolCsrf,
  studentHandlers.provisionAccount,
)
protectedRouter.patch(
  "/students/:id/portal-account",
  requireSchoolOrigin,
  requireSchoolCsrf,
  studentHandlers.patchAccountStatus,
)
protectedRouter.post(
  "/students/:id/portal-account/reset",
  requireSchoolOrigin,
  requireSchoolCsrf,
  studentHandlers.resetAccount,
)
protectedRouter.post(
  "/student-promotions/batches",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.createOrOpenBatch,
)
protectedRouter.get("/student-promotions/batches/history", promotionHandlers.listHistory)
protectedRouter.get("/student-promotions/batches/:batchId", promotionHandlers.getBatch)
protectedRouter.get("/student-promotions/batches/:batchId/overview", promotionHandlers.getOverview)
protectedRouter.get("/student-promotions/batches/:batchId/students", promotionHandlers.listStudents)
protectedRouter.patch(
  "/student-promotions/batches/:batchId/students/bulk",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.bulkPatchStudents,
)
protectedRouter.patch(
  "/student-promotions/batches/:batchId/students/:studentId",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.patchStudent,
)
protectedRouter.post(
  "/student-promotions/batches/:batchId/suggest-sections",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.suggestSections,
)
protectedRouter.post(
  "/student-promotions/batches/:batchId/suggest-roll-numbers",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.suggestRolls,
)
protectedRouter.get("/student-promotions/batches/:batchId/preview", promotionHandlers.previewBatch)
protectedRouter.get("/student-promotions/batches/:batchId/section-stats", promotionHandlers.sectionStats)
protectedRouter.post(
  "/student-promotions/batches/:batchId/prepare-section",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.prepareSection,
)
protectedRouter.post(
  "/student-promotions/batches/:batchId/execute",
  requireSchoolOrigin,
  requireSchoolCsrf,
  promotionHandlers.executeBatch,
)
protectedRouter.get("/departments", departmentHandlers.listDepartments)
protectedRouter.post("/departments", requireSchoolOrigin, requireSchoolCsrf, departmentHandlers.createDepartment)
protectedRouter.patch(
  "/departments/:id",
  requireSchoolOrigin,
  requireSchoolCsrf,
  departmentHandlers.updateDepartment,
)
protectedRouter.post(
  "/departments/:id/archive",
  requireSchoolOrigin,
  requireSchoolCsrf,
  departmentHandlers.archiveDepartment,
)
protectedRouter.get("/teachers", teacherHandlers.listTeachers)
protectedRouter.post("/teachers", requireSchoolOrigin, requireSchoolCsrf, teacherHandlers.createTeacher)
protectedRouter.get("/teachers/import/templates/csv", peopleImportExport.teacherTemplateCsvHandler)
protectedRouter.get("/teachers/import/templates/xlsx", peopleImportExport.teacherTemplateXlsxHandler)
protectedRouter.post(
  "/teachers/import/preview",
  requireSchoolOrigin,
  requireSchoolCsrf,
  importUpload.single("file"),
  peopleImportExport.previewTeacherImportHandler,
)
protectedRouter.get("/teachers/import/:batchId", peopleImportExport.listTeacherImportRows)
protectedRouter.get("/teachers/import/:batchId/status", peopleImportExport.teacherImportStatus)
protectedRouter.post(
  "/teachers/import/:batchId/confirm",
  requireSchoolOrigin,
  requireSchoolCsrf,
  peopleImportExport.confirmTeacherImportHandler,
)
protectedRouter.get("/teachers/import/:batchId/errors.csv", peopleImportExport.teacherImportErrorsCsv)
protectedRouter.get("/teachers/export/fields", peopleImportExport.teacherExportFields)
protectedRouter.post("/teachers/export/count", peopleImportExport.teacherExportCount)
protectedRouter.post(
  "/teachers/export",
  requireSchoolOrigin,
  requireSchoolCsrf,
  peopleImportExport.teacherExportDownload,
)
protectedRouter.get("/teachers/drafts/current", teacherHandlers.getDraft)
protectedRouter.patch(
  "/teachers/drafts/:id",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.saveDraft,
)
protectedRouter.delete(
  "/teachers/drafts/:id",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.discardDraft,
)
protectedRouter.post(
  "/teachers/photo-uploads",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.initiatePhoto,
)
protectedRouter.post(
  "/teachers/photo-uploads/:uploadId/parts",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.photoPart,
)
protectedRouter.post(
  "/teachers/photo-uploads/:uploadId/complete",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.completePhoto,
)
protectedRouter.post(
  "/teachers/photo-uploads/:uploadId/abort",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.abortPhoto,
)
protectedRouter.get("/teachers/:id", teacherHandlers.getTeacher)
protectedRouter.patch("/teachers/:id", requireSchoolOrigin, requireSchoolCsrf, teacherHandlers.updateTeacher)
protectedRouter.post("/teachers/:id/archive", requireSchoolOrigin, requireSchoolCsrf, teacherHandlers.archiveTeacher)
protectedRouter.post(
  "/teachers/:id/portal-account",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.provisionAccount,
)
protectedRouter.patch(
  "/teachers/:id/portal-account",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.patchAccountStatus,
)
protectedRouter.post(
  "/teachers/:id/portal-account/reset",
  requireSchoolOrigin,
  requireSchoolCsrf,
  teacherHandlers.resetAccount,
)
protectedRouter.get("/parents/student-search", parentHandlers.searchStudents)
protectedRouter.get("/parents", parentHandlers.listParents)
protectedRouter.get("/parents/export/fields", peopleImportExport.parentExportFields)
protectedRouter.post("/parents/export/count", peopleImportExport.parentExportCount)
protectedRouter.post(
  "/parents/export",
  requireSchoolOrigin,
  requireSchoolCsrf,
  peopleImportExport.parentExportDownload,
)
protectedRouter.post("/parents", requireSchoolOrigin, requireSchoolCsrf, parentHandlers.createParent)
protectedRouter.get("/parents/drafts/current", parentHandlers.getDraft)
protectedRouter.patch(
  "/parents/drafts/:id",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.saveDraft,
)
protectedRouter.delete(
  "/parents/drafts/:id",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.discardDraft,
)
protectedRouter.post(
  "/parents/photo-uploads",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.initiatePhoto,
)
protectedRouter.post(
  "/parents/photo-uploads/:uploadId/parts",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.photoPart,
)
protectedRouter.post(
  "/parents/photo-uploads/:uploadId/complete",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.completePhoto,
)
protectedRouter.post(
  "/parents/photo-uploads/:uploadId/abort",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.abortPhoto,
)
protectedRouter.get("/parents/:id", parentHandlers.getParent)
protectedRouter.patch("/parents/:id", requireSchoolOrigin, requireSchoolCsrf, parentHandlers.updateParent)
protectedRouter.post("/parents/:id/archive", requireSchoolOrigin, requireSchoolCsrf, parentHandlers.archiveParent)
protectedRouter.patch(
  "/parents/:id/links/:relationshipId",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.updateStudentLink,
)
protectedRouter.delete(
  "/parents/:id/links/:relationshipId",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.unlinkStudent,
)
protectedRouter.post(
  "/parents/:id/portal-account",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.provisionAccount,
)
protectedRouter.patch(
  "/parents/:id/portal-account",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.patchAccountStatus,
)
protectedRouter.post(
  "/parents/:id/portal-account/reset",
  requireSchoolOrigin,
  requireSchoolCsrf,
  parentHandlers.resetAccount,
)

const timetableWrite = [requireSchoolOrigin, requireSchoolCsrf] as const
protectedRouter.get("/timetable/options", timetable.options)
protectedRouter.get("/timetable/effective", timetable.effective)
protectedRouter.get("/timetable/holiday-impact", timetable.holidayImpact)
protectedRouter.post("/timetable/bell-schedule/preview", ...timetableWrite, timetable.previewBellSchedule)
protectedRouter.post("/timetable/bell-schedule/apply", ...timetableWrite, timetable.applyBellSchedule)
protectedRouter.get("/timetable/periods", timetable.periods)
protectedRouter.post("/timetable/periods", ...timetableWrite, timetable.createPeriod)
protectedRouter.patch("/timetable/periods/:id", ...timetableWrite, timetable.updatePeriod)
protectedRouter.post("/timetable/periods/reorder", ...timetableWrite, timetable.reorderPeriods)
protectedRouter.post("/timetable/periods/:id/archive", ...timetableWrite, timetable.archivePeriod)
protectedRouter.post("/timetable/periods/:id/suspend", ...timetableWrite, timetable.suspendPeriod)
protectedRouter.post("/timetable/periods/:id/restore", ...timetableWrite, timetable.restorePeriod)
protectedRouter.post("/timetable/periods/:id/suspend-date", ...timetableWrite, timetable.suspendPeriodDate)
protectedRouter.post("/timetable/periods/:id/restore-date", ...timetableWrite, timetable.restorePeriodDate)
protectedRouter.get("/timetable/rooms", timetable.rooms)
protectedRouter.post("/timetable/rooms", ...timetableWrite, timetable.createRoom)
protectedRouter.patch("/timetable/rooms/:id", ...timetableWrite, timetable.updateRoom)
protectedRouter.post("/timetable/rooms/:id/archive", ...timetableWrite, timetable.archiveRoom)
protectedRouter.post("/timetable/entries", ...timetableWrite, timetable.createEntry)
protectedRouter.patch("/timetable/entries/:id", ...timetableWrite, timetable.updateEntry)
protectedRouter.post("/timetable/entries/:id/archive", ...timetableWrite, timetable.archiveEntry)
protectedRouter.post("/timetable/entries/:id/move", ...timetableWrite, timetable.moveEntry)
protectedRouter.post("/timetable/entries/:id/suspend", ...timetableWrite, timetable.suspendEntry)
protectedRouter.post("/timetable/entries/:id/restore", ...timetableWrite, timetable.restoreEntry)
protectedRouter.get("/timetable/entries/:id/history", timetable.history)
protectedRouter.get("/attendance/day-context", attendance.dayContext)
protectedRouter.get("/attendance/students/register", attendance.getStudentRegister)
protectedRouter.put(
  "/attendance/students/register",
  requireSchoolOrigin,
  requireSchoolCsrf,
  attendance.saveStudentRegister,
)
protectedRouter.post(
  "/attendance/students/register/submit",
  requireSchoolOrigin,
  requireSchoolCsrf,
  attendance.submitStudentRegister,
)
protectedRouter.get("/attendance/teachers/register", attendance.getTeacherRegister)
protectedRouter.put(
  "/attendance/teachers/register",
  requireSchoolOrigin,
  requireSchoolCsrf,
  attendance.saveTeacherRegister,
)
protectedRouter.post(
  "/attendance/teachers/register/submit",
  requireSchoolOrigin,
  requireSchoolCsrf,
  attendance.submitTeacherRegister,
)
protectedRouter.post("/attendance/students/export/preview", attendance.previewStudentAttendanceExport)
protectedRouter.post(
  "/attendance/students/export",
  requireSchoolOrigin,
  requireSchoolCsrf,
  attendance.downloadStudentAttendanceExport,
)
protectedRouter.post("/attendance/teachers/export/preview", attendance.previewTeacherAttendanceExport)
protectedRouter.post(
  "/attendance/teachers/export",
  requireSchoolOrigin,
  requireSchoolCsrf,
  attendance.downloadTeacherAttendanceExport,
)

const examinationWrite = [requireSchoolOrigin, requireSchoolCsrf] as const
protectedRouter.get("/examination/structure-entries", examination.listStructureEntries)
protectedRouter.get("/examination/structure-entries/:entryId", examination.getStructureEntry)
protectedRouter.post("/examination/structure-entries", ...examinationWrite, examination.createStructureEntry)
protectedRouter.patch("/examination/structure-entries/:entryId", ...examinationWrite, examination.updateStructureEntry)
protectedRouter.put(
  "/examination/structure-entries/:entryId/subjects",
  ...examinationWrite,
  examination.upsertStructureSubjects,
)
protectedRouter.post("/examination/structure-entries/copy", ...examinationWrite, examination.copyStructure)
protectedRouter.get("/examination/instances", examination.listExaminations)
protectedRouter.get("/examination/instances/:examinationId", examination.getExamination)
protectedRouter.post("/examination/instances", ...examinationWrite, examination.createExamination)
protectedRouter.patch("/examination/instances/:examinationId", ...examinationWrite, examination.updateExamination)
protectedRouter.patch(
  "/examination/instances/:examinationId/schedule",
  ...examinationWrite,
  examination.updateExaminationSchedule,
)
protectedRouter.patch(
  "/examination/instances/:examinationId/marks-window",
  ...examinationWrite,
  examination.updateMarksWindow,
)
protectedRouter.get("/examination/instances/:examinationId/marks-progress", examination.listMarksProgress)
protectedRouter.get("/examination/marks-submissions/:submissionId", examination.getMarksSubmission)
protectedRouter.put("/examination/marks-submissions/:submissionId/draft", ...examinationWrite, examination.saveMarksDraft)
protectedRouter.post("/examination/marks-submissions/:submissionId/submit", ...examinationWrite, examination.submitMarks)
protectedRouter.post("/examination/marks-submissions/:submissionId/approve", ...examinationWrite, examination.approveMarks)
protectedRouter.post("/examination/marks-submissions/:submissionId/return", ...examinationWrite, examination.returnMarks)
protectedRouter.post(
  "/examination/marks-submissions/:submissionId/admin-correct",
  ...examinationWrite,
  examination.adminCorrectMark,
)
protectedRouter.get("/examination/publications/preview", examination.publicationPreviewHandler)
protectedRouter.post("/examination/instances/:examinationId/publish", ...examinationWrite, examination.publishExamination)
protectedRouter.get("/examination/publications", examination.listPublished)
protectedRouter.get("/examination/report-cards/settings", examination.getReportCardSettings)
protectedRouter.patch("/examination/report-cards/settings", ...examinationWrite, examination.updateReportCardSettings)
protectedRouter.get("/examination/report-cards/student", examination.getStudentReportCard)
protectedRouter.get("/examination/report-cards/class-results", examination.listClassResults)
protectedRouter.get("/examination/timetable", examination.getTimetable)
protectedRouter.put(
  "/examination/instances/:examinationId/timetable/draft",
  ...examinationWrite,
  examination.saveTimetableDraft,
)
protectedRouter.post(
  "/examination/instances/:examinationId/timetable/publish",
  ...examinationWrite,
  examination.publishTimetable,
)
protectedRouter.get("/examination/timetable/pdf", examination.downloadTimetablePdf)
protectedRouter.get("/examination/hall-tickets", examination.getHallTicketState)
protectedRouter.get("/examination/hall-tickets/pdf-settings", examination.getExaminationPdfSettings)
protectedRouter.patch("/examination/hall-tickets/pdf-settings", ...examinationWrite, examination.updateExaminationPdfSettings)
protectedRouter.post(
  "/examination/instances/:examinationId/hall-tickets/generate",
  ...examinationWrite,
  examination.generateHallTickets,
)
protectedRouter.post(
  "/examination/instances/:examinationId/hall-tickets/publish",
  ...examinationWrite,
  examination.publishHallTickets,
)
protectedRouter.get("/examination/hall-tickets/preview-pdf", examination.previewHallTicketPdf)
protectedRouter.get("/examination/hall-tickets/zip", examination.downloadHallTicketZip)

const feesWrite = [requireSchoolOrigin, requireSchoolCsrf] as const
protectedRouter.get("/fees/heads", fees.listFeeHeads)
protectedRouter.get("/fees/heads/:headId", fees.getFeeHead)
protectedRouter.post("/fees/heads", ...feesWrite, fees.createFeeHead)
protectedRouter.patch("/fees/heads/:headId", ...feesWrite, fees.updateFeeHead)
protectedRouter.get("/fees/structures", fees.listFeeStructures)
protectedRouter.get("/fees/structures/:structureId", fees.getFeeStructure)
protectedRouter.post("/fees/structures", ...feesWrite, fees.createFeeStructure)
protectedRouter.patch("/fees/structures/:structureId", ...feesWrite, fees.updateFeeStructure)
protectedRouter.post("/fees/structures/copy", ...feesWrite, fees.copyFeeStructures)
protectedRouter.post("/fees/assignments/preview", ...feesWrite, fees.previewFeeAssignments)
protectedRouter.post("/fees/assignments", ...feesWrite, fees.assignFees)
protectedRouter.get("/fees/assignments", fees.listFeeAssignments)
protectedRouter.get("/fees/assignments/:assignmentId", fees.getFeeAssignment)
protectedRouter.post("/fees/assignments/:assignmentId/concessions", ...feesWrite, fees.createFeeConcession)
protectedRouter.get("/fees/collections/dues", fees.listFeeDues)
protectedRouter.get("/fees/collections/payments", fees.listFeePayments)
protectedRouter.post("/fees/collections/offline", ...feesWrite, fees.recordOfflinePayment)
protectedRouter.get("/fees/summary", fees.getFeeSummary)
protectedRouter.get("/fees/receipts/:receiptId", fees.getFeeReceipt)
protectedRouter.get("/fees/payment-providers", fees.listPaymentProviders)
protectedRouter.post("/fees/payment-providers/paytm", ...feesWrite, fees.savePaytmConfig)
protectedRouter.post("/fees/payment-providers/razorpay", ...feesWrite, fees.saveRazorpayConfig)
protectedRouter.patch("/fees/payment-providers/:provider", ...feesWrite, fees.activatePaymentProvider)
protectedRouter.post("/fees/payment-providers/:provider/verify", ...feesWrite, fees.verifyPaymentProvider)
protectedRouter.post("/fees/payments/online", ...feesWrite, fees.createOnlinePayment)

const transportWrite = [requireSchoolOrigin, requireSchoolCsrf] as const
protectedRouter.get("/transport/vehicles", transport.listVehicles)
protectedRouter.get("/transport/vehicles/:id", transport.getVehicle)
protectedRouter.post("/transport/vehicles", ...transportWrite, transport.createVehicle)
protectedRouter.patch("/transport/vehicles/:id", ...transportWrite, transport.updateVehicle)
protectedRouter.post("/transport/vehicles/:id/archive", ...transportWrite, transport.archiveVehicle)
protectedRouter.get("/transport/student-assignments/summary", transport.studentTransportSummary)
protectedRouter.get("/transport/student-assignments/route-options", transport.studentTransportRouteOptions)
protectedRouter.get("/transport/student-assignments", transport.listStudentTransportAssignments)
protectedRouter.post("/transport/student-assignments/check-conflicts", ...transportWrite, transport.checkStudentTransportConflicts)
protectedRouter.post("/transport/student-assignments", ...transportWrite, transport.assignStudentTransport)
protectedRouter.post("/transport/student-assignments/bulk-remove", ...transportWrite, transport.bulkRemoveStudentTransportAssignments)
protectedRouter.patch("/transport/student-assignments/:id", ...transportWrite, transport.updateStudentTransportAssignment)
protectedRouter.post("/transport/student-assignments/:id/remove", ...transportWrite, transport.removeStudentTransportAssignment)
protectedRouter.get("/transport/routes/suggest-code", transport.suggestRouteCode)
protectedRouter.post("/transport/driver-photo-uploads", ...transportWrite, transport.initiateDriverPhoto)
protectedRouter.post(
  "/transport/driver-photo-uploads/:uploadId/parts",
  requireSchoolOrigin,
  requireSchoolCsrf,
  transport.driverPhotoPart,
)
protectedRouter.post(
  "/transport/driver-photo-uploads/:uploadId/complete",
  ...transportWrite,
  transport.completeDriverPhoto,
)
protectedRouter.post(
  "/transport/driver-photo-uploads/:uploadId/abort",
  requireSchoolOrigin,
  requireSchoolCsrf,
  transport.abortDriverPhoto,
)
protectedRouter.get("/transport/routes", transport.listRoutes)
protectedRouter.get("/transport/routes/:id", transport.getRoute)
protectedRouter.post("/transport/routes", ...transportWrite, transport.createRoute)
protectedRouter.patch("/transport/routes/:id", ...transportWrite, transport.updateRoute)
protectedRouter.post("/transport/routes/:id/archive", ...transportWrite, transport.archiveRoute)
protectedRouter.get("/transport/tracking/trips", transport.listTrackingTrips)
protectedRouter.get("/transport/tracking/trips/:id", transport.getTrackingTrip)
protectedRouter.post("/transport/tracking/trips/:id/resolve", ...transportWrite, transport.resolveTrackingTrip)
protectedRouter.post("/transport/trips/:id/resolve", ...transportWrite, transport.resolveTrackingTrip)
protectedRouter.get("/homework", homework.listHomework)
protectedRouter.get("/homework/section-subjects", homework.listSectionSubjects)
protectedRouter.post("/homework", ...adminWrite, homework.createHomework)
protectedRouter.patch("/homework/:id", ...adminWrite, homework.updateHomework)
protectedRouter.post("/homework/:id/archive", ...adminWrite, homework.archiveHomework)
protectedRouter.post("/homework/:id/publish", ...adminWrite, homework.publishHomework)
protectedRouter.post("/homework/:id/attachments/intent", ...adminWrite, homework.attachmentIntent)
protectedRouter.post("/homework/:id/attachments/uploads/:uploadId/complete", ...adminWrite, homework.completeAttachment)
protectedRouter.get("/admission-portal-builder", admissionPortalBuilder.getState)
protectedRouter.patch("/admission-portal-builder/draft", ...adminWrite, admissionPortalBuilder.patchDraft)
protectedRouter.post("/admission-portal-builder/publish", ...adminWrite, admissionPortalBuilder.publish)
protectedRouter.put("/admission-portal-builder/cycles", ...adminWrite, admissionPortalBuilder.upsertCycle)
protectedRouter.post("/admission-portal-builder/domains", ...adminWrite, admissionPortalBuilder.createDomain)
protectedRouter.post("/admission-portal-builder/domains/:id/verify", ...adminWrite, admissionPortalBuilder.verifyDomain)
protectedRouter.post("/admission-portal-builder/domains/:id/primary", ...adminWrite, admissionPortalBuilder.makeDomainPrimary)
protectedRouter.delete("/admission-portal-builder/domains/:id", ...adminWrite, admissionPortalBuilder.deleteDomain)
protectedRouter.get("/admission-portal-builder/preview", admissionPortalBuilder.previewDraft)
protectedRouter.get("/admission-portal-builder/website/media", admissionPortalBuilder.listWebsiteMedia)
protectedRouter.patch("/admission-portal-builder/website/media/:id", ...adminWrite, admissionPortalBuilder.patchWebsiteMedia)
protectedRouter.post("/admission-portal-builder/website/media/:id/archive", ...adminWrite, admissionPortalBuilder.archiveWebsiteMedia)
protectedRouter.post("/admission-portal-builder/website/media/uploads/intent", ...adminWrite, admissionPortalBuilder.mediaUploadIntent)
protectedRouter.post(
  "/admission-portal-builder/website/media/uploads/:uploadId/complete",
  ...adminWrite,
  admissionPortalBuilder.mediaUploadComplete,
)
protectedRouter.post(
  "/admission-portal-builder/website/media/uploads/:uploadId/abort",
  ...adminWrite,
  admissionPortalBuilder.mediaUploadAbort,
)
protectedRouter.get("/admission-portal-builder/website/facilities", admissionPortalBuilder.listWebsiteFacilities)
protectedRouter.post("/admission-portal-builder/website/facilities", ...adminWrite, admissionPortalBuilder.createWebsiteFacility)
protectedRouter.patch("/admission-portal-builder/website/facilities/:id", ...adminWrite, admissionPortalBuilder.patchWebsiteFacility)
protectedRouter.post("/admission-portal-builder/website/facilities/:id/archive", ...adminWrite, admissionPortalBuilder.archiveWebsiteFacility)
protectedRouter.get("/admission-portal-builder/website/announcements", admissionPortalBuilder.listWebsiteAnnouncements)
protectedRouter.post("/admission-portal-builder/website/announcements", ...adminWrite, admissionPortalBuilder.createWebsiteAnnouncement)
protectedRouter.patch("/admission-portal-builder/website/announcements/:id", ...adminWrite, admissionPortalBuilder.patchWebsiteAnnouncement)
protectedRouter.post("/admission-portal-builder/website/announcements/:id/archive", ...adminWrite, admissionPortalBuilder.archiveWebsiteAnnouncement)
protectedRouter.get("/admission-portal-builder/website/testimonials", admissionPortalBuilder.listWebsiteTestimonials)
protectedRouter.post("/admission-portal-builder/website/testimonials", ...adminWrite, admissionPortalBuilder.createWebsiteTestimonial)
protectedRouter.patch("/admission-portal-builder/website/testimonials/:id", ...adminWrite, admissionPortalBuilder.patchWebsiteTestimonial)
protectedRouter.post("/admission-portal-builder/website/testimonials/:id/archive", ...adminWrite, admissionPortalBuilder.archiveWebsiteTestimonial)
protectedRouter.get("/admission-enquiries", admissionEnquiries.listEnquiries)
protectedRouter.get("/admission-enquiries/:id", admissionEnquiries.getEnquiry)
protectedRouter.post("/admission-enquiries/:id/replies", ...adminWrite, admissionEnquiries.replyToEnquiry)
protectedRouter.post("/admission-enquiries/:id/status", ...adminWrite, admissionEnquiries.updateEnquiryStatus)
protectedRouter.post("/admission-enquiries/:id/notes", ...adminWrite, admissionEnquiries.addInternalNote)
protectedRouter.post("/admission-enquiries/:id/follow-up", ...adminWrite, admissionEnquiries.recordPublicFollowUp)
protectedRouter.get(
  "/admission-enquiries/:id/messages/:messageId/download",
  admissionEnquiries.downloadMessageAttachment,
)
protectedRouter.get("/admission-dashboard", admissionDashboard.getDashboard)
protectedRouter.get("/admission-dashboard/activity", admissionDashboard.listActivity)
protectedRouter.get("/admission-applications", admissions.listApplications)
protectedRouter.get("/admission-applications/:id", admissions.getApplication)
protectedRouter.post(
  "/admission-applications/:id/start-review",
  ...adminWrite,
  admissions.startReview,
)
protectedRouter.post("/admission-applications/:id/accept", ...adminWrite, admissions.acceptApplication)
protectedRouter.post("/admission-applications/:id/reject", ...adminWrite, admissions.rejectApplication)
protectedRouter.post("/admission-applications/:id/reopen", ...adminWrite, admissions.reopenApplication)
protectedRouter.post(
  "/admission-applications/:id/request-corrections",
  ...adminWrite,
  admissions.requestCorrections,
)
protectedRouter.post("/admission-applications/:id/notes", ...adminWrite, admissions.addNote)
protectedRouter.get(
  "/admission-applications/:id/documents/:documentId/download",
  admissions.downloadDocument,
)
protectedRouter.patch(
  "/admission-applications/:id/documents/:documentId/verification",
  ...adminWrite,
  admissions.verifyDocument,
)
protectedRouter.get("/admission-enrollments/pending", admissions.listPendingEnrollment)
protectedRouter.get("/admission-enrollments/enrolled", admissions.listEnrolledFromAdmissions)
protectedRouter.get("/admission-enrollments/activity", admissions.listEnrollmentActivity)
protectedRouter.get("/admission-enrollments/section-placement", admissions.getEnrollmentSectionPlacement)
protectedRouter.post(
  "/admission-enrollments/:applicationId/enroll",
  ...adminWrite,
  admissions.enrollApplication,
)

schoolRouter.post(
  "/fees/webhooks/paytm/callback",
  requireSchoolHost("school-admin"),
  requireSchoolAvailable(),
  fees.paytmWebhook,
)

const branding = brandingHandlers(
  (req) => {
    if (!req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    return { kind: "school_admin", id: req.schoolAdmin.id }
  },
  (req) => {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    return req.school.id
  },
)

protectedRouter.post("/branding/uploads", requireSchoolOrigin, requireSchoolCsrf, branding.initiate)
protectedRouter.post("/branding/uploads/:uploadId/parts", requireSchoolOrigin, requireSchoolCsrf, branding.part)
protectedRouter.post("/branding/uploads/:uploadId/complete", requireSchoolOrigin, requireSchoolCsrf, branding.complete)
protectedRouter.post("/branding/uploads/:uploadId/abort", requireSchoolOrigin, requireSchoolCsrf, branding.abort)
protectedRouter.delete("/branding/:purpose", requireSchoolOrigin, requireSchoolCsrf, branding.remove)

schoolRouter.use(protectedRouter)

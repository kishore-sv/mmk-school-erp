import { notFound, redirect } from "next/navigation"

import { ModuleScreen } from "@/components/module-screen"
import { AcademicYearsManager } from "@/features/school-setup/academic-years-manager"
import { CalendarManager } from "@/features/school-setup/calendar-manager"
import { WorkingDaysManager } from "@/features/school-setup/working-days-manager"
import { ClassesManager } from "@/features/academic-management/classes-manager"
import { GradingManager } from "@/features/academic-management/grading-manager"
import { SubjectsManager } from "@/features/academic-management/subjects-manager"
import { ProfileEditor } from "@/features/school/profile-editor"
import { HelpSupportSettings } from "@/features/school-setup/help-support-settings"
import { AdmissionsDashboard } from "@/features/admission-management/admissions-dashboard"
import { ApplicationsManager } from "@/features/admission-management/applications-manager"
import { AdmissionsPortalBuilder } from "@/features/admission-management/admissions-portal-builder"
import { WebsiteManagement } from "@/features/admission-management/website/website-management"
import { EnquiriesManager } from "@/features/admission-management/enquiries-manager"
import { EnrollmentManager } from "@/features/student-management/enrollment-manager"
import { StudentPromotion } from "@/features/student-management/student-promotion"
import { ParentDirectory } from "@/features/parent-management/parent-directory"
import { DepartmentsManager } from "@/features/teacher-management/departments-manager"
import { TeacherDirectory } from "@/features/teacher-management/teacher-directory"
import { StudentDirectory } from "@/features/student-management/student-directory"
import { StudentAttendanceRegister } from "@/features/attendance/student-attendance-register"
import { TeacherAttendanceRegister } from "@/features/attendance/teacher-attendance-register"
import { NotificationsInbox } from "@/features/communication/notifications-inbox"
import { PlatformAnnouncementsInbox } from "@/features/communication/platform-announcements-inbox"
import { SchoolAnnouncementsManager } from "@/features/communication/school-announcements-manager"
import { ReportCatalogue } from "@/features/reports-analytics/report-catalogue"
import { SchoolAnalyticsPage } from "@/features/reports-analytics/school-analytics-page"
import { HomeworkManager } from "@/features/learning/homework-manager"
import { AuditLog } from "@/features/settings-permissions/audit-log"
import { PaymentGatewaysSettings } from "@/features/settings-permissions/payment-gateways-settings"
import { SecuritySettings } from "@/features/settings-permissions/security-settings"
import { navigation } from "@/lib/navigation"

const timetableLegacyTabs: Record<string, string> = {
  section: "section",
  teacher: "teacher",
  periods: "periods",
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ module: string; section: string }>
}) {
  const { module, section } = await params
  if (module === "timetable-management" && timetableLegacyTabs[section]) {
    redirect(`/timetable-management?tab=${timetableLegacyTabs[section]}`)
  }
  if (module === "attendance-management" && section === "staff") {
    redirect("/attendance-management/teachers")
  }
  if (module === "attendance-management" && section === "school-days") {
    redirect("/attendance-management/students")
  }
  if (module === "fee-management" && section === "structures") {
    redirect("/fee-management/structures")
  }
  if (module === "fee-management" && section === "collections") {
    redirect("/fee-management/collections")
  }
  if (module === "transport-management" && section === "routes") {
    redirect("/transport-management/routes")
  }
  if (module === "transport-management" && section === "vehicles") {
    redirect("/transport-management/vehicles")
  }
  if (module === "learning-classroom" && section === "materials") {
    redirect("/learning-classroom/homework")
  }
  const group = navigation.find((item) => item.href === `/${module}`)
  const item = group?.items.find((entry) => entry.href === `/${module}/${section}`)
  if (!group || !item) {
    notFound()
  }
  return (
    <ModuleScreen
      title={item.title}
      description={item.description}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group.title },
        { label: item.title },
      ]}
    >
      {item.href === "/school-setup/profile" ? <ProfileEditor /> : null}
      {item.href === "/school-setup/academic-years" ? <AcademicYearsManager /> : null}
      {item.href === "/school-setup/working-days" ? <WorkingDaysManager /> : null}
      {item.href === "/school-setup/calendar" ? <CalendarManager /> : null}
      {item.href === "/school-setup/help-support" ? <HelpSupportSettings /> : null}
      {item.href === "/academic-management/classes" ? <ClassesManager /> : null}
      {item.href === "/academic-management/subjects" ? <SubjectsManager /> : null}
      {item.href === "/academic-management/grading" ? <GradingManager /> : null}
      {item.href === "/student-management/directory" ? <StudentDirectory /> : null}
      {item.href === "/student-management/promotion" ? <StudentPromotion /> : null}
      {item.href === "/student-management/enrollment" ? <EnrollmentManager /> : null}
      {item.href === "/admission-management/dashboard" ? <AdmissionsDashboard /> : null}
      {item.href === "/admission-management/applications" ? <ApplicationsManager /> : null}
      {item.href === "/admission-management/enquiries" ? <EnquiriesManager /> : null}
      {item.href === "/admission-management/website" ? <WebsiteManagement /> : null}
      {item.href === "/admission-management/admissions-portal" ? <AdmissionsPortalBuilder /> : null}
      {item.href === "/teacher-management/directory" ? <TeacherDirectory /> : null}
      {item.href === "/teacher-management/departments" ? <DepartmentsManager /> : null}
      {item.href === "/parent-management/directory" ? <ParentDirectory /> : null}
      {item.href === "/attendance-management/students" ? <StudentAttendanceRegister /> : null}
      {item.href === "/attendance-management/teachers" ? <TeacherAttendanceRegister /> : null}
      {item.href === "/learning-classroom/homework" ? <HomeworkManager /> : null}
      {item.href === "/notifications-communication/announcements" ? <SchoolAnnouncementsManager /> : null}
      {item.href === "/notifications-communication/platform-announcements" ? <PlatformAnnouncementsInbox /> : null}
      {item.href === "/notifications-communication/notifications" ? <NotificationsInbox /> : null}
      {item.href === "/reports-analytics/catalogue" ? <ReportCatalogue /> : null}
      {item.href === "/reports-analytics/analytics" ? <SchoolAnalyticsPage /> : null}
      {item.href === "/settings-permissions/security" ? <SecuritySettings /> : null}
      {item.href === "/settings-permissions/payment-gateways" ? <PaymentGatewaysSettings /> : null}
      {item.href === "/settings-permissions/audit" ? <AuditLog /> : null}
    </ModuleScreen>
  )
}

/** Keep in sync with server `permission-catalog.ts` href mappings. */
const RESOURCE_HREFS: Array<{ key: string; href: string }> = [
  { key: "dashboard", href: "/dashboard" },
  { key: "school_setup.profile", href: "/school-setup/profile" },
  { key: "school_setup.profile", href: "/school-setup/help-support" },
  { key: "school_setup.academic_years", href: "/school-setup/academic-years" },
  { key: "school_setup.working_days", href: "/school-setup/working-days" },
  { key: "school_setup.calendar", href: "/school-setup/calendar" },
  { key: "academic.classes_sections", href: "/academic-management/classes" },
  { key: "academic.subjects", href: "/academic-management/subjects" },
  { key: "academic.grading", href: "/academic-management/grading" },
  { key: "student.directory", href: "/student-management/directory" },
  { key: "student.promotion", href: "/student-management/promotion" },
  { key: "student.enrollment", href: "/student-management/enrollment" },
  { key: "admission.applications", href: "/admission-management/dashboard" },
  { key: "admission.applications", href: "/admission-management/applications" },
  { key: "admission.enquiries", href: "/admission-management/enquiries" },
  { key: "admission.portal", href: "/admission-management/website" },
  { key: "admission.portal", href: "/admission-management/admissions-portal" },
  { key: "teacher.departments", href: "/teacher-management/departments" },
  { key: "teacher.directory", href: "/teacher-management/directory" },
  { key: "parent.directory", href: "/parent-management/directory" },
  { key: "timetable.rooms", href: "/timetable-management/rooms" },
  { key: "timetable.schedule", href: "/timetable-management" },
  { key: "attendance.students", href: "/attendance-management/students" },
  { key: "attendance.teachers", href: "/attendance-management/teachers" },
  { key: "examination.examinations", href: "/examination-assessment/examinations" },
  {
    key: "examination.timetable_hall_tickets",
    href: "/examination-assessment/timetable-hall-tickets",
  },
  { key: "examination.report_cards", href: "/examination-assessment/report-cards" },
  { key: "learning.homework", href: "/learning-classroom/homework" },
  { key: "fee.structures", href: "/fee-management/structures" },
  { key: "fee.collections", href: "/fee-management/collections" },
  { key: "transport.vehicles", href: "/transport-management/vehicles" },
  { key: "transport.routes", href: "/transport-management/routes" },
  { key: "transport.routes", href: "/transport-management/grade-wise-bus-students" },
  { key: "transport.routes", href: "/transport-management/bus-tracking" },
  { key: "communication.announcements", href: "/notifications-communication/announcements" },
  { key: "communication.announcements", href: "/notifications-communication/platform-announcements" },
  { key: "communication.notifications", href: "/notifications-communication/notifications" },
  { key: "reports.catalogue", href: "/reports-analytics/catalogue" },
  { key: "reports.analytics", href: "/reports-analytics/analytics" },
  { key: "settings.security", href: "/settings-permissions/security" },
  { key: "settings.audit", href: "/settings-permissions/audit" },
  { key: "admin.roles_permissions", href: "/admins/roles-permissions" },
  { key: "admin.directory", href: "/admins" },
]

export function resourceForHref(pathname: string): string | undefined {
  const normalized = pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname
  let best: (typeof RESOURCE_HREFS)[number] | undefined
  for (const resource of RESOURCE_HREFS) {
    if (normalized === resource.href || normalized.startsWith(`${resource.href}/`)) {
      if (!best || resource.href.length > best.href.length) {
        best = resource
      }
    }
  }
  return best?.key
}
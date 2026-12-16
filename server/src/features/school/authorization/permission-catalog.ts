export type PermissionResource = {
  key: string
  label: string
  group: string
  href: string
}

export type PermissionAction = {
  key: string
  resourceKey: string
  label: string
}

export const PERMISSION_RESOURCES: PermissionResource[] = [
  { key: "dashboard", label: "Dashboard", group: "Dashboard", href: "/dashboard" },
  { key: "school_setup.profile", label: "School profile", group: "School Setup", href: "/school-setup/profile" },
  { key: "school_setup.academic_years", label: "Academic years", group: "School Setup", href: "/school-setup/academic-years" },
  { key: "school_setup.shifts", label: "School shifts", group: "School Setup", href: "/school-setup/shifts" },
  { key: "school_setup.working_days", label: "Working days", group: "School Setup", href: "/school-setup/working-days" },
  { key: "school_setup.calendar", label: "School calendar", group: "School Setup", href: "/school-setup/calendar" },
  { key: "academic.classes_sections", label: "Classes and sections", group: "Academic Management", href: "/academic-management/classes" },
  { key: "academic.subjects", label: "Subjects", group: "Academic Management", href: "/academic-management/subjects" },
  { key: "academic.grading", label: "Grading", group: "Academic Management", href: "/academic-management/grading" },
  { key: "student.directory", label: "Student directory", group: "Student Management", href: "/student-management/directory" },
  { key: "student.promotion", label: "Promotion", group: "Student Management", href: "/student-management/promotion" },
  { key: "student.enrollment", label: "Enrollment", group: "Student Management", href: "/student-management/enrollment" },
  { key: "admission.applications", label: "Applications", group: "Admission Management", href: "/admission-management/applications" },
  { key: "admission.enquiries", label: "Enquiries", group: "Admission Management", href: "/admission-management/enquiries" },
  { key: "admission.portal", label: "Public website", group: "Admission Management", href: "/admission-management/website" },
  { key: "teacher.directory", label: "Teachers directory", group: "Teacher Management", href: "/teacher-management/directory" },
  { key: "teacher.departments", label: "Departments", group: "Teacher Management", href: "/teacher-management/departments" },
  { key: "parent.directory", label: "Parent directory", group: "Parent Management", href: "/parent-management/directory" },
  { key: "timetable.rooms", label: "Rooms", group: "Timetable Management", href: "/timetable-management/rooms" },
  { key: "timetable.schedule", label: "Timetable", group: "Timetable Management", href: "/timetable-management" },
  { key: "attendance.students", label: "Student attendance", group: "Attendance Management", href: "/attendance-management/students" },
  { key: "attendance.teachers", label: "Teacher attendance", group: "Attendance Management", href: "/attendance-management/teachers" },
  { key: "examination.examinations", label: "Examinations", group: "Examinations", href: "/examination-assessment/examinations" },
  {
    key: "examination.timetable_hall_tickets",
    label: "Exam timetable & hall tickets",
    group: "Examinations",
    href: "/examination-assessment/timetable-hall-tickets",
  },
  { key: "examination.report_cards", label: "Report cards", group: "Examinations", href: "/examination-assessment/report-cards" },
  { key: "learning.homework", label: "Homework", group: "Learning & Classroom", href: "/learning-classroom/homework" },
  { key: "learning.materials", label: "Materials", group: "Learning & Classroom", href: "/learning-classroom/materials" },
  { key: "fee.structures", label: "Fee structures", group: "Fee Management", href: "/fee-management/structures" },
  { key: "fee.collections", label: "Fee collections", group: "Fee Management", href: "/fee-management/collections" },
  { key: "transport.routes", label: "Routes", group: "Transport Management", href: "/transport-management/routes" },
  { key: "transport.vehicles", label: "Vehicles", group: "Transport Management", href: "/transport-management/vehicles" },
  { key: "communication.announcements", label: "Announcements", group: "Communication", href: "/notifications-communication/announcements" },
  { key: "communication.notifications", label: "Notifications", group: "Communication", href: "/notifications-communication/notifications" },
  { key: "reports.catalogue", label: "Report catalogue", group: "Reports & Analytics", href: "/reports-analytics/catalogue" },
  { key: "settings.security", label: "Security", group: "Settings & Permissions", href: "/settings-permissions/security" },
  { key: "settings.audit", label: "Audit", group: "Settings & Permissions", href: "/settings-permissions/audit" },
  { key: "admin.directory", label: "Admin directory", group: "Admins", href: "/admins" },
  { key: "admin.roles_permissions", label: "Roles & permissions", group: "Admins", href: "/admins/roles-permissions" },
]

export const PERMISSION_ACTIONS: PermissionAction[] = [
  { key: "fee.collections.record_offline", resourceKey: "fee.collections", label: "Record offline payment" },
  { key: "fee.collections.apply_concession", resourceKey: "fee.collections", label: "Apply concession" },
  { key: "fee.collections.manage_payment_providers", resourceKey: "fee.collections", label: "Manage payment provider credentials" },
  { key: "examination.marks.approve", resourceKey: "examination.examinations", label: "Approve marks" },
  { key: "examination.results.publish", resourceKey: "examination.examinations", label: "Publish results" },
  { key: "examination.marks.reopen", resourceKey: "examination.examinations", label: "Reopen marks submission" },
  { key: "student.archive", resourceKey: "student.directory", label: "Archive student" },
  { key: "student.portal_account", resourceKey: "student.directory", label: "Manage portal account" },
  { key: "student.promotion_execute", resourceKey: "student.promotion", label: "Execute promotion batch" },
  { key: "teacher.archive", resourceKey: "teacher.directory", label: "Archive teacher" },
  { key: "teacher.portal_account", resourceKey: "teacher.directory", label: "Manage teacher portal account" },
  { key: "parent.archive", resourceKey: "parent.directory", label: "Archive parent" },
  { key: "parent.portal_account", resourceKey: "parent.directory", label: "Manage parent portal account" },
  { key: "admin.create", resourceKey: "admin.directory", label: "Create administrators" },
  { key: "admin.edit", resourceKey: "admin.directory", label: "Edit administrators" },
  { key: "admin.manage_roles", resourceKey: "admin.roles_permissions", label: "Manage roles" },
  { key: "admin.assign_permissions", resourceKey: "admin.roles_permissions", label: "Assign permissions" },
  { key: "admin.deactivate", resourceKey: "admin.directory", label: "Deactivate administrators" },
]

const resourceByKey = new Map(PERMISSION_RESOURCES.map((row) => [row.key, row]))

export function permissionResource(key: string): PermissionResource | undefined {
  return resourceByKey.get(key)
}

export function hrefForResource(key: string): string | undefined {
  return resourceByKey.get(key)?.href
}

export function resourceForHref(pathname: string): string | undefined {
  const normalized = pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname
  let best: PermissionResource | undefined
  for (const resource of PERMISSION_RESOURCES) {
    if (normalized === resource.href || normalized.startsWith(`${resource.href}/`)) {
      if (!best || resource.href.length > best.href.length) {
        best = resource
      }
    }
  }
  return best?.key
}
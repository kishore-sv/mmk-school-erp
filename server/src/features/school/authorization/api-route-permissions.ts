export type ApiAccessLevel = "read" | "write"

import {
  ACADEMIC_YEAR_READ_ALSO_GRANTED_BY,
  CLASS_SECTION_READ_ALSO_GRANTED_BY,
  SUBJECT_READ_ALSO_GRANTED_BY,
} from "./academic-reference-access"

export type ApiRouteRequirement = {
  resource: string
  level: ApiAccessLevel
  action?: string
  /** Satisfies read when the admin has read on any listed resource (GET/HEAD only). */
  readAlsoGrantedBy?: readonly string[]
}

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"])

function levelForMethod(method: string): ApiAccessLevel {
  return UNSAFE.has(method) ? "write" : "read"
}

const AUTH_ALLOWLIST = new Set([
  "/auth/me",
  "/auth/sessions",
  "/auth/logout",
  "/auth/change-password",
  "/auth/ack-super-admin-welcome",
])

type PrefixRule = {
  prefix: string
  resource: string
  matchResource?: (path: string) => string
  action?: (path: string, method: string) => string | undefined
  readAlsoGrantedBy?: readonly string[]
}

const PREFIX_RULES: PrefixRule[] = [
  { prefix: "/dashboard", resource: "dashboard" },
  { prefix: "/authorization/catalog", resource: "admin.roles_permissions" },
  { prefix: "/admins", resource: "admin.directory", action: (path: string, method: string) => {
      if (method === "POST" && path === "/admins/creation-otp") return "admin.create"
      if (method === "POST" && path === "/admins") return "admin.create"
      if (method === "PATCH" && /^\/admins\/[^/]+$/.test(path)) return "admin.edit"
      if (method === "POST" && /\/reset-password$/.test(path)) return "admin.edit"
      return undefined
    } },
  { prefix: "/admin-roles", resource: "admin.roles_permissions", action: (path: string, method: string) => {
      if (method === "POST" && path === "/admin-roles") return "admin.manage_roles"
      if (method === "PATCH" && /^\/admin-roles\/[^/]+$/.test(path)) return "admin.assign_permissions"
      if (method === "POST" && /\/duplicate$/.test(path)) return "admin.manage_roles"
      return undefined
    } },
  { prefix: "/profile", resource: "school_setup.profile" },
  { prefix: "/portal-public/settings", resource: "school_setup.profile" },
  { prefix: "/help-support", resource: "school_setup.profile" },
  { prefix: "/help", resource: "dashboard" },
  { prefix: "/support-tickets", resource: "dashboard" },
  { prefix: "/academic-years", resource: "school_setup.academic_years" },
  { prefix: "/working-days", resource: "school_setup.working_days" },
  { prefix: "/calendar", resource: "school_setup.calendar" },
  { prefix: "/branding", resource: "school_setup.profile" },
  { prefix: "/grades", resource: "academic.classes_sections" },
  { prefix: "/sections", resource: "academic.classes_sections" },
  { prefix: "/subjects", resource: "academic.subjects" },
  { prefix: "/grading", resource: "academic.grading" },
  {
    prefix: "/student-promotions",
    resource: "student.promotion",
    action: (path: string, method: string) => (method === "POST" && /\/execute$/.test(path) ? "student.promotion_execute" : undefined),
  },
  {
    prefix: "/students",
    resource: "student.directory",
    action: (path: string, _method: string) => {
      if (/\/archive$/.test(path)) return "student.archive"
      if (/\/portal-account/.test(path)) return "student.portal_account"
      return undefined
    },
  },
  { prefix: "/departments", resource: "teacher.departments" },
  {
    prefix: "/teachers",
    resource: "teacher.directory",
    action: (path: string) => {
      if (/\/archive$/.test(path)) return "teacher.archive"
      if (/\/portal-account/.test(path)) return "teacher.portal_account"
      return undefined
    },
  },
  {
    prefix: "/parents",
    resource: "parent.directory",
    action: (path: string) => {
      if (/\/archive$/.test(path)) return "parent.archive"
      if (/\/portal-account/.test(path)) return "parent.portal_account"
      return undefined
    },
  },
  { prefix: "/timetable/rooms", resource: "timetable.rooms" },
  { prefix: "/timetable", resource: "timetable.schedule" },
  { prefix: "/attendance/students", resource: "attendance.students" },
  { prefix: "/attendance/teachers", resource: "attendance.teachers" },
  {
    prefix: "/examination",
    resource: "examination.examinations",
    matchResource: (path) => {
      if (path.includes("/report-cards")) {
        return "examination.report_cards"
      }
      if (path.includes("/timetable") || path.includes("/hall-tickets")) {
        return "examination.timetable_hall_tickets"
      }
      return "examination.examinations"
    },
    action: (path: string, _method: string) => {
      if (/\/approve$/.test(path)) return "examination.marks.approve"
      if (/\/publish$/.test(path)) return "examination.results.publish"
      if (/\/return$/.test(path)) return "examination.marks.reopen"
      return undefined
    },
  },
  {
    prefix: "/fees/collections",
    resource: "fee.collections",
    action: (path: string, method: string) => {
      if (path === "/fees/collections/offline" && method === "POST") return "fee.collections.record_offline"
      if (/\/concessions$/.test(path)) return "fee.collections.apply_concession"
      if (path === "/fees/payments/online" && method === "POST") return "fee.collections.record_offline"
      return undefined
    },
  },
  { prefix: "/fees/summary", resource: "fee.collections" },
  {
    prefix: "/fees/payment-providers",
    resource: "fee.collections",
    action: (_path, method) =>
      method === "GET" || method === "HEAD" ? undefined : "fee.collections.manage_payment_providers",
  },
  { prefix: "/fees", resource: "fee.structures" },
  { prefix: "/transport/driver-photo-uploads", resource: "transport.routes" },
  { prefix: "/transport/routes", resource: "transport.routes" },
  { prefix: "/transport/student-assignments", resource: "transport.routes" },
  { prefix: "/transport/vehicles", resource: "transport.vehicles" },
  {
    prefix: "/analytics",
    resource: "reports.analytics",
    readAlsoGrantedBy: ["reports.catalogue"],
  },
  { prefix: "/audit-events", resource: "settings.audit" },
  { prefix: "/homework", resource: "learning.homework" },
  { prefix: "/admission-portal-builder", resource: "admission.portal" },
  { prefix: "/admission-dashboard", resource: "admission.applications" },
  { prefix: "/admission-applications", resource: "admission.applications" },
  { prefix: "/admission-enquiries", resource: "admission.enquiries" },
  { prefix: "/admission-enrollments", resource: "student.enrollment" },
  {
    prefix: "/realtime/announcements",
    resource: "communication.announcements",
    action: (path, method) => {
      if (method === "POST" && /\/publish$/.test(path)) return "announcement.publish"
      if (method === "POST" && /\/schedule$/.test(path)) return "announcement.schedule"
      if (method === "POST" && /\/archive$/.test(path)) return "announcement.archive"
      return undefined
    },
  },
].sort((a, b) => b.prefix.length - a.prefix.length)

function withAcademicReferenceDelegates(requirement: ApiRouteRequirement, method: string): ApiRouteRequirement {
  if (levelForMethod(method) !== "read") {
    return requirement
  }
  if (requirement.resource === "school_setup.academic_years") {
    return { ...requirement, readAlsoGrantedBy: ACADEMIC_YEAR_READ_ALSO_GRANTED_BY }
  }
  if (requirement.resource === "academic.classes_sections") {
    return { ...requirement, readAlsoGrantedBy: CLASS_SECTION_READ_ALSO_GRANTED_BY }
  }
  if (requirement.resource === "academic.subjects") {
    return { ...requirement, readAlsoGrantedBy: SUBJECT_READ_ALSO_GRANTED_BY }
  }
  return requirement
}

export function apiRouteRequirement(path: string, method: string): ApiRouteRequirement | null {
  const normalized = (path.split("?")[0] ?? path).replace(/\/+$/, "") || "/"
  const verb = method.toUpperCase()

  if (AUTH_ALLOWLIST.has(normalized) || normalized.startsWith("/auth/sessions/")) {
    return null
  }

  for (const rule of PREFIX_RULES) {
    if (!normalized.startsWith(rule.prefix)) {
      continue
    }
    const resource = rule.matchResource?.(normalized) ?? rule.resource
    const action = rule.action?.(normalized, verb)
    const level = action ? "write" : levelForMethod(verb)
    return withAcademicReferenceDelegates(
      { resource, level, action, readAlsoGrantedBy: rule.readAlsoGrantedBy },
      verb,
    )
  }

  return null
}
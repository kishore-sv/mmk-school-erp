export type PortalSeoPageKey = "home" | "parentLogin" | "studentLogin" | "teacherLogin"

export function portalPageTitle(schoolName: string, page: PortalSeoPageKey): string {
  switch (page) {
    case "parentLogin":
      return `${schoolName} Parent Login | Parent Portal`
    case "studentLogin":
      return `${schoolName} Student Login | Student Portal`
    case "teacherLogin":
      return `${schoolName} Teacher Login | Teacher Portal`
    case "home":
    default:
      return `${schoolName} Login | Official School Portal`
  }
}

export function portalPageDescription(schoolName: string, page: PortalSeoPageKey): string {
  switch (page) {
    case "parentLogin":
      return `Access the official ${schoolName} Parent Portal to view available school information and parent services.`
    case "studentLogin":
      return `Access the official ${schoolName} Student Portal for academic information and student services.`
    case "teacherLogin":
      return `Access the official ${schoolName} Teacher Portal for available teaching and school management services.`
    case "home":
    default:
      return `Access the official ${schoolName} online portal for parents, students and teachers. Powered by MMK School ERP.`
  }
}

export const PORTAL_PUBLIC_SITEMAP_PATHS = [
  "/",
  "/parent/login",
  "/student/login",
  "/teacher/login",
] as const

export const PORTAL_ROBOTS_DISALLOW = [
  "/parent/",
  "/student/",
  "/teacher/",
  "/account/",
  "/api/",
] as const
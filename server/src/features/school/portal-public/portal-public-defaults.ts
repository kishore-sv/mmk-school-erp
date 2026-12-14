import type { z } from "zod"

import type { portalSeoSchema } from "../admissions/admission-portal-builder.schemas"

type PortalSeo = z.infer<typeof portalSeoSchema>

export type PortalSeoPageKey = "home" | "parentLogin" | "studentLogin" | "teacherLogin"

export function defaultPortalPublicSeo(schoolName: string): PortalSeo {
  return {
    title: `${schoolName} Login | Official School Portal`,
    description: `Access the official ${schoolName} online portal for parents, students and teachers. Powered by MMK School ERP.`,
    indexable: true,
  }
}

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

/** Public portal paths included in sitemap (actual app routes). */
export const PORTAL_PUBLIC_INDEX_PATHS = [
  "/",
  "/parent/login",
  "/student/login",
  "/teacher/login",
] as const